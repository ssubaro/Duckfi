import { describe, expect, it } from "vitest";
import { routeAccess } from "./routes";

describe("routeAccess", () => {
  it.each([
    ["/login", false, "allow"],
    ["/registro", false, "allow"],
    ["/privacidad", false, "allow"],
    ["/", false, "/login"],
    ["/nuevo", false, "/login"],
    ["/login", true, "/"],
    ["/registro", true, "/"],
    ["/privacidad", true, "allow"],
    ["/", true, "allow"],
  ] as const)("routeAccess(%s, %s) → %s", (path, logged, expected) => {
    expect(routeAccess(path, logged)).toBe(expected);
  });
});
