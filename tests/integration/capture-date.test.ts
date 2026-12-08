import { createHash, randomBytes, randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, inject, it } from "vitest";
import { adminClient, createTestUser, deleteTestUsers, uniqueEmail } from "./helpers";

// POST /functions/v1/capture con occurred_at: el Atajo manda la fecha real del gasto (por
// ejemplo, uno guardado sin internet que se envía después). CAPTURE_URL permite apuntar a una
// copia local de la función (deno run).

const captureUrl = () =>
  process.env.CAPTURE_URL ?? `${inject("supabase").apiUrl}/functions/v1/capture`;

const INVALID_DATE = "La fecha del gasto no es válida: debe ser de los últimos 30 días.";
const DAY = 24 * 60 * 60 * 1000;

function sha256Hex(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

/** ISO 8601 con zona de Ciudad de México (−06:00), como lo formatea la app Atajos. */
function mexicoIso(ms: number): string {
  const local = new Date(ms - 6 * 60 * 60 * 1000).toISOString().slice(0, 19);
  return `${local}-06:00`;
}

async function capture(token: string, payload: Record<string, unknown>) {
  const res = await fetch(captureUrl(), {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return { status: res.status, text: await res.text() };
}

describe("POST capture con occurred_at (fecha real del gasto)", () => {
  const userIds: string[] = [];
  let userId: string;
  let token: string;

  const payload = (overrides: Record<string, unknown> = {}) => ({
    amount: 50,
    category: "Comida",
    idempotency_key: randomUUID(),
    ...overrides,
  });

  async function occurredAt(key: string): Promise<string[]> {
    const { data, error } = await adminClient()
      .from("transactions")
      .select("occurred_at")
      .eq("user_id", userId)
      .eq("idempotency_key", key);
    if (error) throw error;
    return data.map((r) => new Date(r.occurred_at).toISOString());
  }

  beforeAll(async () => {
    const user = await createTestUser(uniqueEmail("capture-fecha"));
    userId = user.userId;
    userIds.push(userId);

    const { data: account, error: accountError } = await user.client
      .from("accounts")
      .insert({ name: "Efectivo", type: "cash", archived: false })
      .select("id")
      .single();
    if (accountError) throw accountError;
    const { error: profileError } = await user.client
      .from("profiles")
      .update({ default_account_id: account.id })
      .eq("user_id", userId);
    if (profileError) throw profileError;
    const { error: catError } = await user.client
      .from("categories")
      .insert({ name: "Comida", kind: "expense", color_index: 0, archived: false });
    if (catError) throw catError;

    token = `dfk_${randomBytes(32).toString("base64url")}`;
    const { error } = await adminClient()
      .from("api_tokens")
      .insert({ user_id: userId, token_hash: sha256Hex(token) });
    if (error) throw error;
  });

  afterAll(async () => {
    await deleteTestUsers(userIds);
  });

  it("fecha de hace 3 días → 200 y el movimiento queda con esa fecha", async () => {
    const when = Date.now() - 3 * DAY;
    const p = payload({ occurred_at: mexicoIso(when) });
    const res = await capture(token, p);
    expect(res.status).toBe(200);
    expect(res.text).toBe("✓ Comida −$50 · Efectivo");
    expect(await occurredAt(p.idempotency_key)).toEqual([
      new Date(Math.floor(when / 1000) * 1000).toISOString(),
    ]);
  });

  it("sin fecha → la hora en que llega, como hoy", async () => {
    const before = Date.now() - 5000;
    const p = payload();
    expect((await capture(token, p)).status).toBe(200);
    const [stored] = await occurredAt(p.idempotency_key);
    expect(new Date(stored!).getTime()).toBeGreaterThanOrEqual(before);
    expect(new Date(stored!).getTime()).toBeLessThanOrEqual(Date.now() + 5000);
  });

  it.each([
    ["más de 10 minutos en el futuro", () => mexicoIso(Date.now() + 60 * 60 * 1000)],
    ["más de 30 días atrás", () => mexicoIso(Date.now() - 31 * DAY)],
    ["sin zona horaria", () => "2026-12-05T09:30:15"],
    ["texto", () => "ayer"],
  ])("%s → 422 sin fila", async (_label, makeDate) => {
    const p = payload({ occurred_at: makeDate() });
    const res = await capture(token, p);
    expect(res.status).toBe(422);
    expect(res.text).toBe(INVALID_DATE);
    expect(await occurredAt(p.idempotency_key)).toEqual([]);
  });

  it("reenviar un pendiente (misma clave y fecha) → «Ya registrado», sin duplicar", async () => {
    const p = payload({ occurred_at: mexicoIso(Date.now() - 2 * DAY) });
    expect((await capture(token, p)).status).toBe(200);
    const again = await capture(token, p);
    expect(again.status).toBe(200);
    expect(again.text).toBe("✓ Ya registrado: Comida −$50 · Efectivo");
    expect(await occurredAt(p.idempotency_key)).toHaveLength(1);
  });
});
