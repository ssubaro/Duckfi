import { afterAll, describe, expect, it } from "vitest";
import { adminClient, createTestUser, deleteTestUsers, uniqueEmail } from "./helpers";

const ids: string[] = [];
afterAll(() => deleteTestUsers(ids));

describe("profiles.onboarding_step", () => {
  it("un usuario nuevo empieza sin onboarded_at y en el paso 0", async () => {
    const { userId } = await createTestUser(uniqueEmail("onb-step"), { keepDefaults: true });
    ids.push(userId);
    const { data, error } = await adminClient()
      .from("profiles")
      .select("onboarded_at, onboarding_step")
      .eq("user_id", userId)
      .single();
    expect(error).toBeNull();
    expect(data).toEqual({ onboarded_at: null, onboarding_step: 0 });
  });

  it("el check rechaza -1 y 8 y acepta 0 y 7", async () => {
    const { client, userId } = await createTestUser(uniqueEmail("onb-check"), {
      keepDefaults: true,
    });
    ids.push(userId);
    for (const bad of [-1, 8]) {
      const r = await client
        .from("profiles")
        .update({ onboarding_step: bad })
        .eq("user_id", userId);
      expect(r.error?.code).toBe("23514");
    }
    for (const ok of [7, 0]) {
      const r = await client.from("profiles").update({ onboarding_step: ok }).eq("user_id", userId);
      expect(r.error).toBeNull();
    }
  });

  it("los perfiles existentes siguen con onboarded_at", async () => {
    const admin = adminClient();
    const { data, error } = await admin
      .from("profiles")
      .select("onboarded_at, onboarding_step")
      .not("onboarded_at", "is", null)
      .limit(50);
    expect(error).toBeNull();
    expect(data!.length).toBeGreaterThan(0);
    for (const p of data!) expect(p.onboarding_step).toBeGreaterThanOrEqual(0);
  });
});
