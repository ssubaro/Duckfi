import type { SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { fetchAccounts, fetchCategories, fetchProfile } from "@/lib/data/catalog-queries";
import type { Database } from "@/lib/supabase/database.types";
import { createTestUser, deleteTestUsers, uniqueEmail } from "./helpers";

describe("lectura del catálogo", () => {
  let client: SupabaseClient<Database>;
  let userId: string;
  let archivedAccountId: string;

  beforeAll(async () => {
    ({ client, userId } = await createTestUser(uniqueEmail("catalog")));
    const cats = await client.from("categories").insert([
      { name: "Activo", kind: "expense", color_index: 1, archived: false },
      { name: "Archivado", kind: "expense", color_index: 2, archived: true },
    ]);
    if (cats.error) throw cats.error;
    const accs = await client
      .from("accounts")
      .insert([
        { name: "Viva", type: "cash", archived: false },
        { name: "Vieja", type: "debit", archived: true },
      ])
      .select("id, name");
    if (accs.error) throw accs.error;
    archivedAccountId = accs.data.find((a) => a.name === "Vieja")!.id;
  });

  afterAll(async () => {
    await deleteTestUsers([userId]);
  });

  it("listCategories excluye archivados por defecto", async () => {
    const names = (await fetchCategories(client)).map((c) => c.name);
    expect(names).toContain("Activo");
    expect(names).not.toContain("Archivado");
  });

  it("includeArchived los incluye", async () => {
    const names = (await fetchCategories(client, { includeArchived: true })).map((c) => c.name);
    expect(names).toEqual(expect.arrayContaining(["Activo", "Archivado"]));
  });

  it("listAccounts excluye archivadas por defecto", async () => {
    expect((await fetchAccounts(client)).map((a) => a.name)).toEqual(["Viva"]);
    expect((await fetchAccounts(client, { includeArchived: true })).map((a) => a.name)).toContain(
      "Vieja",
    );
  });

  it("getProfile devuelve el perfil propio", async () => {
    expect((await fetchProfile(client)).user_id).toBe(userId);
  });

  it("archivar la cuenta predeterminada (en dos pasos) deja el perfil sin predeterminada", async () => {
    const set = await client
      .from("profiles")
      .update({ default_account_id: archivedAccountId })
      .eq("user_id", userId);
    expect(set.error).toBeNull();
    const clear = await client
      .from("profiles")
      .update({ default_account_id: null })
      .eq("user_id", userId);
    expect(clear.error).toBeNull();
    expect((await fetchProfile(client)).default_account_id).toBeNull();
  });
});
