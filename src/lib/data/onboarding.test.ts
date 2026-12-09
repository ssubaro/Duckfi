import { beforeEach, describe, expect, it, vi } from "vitest";

const getProfile = vi.fn();
vi.mock("@/lib/data/catalog", () => ({ getProfile: () => getProfile() }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`REDIRECT:${url}`);
  },
}));

import { redirectIfOnboarded, requireOnboarded } from "./onboarding";

beforeEach(() => getProfile.mockReset());

describe("requireOnboarded", () => {
  it("sin bienvenida (onboarded_at null) manda a /bienvenida", async () => {
    getProfile.mockResolvedValue({ onboarded_at: null });
    await expect(requireOnboarded()).rejects.toThrow("REDIRECT:/bienvenida");
  });

  it("con bienvenida hecha no redirige", async () => {
    getProfile.mockResolvedValue({ onboarded_at: "2026-12-09T12:00:00Z" });
    await expect(requireOnboarded()).resolves.toBeUndefined();
  });
});

describe("redirectIfOnboarded", () => {
  it("con bienvenida hecha manda a Inicio", async () => {
    getProfile.mockResolvedValue({ onboarded_at: "2026-12-09T12:00:00Z" });
    await expect(redirectIfOnboarded()).rejects.toThrow("REDIRECT:/");
  });

  it("sin bienvenida no redirige", async () => {
    getProfile.mockResolvedValue({ onboarded_at: null });
    await expect(redirectIfOnboarded()).resolves.toBeUndefined();
  });
});
