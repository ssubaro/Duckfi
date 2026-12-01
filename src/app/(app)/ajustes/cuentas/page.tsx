import { Suspense } from "react";
import { getProfile, listAccounts } from "@/lib/data/catalog";
import { AccountsEditor } from "../AccountsEditor";
import { SettingsHeader } from "../SettingsHeader";

async function Accounts() {
  const [accounts, profile] = await Promise.all([
    listAccounts({ includeArchived: true }),
    getProfile(),
  ]);
  return <AccountsEditor accounts={accounts} defaultAccountId={profile.default_account_id} />;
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
