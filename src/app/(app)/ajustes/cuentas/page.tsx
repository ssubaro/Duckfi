import { Suspense } from "react";
import { getProfile, listAccounts, listCategories } from "@/lib/data/catalog";
import { isPrivate } from "@/lib/data/prefs";
import { formatMXN } from "@/lib/domain/money";
import { AccountsEditor, type AccountRow } from "../AccountsEditor";
import { SettingsHeader } from "../SettingsHeader";

async function Accounts() {
  const [accounts, categories, profile, hidden] = await Promise.all([
    listAccounts({ includeArchived: true }),
    listCategories({ includeArchived: true }),
    getProfile(),
    isPrivate(),
  ]);
  // Modo privado: el saldo inicial y el monto mensual no viajan al cliente, solo su etiqueta "$■■■■".
  const rows: AccountRow[] = accounts.map((a) => ({
    ...a,
    initial_balance_cents: hidden ? null : a.initial_balance_cents,
    monthly_amount_cents: hidden ? null : a.monthly_amount_cents,
    balanceLabel: formatMXN(a.initial_balance_cents, { hidden }),
    monthlyLabel: formatMXN(a.monthly_amount_cents ?? 0, { hidden }),
  }));
  return (
    <AccountsEditor
      accounts={rows}
      categories={categories}
      defaultAccountId={profile.default_account_id}
    />
  );
}

export default function CuentasPage() {
  return (
    <>
      <SettingsHeader title="Cuentas" backHref="/ajustes" backLabel="Volver a Ajustes" />
      <Suspense fallback={<p className="text-sm text-(--muted)">Cargando cuentas…</p>}>
        <Accounts />
      </Suspense>
    </>
  );
}
