import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { fetchTransactionRows } from "@/lib/data/transactions-queries";
import type { Database } from "@/lib/supabase/database.types";
import { inject } from "vitest";
import { createTestUser, deleteTestUsers, uniqueEmail } from "./helpers";

describe("fetchTransactionRows", () => {
  let client: SupabaseClient<Database>;
  let userId: string;

  beforeAll(async () => {
    ({ client, userId } = await createTestUser(uniqueEmail("txlist")));
    const cat = await client
      .from("categories")
      .insert({ name: "Comida", kind: "expense", color_index: 3 })
      .select("id")
      .single();
    const acc = await client
      .from("accounts")
      .insert({ name: "Débito", type: "debit" })
      .select("id")
      .single();
    if (cat.error || acc.error) throw cat.error ?? acc.error;
    const base = {
      category_id: cat.data.id,
      account_id: acc.data.id,
      kind: "expense",
      source: "web",
    };
    const ins = await client.from("transactions").insert([
      {
        ...base,
        amount_cents: 100,
        occurred_at: "2026-12-05T18:00:00Z",
        note: "dentro",
        source: "api",
      },
      { ...base, amount_cents: 200, occurred_at: "2026-12-05T20:00:00Z", note: "dentro tarde" },
      // 2026-12-16 00:30 UTC = 15 dic 18:30 en CDMX (dentro de 1-15 dic)
      { ...base, amount_cents: 300, occurred_at: "2026-12-16T00:30:00Z", note: "borde" },
      // 2026-12-16 06:30 UTC = 16 dic 00:30 en CDMX (fuera)
      { ...base, amount_cents: 400, occurred_at: "2026-12-16T06:30:00Z", note: "fuera" },
    ]);
    if (ins.error) throw ins.error;
  });

  afterAll(async () => {
    await deleteTestUsers([userId]);
  });

  it("trae las filas del rango con rubro y cuenta, más recientes primero", async () => {
    const rows = await fetchTransactionRows(client, {
      from: "2026-12-01T06:00:00.000Z",
      to: "2026-12-16T06:00:00.000Z",
    });
    expect(rows.map((r) => r.note)).toEqual(["borde", "dentro tarde", "dentro"]);
    expect(rows[2]).toMatchObject({
      kind: "expense",
      amountCents: 100,
      source: "api",
      categoryName: "Comida",
      colorIndex: 3,
      accountName: "Débito",
      voucher: false,
    });
  });

  // Usuario sembrado en seeds/e2e.sql: Débito + Vales.
  it("marca voucher: true solo en las filas de la cuenta de Vales", async () => {
    const { apiUrl, publishableKey } = inject("supabase");
    const vales = createClient<Database>(apiUrl, publishableKey, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });
    const { error } = await vales.auth.signInWithPassword({
      email: "vales@duckfi.test",
      password: "prefs-duckfi-local",
    });
    if (error) throw error;
    const rows = await fetchTransactionRows(vales, {
      from: "2000-01-01T00:00:00.000Z",
      to: "2100-01-01T00:00:00.000Z",
    });
    expect(rows.length).toBeGreaterThan(0);
    for (const r of rows) expect(r.voucher).toBe(r.accountName === "Vales");
    expect(rows.some((r) => r.voucher)).toBe(true);
    expect(rows.some((r) => !r.voucher)).toBe(true);
  });

  // Inicio pide 6 meses de golpe; PostgREST corta cada respuesta en max_rows (1000).
  it("trae más de 1000 filas (pagina)", async () => {
    const { data: cat } = await client.from("categories").select("id").limit(1).single();
    const { data: acc } = await client.from("accounts").select("id").limit(1).single();
    if (!cat || !acc) throw new Error("faltan rubro o cuenta");
    const start = Date.parse("2025-01-01T12:00:00Z");
    const bulk = Array.from({ length: 1005 }, (_, i) => ({
      category_id: cat.id,
      account_id: acc.id,
      kind: "expense",
      source: "web",
      amount_cents: 1,
      // Pares de filas con el mismo instante: el orden debe ser estable entre páginas.
      occurred_at: new Date(start + Math.floor(i / 2) * 60_000).toISOString(),
      note: `bulk-${i}`,
    }));
    const ins = await client.from("transactions").insert(bulk);
    if (ins.error) throw ins.error;

    const rows = await fetchTransactionRows(client, {
      from: "2025-01-01T00:00:00.000Z",
      to: "2025-02-01T00:00:00.000Z",
    });
    expect(rows).toHaveLength(1005);
    expect(new Set(rows.map((r) => r.id)).size).toBe(1005);
  });
});
