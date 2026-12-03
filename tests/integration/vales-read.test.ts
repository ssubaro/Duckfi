import { createClient } from "@supabase/supabase-js";
import { describe, expect, inject, it } from "vitest";
import { fetchVoucherBalance, fetchVoucherCategoryIds } from "@/lib/data/vales-queries";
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

describe("vales (lectura de rubros y saldo)", () => {
  it("rubros de vales y saldo del usuario vales@", async () => {
    const client = await valesUser();
    const ids = await fetchVoucherCategoryIds(client);
    const { data } = await client
      .from("categories")
      .select("name")
      .in("id", [...ids]);
    expect((data ?? []).map((c) => c.name).sort()).toEqual(["Comida", "Salidas", "Súper"]);
    // 2,000 de vales cargados menos 300 gastados.
    expect(await fetchVoucherBalance(client)).toBe(170_000);
  });

  it("sin cuentas Vales: sin rubros y saldo null", async () => {
    const { client, userId } = await createTestUser(uniqueEmail("novales"));
    try {
      expect((await fetchVoucherCategoryIds(client)).size).toBe(0);
      expect(await fetchVoucherBalance(client)).toBeNull();
    } finally {
      await deleteTestUsers([userId]);
    }
  });

  it("una cuenta Vales archivada deja de aportar rubros y saldo", async () => {
    const { client, userId } = await createTestUser(uniqueEmail("archvales"));
    try {
      const cat = await client
        .from("categories")
        .insert({ name: "Comida", kind: "expense", color_index: 0 })
        .select("id")
        .single();
      const acc = await client
        .from("accounts")
        .insert({ name: "Vales", type: "voucher" })
        .select("id")
        .single();
      if (cat.error || acc.error) throw cat.error ?? acc.error;
      const link = await client
        .from("account_categories")
        .insert({ account_id: acc.data.id, category_id: cat.data.id });
      if (link.error) throw link.error;
      expect([...(await fetchVoucherCategoryIds(client))]).toEqual([cat.data.id]);
      expect(await fetchVoucherBalance(client)).toBe(0);

      const arch = await adminClient()
        .from("accounts")
        .update({ archived: true })
        .eq("id", acc.data.id);
      if (arch.error) throw arch.error;
      expect((await fetchVoucherCategoryIds(client)).size).toBe(0);
      expect(await fetchVoucherBalance(client)).toBeNull();
    } finally {
      await deleteTestUsers([userId]);
    }
  });
});
