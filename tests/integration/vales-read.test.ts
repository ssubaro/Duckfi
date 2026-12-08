import { createClient } from "@supabase/supabase-js";
import { describe, expect, inject, it } from "vitest";
import { fetchValesMonth, fetchVoucherCategoryIds } from "@/lib/data/vales-queries";
import { todayLocal } from "@/lib/domain/period";
import { valesMonth } from "@/lib/domain/vales";
import type { Database } from "@/lib/supabase/database.types";
import { adminClient, createTestUser, deleteTestUsers, uniqueEmail } from "./helpers";

async function valesUser() {
  const { apiUrl, publishableKey } = inject("supabase");
  const client = createClient<Database>(apiUrl, publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const { error } = await client.auth.signInWithPassword({
    email: "vales@duckfi.test",
    password: "prefs-duckfi-local",
  });
  if (error) throw error;
  return client;
}

describe("vales (lectura de rubros y mes de vales)", () => {
  it("rubros de vales y mes de vales del usuario vales@", async () => {
    const client = await valesUser();
    const ids = await fetchVoucherCategoryIds(client);
    const { data } = await client
      .from("categories")
      .select("name")
      .in("id", [...ids]);
    expect((data ?? []).map((c) => c.name).sort()).toEqual(["Comida", "Salidas", "Súper"]);
    // Seed: monto mensual 2,000, renovación el día 1; gasto de 300 en Comida (el ingreso se ignora).
    const month = await fetchValesMonth(client, todayLocal());
    expect(month).toMatchObject({ monthlyCents: 200000, spentCents: 30000 });
    expect([...(month?.spentByCategory.values() ?? [])]).toEqual([30000]);
    expect(month?.nextRenewal).toBe(valesMonth(todayLocal(), 1).nextRenewal);
  });

  it("sin cuentas Vales: sin rubros y mes de vales null", async () => {
    const { client, userId } = await createTestUser(uniqueEmail("novales"));
    try {
      expect((await fetchVoucherCategoryIds(client)).size).toBe(0);
      expect(await fetchValesMonth(client, "2026-12-03")).toBeNull();
    } finally {
      await deleteTestUsers([userId]);
    }
  });

  it("una cuenta Vales archivada deja de aportar rubros y mes de vales", async () => {
    const { client, userId } = await createTestUser(uniqueEmail("archvales"));
    try {
      const cat = await client
        .from("categories")
        .insert({ name: "Comida", kind: "expense", color_index: 0 })
        .select("id")
        .single();
      const acc = await client
        .from("accounts")
        .insert({ name: "Vales", type: "voucher", monthly_amount_cents: 100000, renewal_day: 1 })
        .select("id")
        .single();
      if (cat.error || acc.error) throw cat.error ?? acc.error;
      const link = await client
        .from("account_categories")
        .insert({ account_id: acc.data.id, category_id: cat.data.id });
      if (link.error) throw link.error;
      expect([...(await fetchVoucherCategoryIds(client))]).toEqual([cat.data.id]);

      expect(await fetchValesMonth(client, "2026-12-03")).not.toBeNull();

      const arch = await adminClient()
        .from("accounts")
        .update({ archived: true })
        .eq("id", acc.data.id);
      if (arch.error) throw arch.error;
      expect((await fetchVoucherCategoryIds(client)).size).toBe(0);
      expect(await fetchValesMonth(client, "2026-12-03")).toBeNull();
    } finally {
      await deleteTestUsers([userId]);
    }
  });

  it("el mes de vales se corta por fecha local de Ciudad de México", async () => {
    const { client, userId } = await createTestUser(uniqueEmail("mesvales"));
    try {
      const cat = await client
        .from("categories")
        .insert({ name: "Comida", kind: "expense", color_index: 0 })
        .select("id")
        .single();
      const acc = await client
        .from("accounts")
        .insert({ name: "Vales", type: "voucher", monthly_amount_cents: 100000, renewal_day: 15 })
        .select("id")
        .single();
      if (cat.error || acc.error) throw cat.error ?? acc.error;
      const link = await client
        .from("account_categories")
        .insert({ account_id: acc.data.id, category_id: cat.data.id });
      if (link.error) throw link.error;
      // Hoy 2026-12-20, renovación el 15: mes de vales [2026-12-15, 2027-01-15). CDMX = UTC-6.
      const inc = await client
        .from("categories")
        .insert({ name: "Depósito", kind: "income", color_index: 1 })
        .select("id")
        .single();
      if (inc.error) throw inc.error;
      const tx = (amount_cents: number, occurred_at: string, kind = "expense") => ({
        account_id: acc.data.id,
        category_id: kind === "income" ? inc.data.id : cat.data.id,
        amount_cents,
        kind,
        occurred_at,
      });
      const ins = await client.from("transactions").insert([
        tx(1_000, "2026-12-15T05:30:00Z"), // 14 dic 23:30 CDMX: mes anterior, fuera
        tx(2_000, "2026-12-15T06:00:00Z"), // 15 dic 00:00 CDMX: primer instante del mes
        tx(4_000, "2027-01-15T05:30:00Z"), // 14 ene 23:30 CDMX: último día del mes
        tx(8_000, "2027-01-15T06:00:00Z"), // 15 ene 00:00 CDMX: mes siguiente, fuera
        tx(16_000, "2026-12-16T18:00:00Z", "income"), // ingresos en Vales se ignoran
      ]);
      if (ins.error) throw ins.error;
      const month = await fetchValesMonth(client, "2026-12-20");
      expect(month).toMatchObject({
        monthlyCents: 100000,
        spentCents: 6_000,
        nextRenewal: "2027-01-15",
      });
      expect(month?.spentByCategory.get(cat.data.id)).toBe(6_000);
    } finally {
      await deleteTestUsers([userId]);
    }
  });
});
