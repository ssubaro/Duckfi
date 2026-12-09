import { Suspense } from "react";
import { listAccounts, listCategories } from "@/lib/data/catalog";
import { isPrivate } from "@/lib/data/prefs";
import { listScheduled } from "@/lib/data/scheduled";
import { groupPayments, paymentSubtitle } from "@/lib/data/scheduled-view";
import { formatMXN } from "@/lib/domain/money";
import { SettingsHeader } from "../SettingsHeader";
import { PaymentsEditor, type PaymentItem } from "./PaymentsEditor";

async function Payments() {
  const [scheduled, accounts, categories, hidden] = await Promise.all([
    listScheduled(),
    listAccounts({ includeArchived: true }),
    listCategories({ includeArchived: true }),
    isPrivate(),
  ]);
  const groups = groupPayments(scheduled.rows);
  // Modo privado: ningún monto viaja al cliente, solo su etiqueta "$■■■■".
  const items: PaymentItem[] = [
    ...groups.income,
    ...groups.subscriptions,
    ...groups.installments,
  ].map((r) => ({
    id: r.id,
    name: r.name,
    kind: r.kind,
    type: r.type,
    mode: r.mode,
    status: r.status,
    days: [...r.days],
    accountId: r.accountId,
    categoryId: r.categoryId,
    paidCount: r.paidCount,
    // La fila ya muestra la insignia "En pausa": se quita el sufijo del subtítulo.
    subtitle: paymentSubtitle(r, hidden).replace(" · en pausa", ""),
    amountLabel: formatMXN(r.amountCents, { hidden }),
    amountCents: hidden ? null : r.amountCents,
    installment: r.installment
      ? {
          total: r.installment.total,
          paidBefore: r.installment.paidBefore,
          totalCents: hidden ? null : r.installment.totalCents,
        }
      : null,
  }));
  return (
    <PaymentsEditor
      items={items}
      accounts={accounts.map((a) => ({
        id: a.id,
        name: a.name,
        type: a.type,
        archived: a.archived,
        allowedCategoryIds: a.allowedCategoryIds,
      }))}
      categories={categories}
    />
  );
}

export default function PagosPage() {
  return (
    <>
      <SettingsHeader title="Pagos programados" backHref="/ajustes" backLabel="Volver a Ajustes" />
      <Suspense fallback={<p className="text-sm text-(--muted)">Cargando pagos…</p>}>
        <Payments />
      </Suspense>
    </>
  );
}
