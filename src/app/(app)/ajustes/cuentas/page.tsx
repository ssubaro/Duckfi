import { Suspense } from "react";
import { getProfile, listAccounts } from "@/lib/data/catalog";
import { isPrivate } from "@/lib/data/prefs";
import { formatMXN } from "@/lib/domain/money";
import { AccountsEditor, type AccountRow } from "../AccountsEditor";
import { SettingsHeader } from "../SettingsHeader";

async function Accounts() {
  const [accounts, profile, hidden] = await Promise.all([
    listAccounts({ includeArchived: true }),
    getProfile(),
    isPrivate(),
  ]);
  // Modo privado: el saldo inicial no viaja al cliente, solo su etiqueta "$■■■■".
  const rows: AccountRow[] = accounts.map((a) => ({
    ...a,
    initial_balance_cents: hidden ? null : a.initial_balance_cents,
    balanceLabel: formatMXN(a.initial_balance_cents, { hidden }),
  }));
  return <AccountsEditor accounts={rows} defaultAccountId={profile.default_account_id} />;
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
