import { createHash, randomBytes, randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, inject, it } from "vitest";
import { adminClient, createTestUser, deleteTestUsers, uniqueEmail } from "./helpers";

// GET /functions/v1/capture: el Atajo pide los rubros y cuentas del dueño del token para
// armar sus menús. CAPTURE_URL permite apuntar a una copia local de la función (deno serve).

const noSession = {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
} as const;

const captureUrl = () =>
  process.env.CAPTURE_URL ?? `${inject("supabase").apiUrl}/functions/v1/capture`;

function sha256Hex(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

async function createToken(userId: string, opts: { revoked?: boolean } = {}) {
  const token = `dfk_${randomBytes(32).toString("base64url")}`;
  const { data, error } = await adminClient()
    .from("api_tokens")
    .insert({
      user_id: userId,
      token_hash: sha256Hex(token),
      revoked_at: opts.revoked ? new Date().toISOString() : null,
    })
    .select("id")
    .single();
  if (error) throw error;
  return { token, tokenId: data.id };
}

async function call(token: string | null, method = "GET", body?: unknown) {
  const headers: Record<string, string> = {};
  if (token !== null) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers["Content-Type"] = "application/json";
  const res = await fetch(captureUrl(), {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return {
    status: res.status,
    text: await res.text(),
    contentType: res.headers.get("content-type"),
    allow: res.headers.get("allow"),
  };
}

const INVALID_TOKEN = "Token inválido. Revisa el Atajo en Ajustes › Atajo de iOS.";

describe("GET capture: rubros y cuentas para los menús del Atajo", () => {
  const userIds: string[] = [];
  let userId: string;
  let token: string;

  beforeAll(async () => {
    const user = await createTestUser(uniqueEmail("capture-opts"));
    userId = user.userId;
    userIds.push(userId);

    const { data: accounts, error: accountsError } = await user.client
      .from("accounts")
      .insert([
        { name: "Banamex", type: "credit", archived: false },
        { name: "Débito", type: "debit", archived: false },
        { name: "Nu", type: "credit", archived: false },
        { name: "Vieja", type: "cash", archived: true },
      ])
      .select("id, name");
    if (accountsError) throw accountsError;
    const debitId = accounts.find((a) => a.name === "Débito")!.id;

    // La ★ (cuenta predeterminada) va primero aunque no sea la más usada.
    const { error: profileError } = await user.client
      .from("profiles")
      .update({ default_account_id: debitId })
      .eq("user_id", userId);
    if (profileError) throw profileError;

    const { error: categoriesError } = await user.client.from("categories").insert([
      { name: "Antojos", kind: "expense", color_index: 0, archived: false },
      { name: "Comida", kind: "expense", color_index: 1, archived: false },
      { name: "Transporte", kind: "expense", color_index: 2, archived: false },
      { name: "Sueldo", kind: "income", color_index: 3, archived: false },
      { name: "Viejo", kind: "expense", color_index: 4, archived: true },
    ]);
    if (categoriesError) throw categoriesError;

    ({ token } = await createToken(userId));

    // Uso: Transporte ×2 y Comida ×1 (en Nu ×2, Débito ×1) → los más usados primero.
    for (const [category, account] of [
      ["Transporte", "Nu"],
      ["Transporte", "Nu"],
      ["Comida", "Débito"],
    ]) {
      const res = await call(token, "POST", {
        amount: 10,
        category,
        account,
        idempotency_key: randomUUID(),
      });
      expect(res.status).toBe(200);
    }
  });

  afterAll(async () => {
    await deleteTestUsers(userIds);
  });

  it("token válido → 200 JSON con rubros de gasto y cuentas activas, ordenados por uso", async () => {
    const res = await call(token);
    expect(res.status).toBe(200);
    expect(res.contentType).toBe("application/json; charset=utf-8");
    expect(JSON.parse(res.text)).toEqual({
      categories: ["Transporte", "Comida", "Antojos"],
      accounts: ["Débito", "Nu", "Banamex"],
    });
  });

  it("nunca incluye rubros ni cuentas de otro usuario", async () => {
    const other = await createTestUser(uniqueEmail("capture-opts-otro"));
    userIds.push(other.userId);
    const { error: catError } = await other.client
      .from("categories")
      .insert({ name: "Secreto", kind: "expense", color_index: 0, archived: false });
    if (catError) throw catError;
    const { error: accError } = await other.client
      .from("accounts")
      .insert({ name: "Ajena", type: "cash" });
    if (accError) throw accError;

    const res = await call(token);
    expect(res.text).not.toContain("Secreto");
    expect(res.text).not.toContain("Ajena");
  });

  it("sin token, token desconocido o revocado → 401 sin datos", async () => {
    const revoked = await createToken(userId, { revoked: true });
    for (const t of [null, revoked.token, `dfk_${randomUUID()}`]) {
      const res = await call(t);
      expect(res.status).toBe(401);
      expect(res.text).toBe(INVALID_TOKEN);
      expect(res.text).not.toContain("Comida");
    }
  });

  it("registra el uso del token", async () => {
    const { token: fresh, tokenId } = await createToken(userId);
    expect((await call(fresh)).status).toBe(200);
    const { data, error } = await adminClient()
      .from("api_tokens")
      .select("last_used_at")
      .eq("id", tokenId)
      .single();
    if (error) throw error;
    expect(data.last_used_at).not.toBeNull();
  });

  it("cuenta para el mismo límite por minuto que guardar gastos", async () => {
    // Si las llamadas cruzan el cambio de minuto, el contador se parte: se reintenta una vez.
    for (let attempt = 0; attempt < 2; attempt++) {
      const { token: rlToken, tokenId } = await createToken(userId);
      for (let i = 0; i < 30; i++) await call(rlToken);
      const last = await call(rlToken);
      const { data: buckets, error } = await adminClient()
        .from("api_token_hits")
        .select("minute")
        .eq("token_id", tokenId);
      if (error) throw error;
      if (buckets.length > 1 && attempt === 0) continue;

      expect(last.status).toBe(429);
      expect(last.text).toBe("Demasiadas capturas seguidas. Espera un minuto.");
      return;
    }
  });

  it("otros métodos → 405 con Allow: GET, POST", async () => {
    const res = await call(token, "PUT");
    expect(res.status).toBe(405);
    expect(res.allow).toBe("GET, POST");
  });

  it("capture_options no se puede llamar con la llave publishable ni como authenticated", async () => {
    const { apiUrl, publishableKey } = inject("supabase");
    const anon = createClient(apiUrl, publishableKey, noSession);
    const asAnon = await anon.rpc("capture_options", { p_token_hash: sha256Hex(token) });
    expect(asAnon.error?.code).toBe("42501");

    const user = await createTestUser(uniqueEmail("capture-opts-auth"));
    userIds.push(user.userId);
    const asUser = await user.client.rpc("capture_options", { p_token_hash: sha256Hex(token) });
    expect(asUser.error?.code).toBe("42501");
  });
});
