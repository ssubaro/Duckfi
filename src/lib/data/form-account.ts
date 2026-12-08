import type { Account } from "./catalog";

/** Lo único de una cuenta que necesita el formulario de movimientos (sin montos: privacidad). */
export type FormAccount = Pick<Account, "id" | "name" | "type" | "archived" | "allowedCategoryIds">;

export function toFormAccounts(accounts: Account[]): FormAccount[] {
  return accounts.map((a) => ({
    id: a.id,
    name: a.name,
    type: a.type,
    archived: a.archived,
    allowedCategoryIds: a.allowedCategoryIds,
  }));
}
