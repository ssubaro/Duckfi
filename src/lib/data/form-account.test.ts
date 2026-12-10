import { describe, expect, it } from "vitest";
import type { Account } from "./catalog";
import { toFormAccounts } from "./form-account";

describe("toFormAccounts", () => {
  it("deja solo los campos que usa el formulario (sin montos)", () => {
    const acc = {
      id: "a1",
      name: "Vales",
      type: "voucher",
      archived: false,
      allowedCategoryIds: ["c1"],
      initial_balance_cents: 500,
      monthly_amount_cents: 150_000,
      renewal_day: 17,
      user_id: "u",
    } as unknown as Account;
    const [out] = toFormAccounts([acc]);
    expect(out).toEqual({
      id: "a1",
      name: "Vales",
      type: "voucher",
      archived: false,
      allowedCategoryIds: ["c1"],
    });
    expect(JSON.stringify(out)).not.toMatch(/cents|renewal/);
  });
});
