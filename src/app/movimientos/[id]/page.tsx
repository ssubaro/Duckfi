import { notFound } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";
import { TransactionForm } from "@/components/transactions/TransactionForm";
import { getProfile, listAccounts, listCategories } from "@/lib/data/catalog";
import { toFormAccounts } from "@/lib/data/form-account";
import { requireOnboarded } from "@/lib/data/onboarding";
import { getTransaction } from "@/lib/data/transactions";
import {
  isPeriodClosed,
  localDateOf,
  periodContaining,
  toDateTimeLocalInput,
  todayLocal,
} from "@/lib/domain/period";
import { deleteTransaction, updateTransaction } from "../../(app)/movimientos/actions";

// Edición a pantalla completa, igual que /nuevo (mismo formulario de captura, sin nav).
export const metadata = { title: "Editar movimiento · Duckfi" };

async function EditTransaction({ params }: { params: PageProps<"/movimientos/[id]">["params"] }) {
  await requireOnboarded();
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const [tx, categories, allAccounts, profile] = await Promise.all([
    getTransaction(id),
    listCategories({ includeArchived: true }),
    listAccounts({ includeArchived: true }),
    getProfile(),
  ]);
  if (!tx) notFound();

  const type = profile.default_period === "mes" ? "mes" : "quincena";
  const closed = isPeriodClosed(periodContaining(localDateOf(tx.occurred_at), type), todayLocal());
  // Cuentas activas, más la del movimiento aunque se haya archivado.
  const accounts = allAccounts.filter((a) => !a.archived || a.id === tx.account_id);
  const cents = Number(tx.amount_cents);
  const rest = cents % 100;
  const amount = `${Math.floor(cents / 100)}${rest === 0 ? "" : `.${String(rest).padStart(2, "0")}`}`;

  return (
    <TransactionForm
      categories={categories}
      accounts={toFormAccounts(accounts)}
      defaultAccountId={profile.default_account_id}
      closedPeriodWarning={closed}
      closeHref="/movimientos"
      initial={{
        id: tx.id,
        kind: tx.kind === "income" ? "income" : "expense",
        amount,
        occurredAt: toDateTimeLocalInput(tx.occurred_at),
        accountId: tx.account_id,
        categoryId: tx.category_id,
        note: tx.note ?? "",
      }}
      action={updateTransaction.bind(null, tx.id)}
      onDelete={deleteTransaction.bind(null, tx.id)}
    />
  );
}

export default function EditarMovimientoPage(props: PageProps<"/movimientos/[id]">) {
  return (
    <Suspense fallback={<p className="p-4 text-sm text-(--muted)">Cargando…</p>}>
      <EditTransaction params={props.params} />
    </Suspense>
  );
}
