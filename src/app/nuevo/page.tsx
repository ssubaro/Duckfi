import { Suspense } from "react";
import { TransactionForm } from "@/components/transactions/TransactionForm";
import { getProfile, listAccounts, listCategories } from "@/lib/data/catalog";
import { toFormAccounts } from "@/lib/data/form-account";
import { requireOnboarded } from "@/lib/data/onboarding";
import { toDateTimeLocalInput } from "@/lib/domain/period";
import { createTransaction } from "../(app)/movimientos/actions";

// Pantalla completa (sin nav): vive fuera del grupo (app). proxy.ts exige sesión.
export const metadata = { title: "Nuevo movimiento · Duckfi" };

async function NewTransaction() {
  await requireOnboarded();
  const [categories, accounts, profile] = await Promise.all([
    listCategories(),
    listAccounts(),
    getProfile(),
  ]);
  return (
    <TransactionForm
      categories={categories}
      accounts={toFormAccounts(accounts)}
      defaultAccountId={profile.default_account_id}
      defaultOccurredAt={toDateTimeLocalInput(new Date().toISOString())}
      action={createTransaction}
    />
  );
}

export default function NuevoPage() {
  return (
    <Suspense fallback={<p className="p-4 text-sm text-(--muted)">Cargando…</p>}>
      <NewTransaction />
    </Suspense>
  );
}
