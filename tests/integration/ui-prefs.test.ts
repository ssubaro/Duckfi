import type { SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { fetchLayout, upsertLayout } from "@/lib/data/ui-prefs-queries";
import type { Database } from "@/lib/supabase/database.types";
import { layoutInputSchema } from "@/lib/validation/layout";
import { createTestUser, deleteTestUsers, uniqueEmail } from "./helpers";

describe("preferencias de ventanas", () => {
  let a: SupabaseClient<Database>;
  let b: SupabaseClient<Database>;
  const ids: string[] = [];

  beforeAll(async () => {
    const ua = await createTestUser(uniqueEmail("prefs-a"));
    const ub = await createTestUser(uniqueEmail("prefs-b"));
    a = ua.client;
    b = ub.client;
    ids.push(ua.userId, ub.userId);
  });

  afterAll(async () => {
    await deleteTestUsers(ids);
  });

  it("sin fila devuelve null", async () => {
    expect(await fetchLayout(a, "inicio")).toBeNull();
  });

  it("guarda, relee y actualiza (upsert)", async () => {
    await upsertLayout(a, {
      screen: "inicio",
      order: ["resumen", "graficas"],
      minimized: ["graficas"],
    });
    expect(await fetchLayout(a, "inicio")).toEqual({
      order: ["resumen", "graficas"],
      minimized: ["graficas"],
    });
    await upsertLayout(a, { screen: "inicio", order: ["graficas", "resumen"], minimized: [] });
    expect(await fetchLayout(a, "inicio")).toEqual({
      order: ["graficas", "resumen"],
      minimized: [],
    });
  });

  it("otro usuario no ve la fila", async () => {
    expect(await fetchLayout(b, "inicio")).toBeNull();
  });

  it("screen otra es error de validación", () => {
    const r = layoutInputSchema.safeParse({ screen: "otra", order: [], minimized: [] });
    expect(r.success).toBe(false);
  });
});
