import { createHash, randomBytes, randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, inject, it } from "vitest";
import { adminClient, createTestUser, deleteTestUsers, uniqueEmail } from "./helpers";

const noSession = {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
} as const;

function sha256Hex(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

/** Crea un token del Atajo para el usuario (solo se guarda su hash) y devuelve el token en claro. */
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

type CaptureBody = {
  amount?: unknown;
  category?: unknown;
  note?: unknown;
  account?: unknown;
  idempotency_key?: unknown;
};

async function capture(token: string | null, body: CaptureBody, method = "POST") {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (token !== null) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(
    process.env.CAPTURE_URL ?? `${inject("supabase").apiUrl}/functions/v1/capture`,
    {
      method,
      headers,
      body: method === "GET" ? undefined : JSON.stringify(body),
    },
  );
  return {
    status: res.status,
    text: await res.text(),
    contentType: res.headers.get("content-type"),
  };
}

const body = (overrides: CaptureBody = {}): CaptureBody => ({
  amount: 145.5,
  category: "Comida",
  idempotency_key: randomUUID(),
  ...overrides,
});

async function rowsFor(userId: string, idempotencyKey: string) {
  const { data, error } = await adminClient()
    .from("transactions")
    .select("amount_cents, kind, source, note, account_id")
    .eq("user_id", userId)
    .eq("idempotency_key", idempotencyKey);
  if (error) throw error;
  return data;
}

describe("Edge Function capture (Atajo iOS)", () => {
  const userIds: string[] = [];
  let userId: string;
  let accountId: string;
  let creditId: string;
  let token: string;

  beforeAll(async () => {
    const user = await createTestUser(uniqueEmail("capture"));
    userId = user.userId;
    userIds.push(userId);

    const { data: account, error: accountError } = await user.client
      .from("accounts")
      .insert({ name: "Débito", type: "debit" })
      .select("id")
      .single();
    if (accountError) throw accountError;
    accountId = account.id;

    const { data: others, error: othersError } = await user.client
      .from("accounts")
      .insert([
        { name: "Crédito", type: "credit", archived: false },
        { name: "Vieja", type: "cash", archived: true },
      ])
      .select("id, name");
    if (othersError) throw othersError;
    creditId = others.find((a) => a.name === "Crédito")!.id;

    const { error: profileError } = await user.client
      .from("profiles")
      .update({ default_account_id: accountId })
      .eq("user_id", userId);
    if (profileError) throw profileError;

    const { error: categoriesError } = await user.client.from("categories").insert([
      { name: "Comida", kind: "expense", color_index: 0, archived: false },
      { name: "Sueldo", kind: "income", color_index: 1, archived: false },
      { name: "Viejo", kind: "expense", color_index: 2, archived: true },
    ]);
    if (categoriesError) throw categoriesError;

    ({ token } = await createToken(userId));
  });

  afterAll(async () => {
    await deleteTestUsers(userIds);
  });

  it("token válido → 200 con el texto del Atajo y fila con source 'api'", async () => {
    const payload = body({ note: "tacos" });
    const res = await capture(token, payload);
    expect(res.status).toBe(200);
    expect(res.text).toBe("✓ Comida −$145.50 · Débito");
    expect(res.contentType).toBe("text/plain; charset=utf-8");

    const rows = await rowsFor(userId, payload.idempotency_key as string);
    expect(rows).toEqual([
      { amount_cents: 14550, kind: "expense", source: "api", note: "tacos", account_id: accountId },
    ]);
  });

  it("ingreso → signo más", async () => {
    const res = await capture(token, body({ amount: 1000, category: "Sueldo" }));
    expect(res.status).toBe(200);
    expect(res.text).toBe("✓ Sueldo +$1,000 · Débito");
  });

  it("sin token → 401", async () => {
    const res = await capture(null, body());
    expect(res.status).toBe(401);
    expect(res.text).toBe("Token inválido. Revisa el Atajo en Ajustes › Atajo de iOS.");
  });

  it("token desconocido o revocado → 401 sin fila", async () => {
    const revoked = await createToken(userId, { revoked: true });
    for (const t of [revoked.token, `dfk_${randomUUID()}`]) {
      const payload = body();
      const res = await capture(t, payload);
      expect(res.status).toBe(401);
      expect(res.text).toBe("Token inválido. Revisa el Atajo en Ajustes › Atajo de iOS.");
      expect(res.text).not.toContain(t);
      expect(await rowsFor(userId, payload.idempotency_key as string)).toEqual([]);
    }
  });

  it("método distinto de GET o POST → 405", async () => {
    const res = await capture(token, {}, "PUT");
    expect(res.status).toBe(405);
  });

  it.each([0, -5, 0.001, 100000.01, "-5", "0"])("amount %s → 422 sin fila", async (amount) => {
    const payload = body({ amount });
    const res = await capture(token, payload);
    expect(res.status).toBe(422);
    expect(res.text).toBe("El monto debe ser mayor a 0 y hasta $100,000, con máximo 2 decimales.");
    expect(await rowsFor(userId, payload.idempotency_key as string)).toEqual([]);
  });

  it.each([
    ["sin idempotency_key", { idempotency_key: undefined }],
    ["idempotency_key corta", { idempotency_key: "abc" }],
    ["sin rubro", { category: undefined }],
    ["amount no numérico", { amount: "abc" }],
    ["nota > 280", { note: "x".repeat(281) }],
  ])("cuerpo inválido (%s) → 422", async (_label, overrides) => {
    const res = await capture(token, body(overrides as CaptureBody));
    expect(res.status).toBe(422);
    expect(res.text).toBe("Faltan datos: monto, rubro e idempotency_key.");
  });

  it('amount "145.50" como texto → 200', async () => {
    const payload = body({ amount: "145.50" });
    const res = await capture(token, payload);
    expect(res.status).toBe(200);
    expect(res.text).toBe("✓ Comida −$145.50 · Débito");
    expect((await rowsFor(userId, payload.idempotency_key as string))[0]?.amount_cents).toBe(14550);
  });

  it('category "comida" (minúsculas y espacios) → 200 con el nombre real', async () => {
    const res = await capture(token, body({ category: "  comida " }));
    expect(res.status).toBe(200);
    expect(res.text).toBe("✓ Comida −$145.50 · Débito");
  });

  it.each(["Viajes", "Viejo"])("rubro inexistente o archivado (%s) → 422 sin fila", async (cat) => {
    const payload = body({ category: cat });
    const res = await capture(token, payload);
    expect(res.status).toBe(422);
    expect(res.text).toBe(`No existe el rubro «${cat}».`);
    expect(await rowsFor(userId, payload.idempotency_key as string)).toEqual([]);
  });

  it("misma idempotency_key en paralelo → ambas 200, una nueva y otra «Ya registrado», 1 fila", async () => {
    const payload = body({ amount: 99.9 });
    const [a, b] = await Promise.all([capture(token, payload), capture(token, payload)]);
    expect(a.status).toBe(200);
    expect(b.status).toBe(200);
    expect([a.text, b.text].sort()).toEqual([
      "✓ Comida −$99.90 · Débito",
      "✓ Ya registrado: Comida −$99.90 · Débito",
    ]);
    expect(await rowsFor(userId, payload.idempotency_key as string)).toHaveLength(1);

    // Un reintento posterior (aunque cambie el monto) devuelve lo ya registrado.
    const retry = await capture(token, { ...payload, amount: 1 });
    expect(retry.status).toBe(200);
    expect(retry.text).toBe("✓ Ya registrado: Comida −$99.90 · Débito");
    expect(await rowsFor(userId, payload.idempotency_key as string)).toHaveLength(1);
  });

  it("account «crédito» (minúsculas y espacios) → 200 en esa cuenta con su nombre real", async () => {
    const payload = body({ account: "  crédito " });
    const res = await capture(token, payload);
    expect(res.status).toBe(200);
    expect(res.text).toBe("✓ Comida −$145.50 · Crédito");
    const rows = await rowsFor(userId, payload.idempotency_key as string);
    expect(rows.map((r) => r.account_id)).toEqual([creditId]);
  });

  it.each([null, "", "   "])("account %j → cuenta predeterminada", async (account) => {
    const payload = body({ account });
    const res = await capture(token, payload);
    expect(res.status).toBe(200);
    expect(res.text).toBe("✓ Comida −$145.50 · Débito");
    const rows = await rowsFor(userId, payload.idempotency_key as string);
    expect(rows.map((r) => r.account_id)).toEqual([accountId]);
  });

  it.each(["Ahorro", "Vieja"])(
    "cuenta inexistente o archivada (%s) → 422 sin fila",
    async (acct) => {
      const payload = body({ account: acct });
      const res = await capture(token, payload);
      expect(res.status).toBe(422);
      expect(res.text).toBe(`No existe la cuenta «${acct}».`);
      expect(await rowsFor(userId, payload.idempotency_key as string)).toEqual([]);
    },
  );

  it("account > 60 caracteres → 422 cuerpo inválido", async () => {
    const res = await capture(token, body({ account: "x".repeat(61) }));
    expect(res.status).toBe(422);
    expect(res.text).toBe("Faltan datos: monto, rubro e idempotency_key.");
  });

  it("duplicado muestra la cuenta donde quedó la primera captura", async () => {
    const payload = body({ amount: 12, account: "Crédito" });
    expect((await capture(token, payload)).text).toBe("✓ Comida −$12 · Crédito");
    const retry = await capture(token, { ...payload, account: undefined });
    expect(retry.status).toBe(200);
    expect(retry.text).toBe("✓ Ya registrado: Comida −$12 · Crédito");
  });

  it("perfil sin cuenta por defecto → 422", async () => {
    const other = await createTestUser(uniqueEmail("capture-noacct"));
    userIds.push(other.userId);
    const { error } = await other.client
      .from("categories")
      .insert({ name: "Comida", kind: "expense", color_index: 0 });
    if (error) throw error;
    const { token: otherToken } = await createToken(other.userId);

    const payload = body();
    const res = await capture(otherToken, payload);
    expect(res.status).toBe(422);
    expect(res.text).toBe("Elige una cuenta para el Atajo en Ajustes › Cuentas.");
    expect(await rowsFor(other.userId, payload.idempotency_key as string)).toEqual([]);

    // Con account explícita no hace falta cuenta predeterminada.
    const { error: acctError } = await other.client
      .from("accounts")
      .insert({ name: "Efectivo", type: "cash" });
    if (acctError) throw acctError;
    const withAccount = await capture(otherToken, body({ account: "Efectivo" }));
    expect(withAccount.status).toBe(200);
    expect(withAccount.text).toBe("✓ Comida −$145.50 · Efectivo");
  });

  it("31 llamadas en el mismo minuto → la 31.ª es 429", async () => {
    // Si las 31 llamadas cruzan el cambio de minuto, el contador se parte: se reintenta una vez.
    for (let attempt = 0; attempt < 2; attempt++) {
      const { token: rlToken, tokenId } = await createToken(userId);
      const statuses: number[] = [];
      let last = "";
      for (let i = 0; i < 31; i++) {
        // Llamadas autorizadas que no crean filas: rubro inexistente (cuenta para el límite).
        const res = await capture(rlToken, body({ category: "Nada" }));
        statuses.push(res.status);
        last = res.text;
      }
      const { data: buckets, error } = await adminClient()
        .from("api_token_hits")
        .select("minute")
        .eq("token_id", tokenId);
      if (error) throw error;
      if (buckets.length > 1 && attempt === 0) continue;

      expect(buckets).toHaveLength(1);
      expect(statuses.slice(0, 30).every((s) => s === 422)).toBe(true);
      expect(statuses[30]).toBe(429);
      expect(last).toBe("Demasiadas capturas seguidas. Espera un minuto.");
      return;
    }
  });

  it("capture_transaction no se puede llamar con la llave publishable", async () => {
    const { apiUrl, publishableKey } = inject("supabase");
    const anon = createClient(apiUrl, publishableKey, noSession);
    const { error } = await anon.rpc("capture_transaction", {
      p_token_hash: sha256Hex(token),
      p_amount_cents: 100,
      p_category: "Comida",
      p_note: "",
      p_idempotency_key: randomUUID(),
    });
    expect(error?.code).toBe("42501");
  });

  it("capture_transaction no se puede llamar como authenticated", async () => {
    const user = await createTestUser(uniqueEmail("capture-auth"));
    userIds.push(user.userId);
    const { error } = await user.client.rpc("capture_transaction", {
      p_token_hash: sha256Hex(token),
      p_amount_cents: 100,
      p_category: "Comida",
      p_note: "",
      p_idempotency_key: randomUUID(),
    });
    expect(error?.code).toBe("42501");
  });

  it("api_tokens: un usuario solo ve sus tokens", async () => {
    const user = await createTestUser(uniqueEmail("capture-rls"));
    userIds.push(user.userId);
    const { data, error } = await user.client.from("api_tokens").select("id");
    expect(error).toBeNull();
    expect(data).toEqual([]);
  });
});

describe("capture_transaction: cuenta de vales", () => {
  const userIds: string[] = [];
  let userId: string;
  let token: string;

  beforeAll(async () => {
    const user = await createTestUser(uniqueEmail("capture-vales"));
    userId = user.userId;
    userIds.push(userId);

    const { data: cats, error: catError } = await user.client
      .from("categories")
      .insert([
        { name: "Comida", kind: "expense", color_index: 0 },
        { name: "Súper", kind: "expense", color_index: 1 },
        { name: "Transporte", kind: "expense", color_index: 2 },
      ])
      .select("id, name");
    if (catError) throw catError;
    const ids = (n: string) => cats.find((c) => c.name === n)!.id;

    const { error } = await user.client.rpc("save_account", {
      p_id: null as unknown as string,
      p_name: "Vales",
      p_type: "voucher",
      p_initial_balance_cents: 0,
      p_category_ids: [ids("Súper"), ids("Comida")],
      p_monthly_amount_cents: 150000,
      p_renewal_day: 1,
    });
    if (error) throw error;
    ({ token } = await createToken(userId));
  });

  afterAll(async () => {
    await deleteTestUsers(userIds);
  });

  // La Edge Function aún no traduce este status: se prueba la RPC con la llave de servicio.
  async function rpc(category: string, key: string) {
    const { data, error } = await adminClient().rpc("capture_transaction", {
      p_token_hash: sha256Hex(token),
      p_amount_cents: 5000,
      p_category: category,
      p_note: "",
      p_idempotency_key: key,
      p_account: "Vales",
    });
    if (error) throw error;
    return data as Record<string, unknown>;
  }

  it("rubro no permitido → voucher_category con los rubros y sin fila", async () => {
    const key = randomUUID();
    expect(await rpc("Transporte", key)).toEqual({
      status: "voucher_category",
      allowed: "Comida, Súper",
    });
    expect(await rowsFor(userId, key)).toEqual([]);
  });

  it("rubro permitido → ok", async () => {
    const key = randomUUID();
    expect(await rpc("Comida", key)).toMatchObject({ status: "ok", account_name: "Vales" });
    expect(await rowsFor(userId, key)).toHaveLength(1);
  });
});
