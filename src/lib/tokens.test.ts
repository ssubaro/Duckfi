import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { generateCaptureToken } from "./tokens";

describe("generateCaptureToken", () => {
  it("returns a dfk_ token and its sha256 hex hash", () => {
    const { token, hash } = generateCaptureToken();
    expect(token).toMatch(/^dfk_[A-Za-z0-9_-]{43}$/);
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
    expect(createHash("sha256").update(token).digest("hex")).toBe(hash);
  });

  it("returns a different token every call", () => {
    expect(generateCaptureToken().token).not.toBe(generateCaptureToken().token);
  });
});
