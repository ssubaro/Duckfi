import { Suspense } from "react";
import { getProfile, listAccounts, listCategories } from "@/lib/data/catalog";
import { redirectIfOnboarded } from "@/lib/data/onboarding";
import { listScheduled } from "@/lib/data/scheduled";
import {
  defaultVoucherCategoryIds,
  pickCategoryId,
  WELCOME_STEP_COUNT,
} from "@/lib/domain/welcome";
import {
  fixedMonthlyCents,
  fixedPerPeriodCents,
  suggestBudgetCents,
} from "@/lib/domain/welcome-budget";
import { WelcomeWizard } from "./WelcomeWizard";
import { BudgetStep } from "./steps/BudgetStep";
import { CategoriesStep } from "./steps/CategoriesStep";
import { InstallmentsStep } from "./steps/InstallmentsStep";
import { PrivacyStep } from "./steps/PrivacyStep";
import { SalaryStep } from "./steps/SalaryStep";
import { SubscriptionsStep } from "./steps/SubscriptionsStep";
import { VouchersStep } from "./steps/VouchersStep";

// Pantalla completa (sin nav): vive fuera del grupo (app). proxy.ts exige sesión.
export const metadata = { title: "Bienvenida · Duckfi" };

async function Welcome() {
  await redirectIfOnboarded();
  const [profile, categories, accounts, scheduled] = await Promise.all([
    getProfile(),
    listCategories(),
    listAccounts(),
    listScheduled(),
  ]);

  const expenseCategories = categories
    .filter((c) => c.kind === "expense")
    .map((c) => ({ id: c.id, name: c.name }));
  // Sueldo, MSI (cuenta propia) y suscripciones no se cargan a una cuenta Vales.
  const spendable = accounts.filter((a) => a.type !== "voucher");
  const simpleAccounts = spendable.map((a) => ({ id: a.id, name: a.name }));
  const typedAccounts = accounts.map((a) => ({ id: a.id, name: a.name, type: a.type }));

  const { payments } = scheduled;
  const views = [
    <CategoriesStep key="categorias" />,
    <SalaryStep
      key="sueldo"
      accounts={simpleAccounts}
      incomeCategoryId={pickCategoryId(categories, "income", ["Sueldo"])}
      alreadySaved={payments.some((p) => p.type === "salary" && p.status !== "cancelled")}
    />,
    <VouchersStep
      key="vales"
      expenseCategories={expenseCategories}
      defaultCategoryIds={defaultVoucherCategoryIds(categories)}
      alreadySaved={accounts.some((a) => a.type === "voucher")}
    />,
    <InstallmentsStep
      key="msi"
      accounts={typedAccounts}
      expenseCategories={expenseCategories}
      defaultCategoryId={pickCategoryId(categories, "expense", ["Otros"])}
    />,
    <SubscriptionsStep
      key="suscripciones"
      accounts={simpleAccounts}
      expenseCategories={expenseCategories}
      defaultCategoryId={pickCategoryId(categories, "expense", ["Suscripciones", "Otros"])}
    />,
    <PrivacyStep key="privacidad" />,
    <BudgetStep
      key="presupuesto"
      suggestedCents={suggestBudgetCents(fixedMonthlyCents(payments, "income"))}
      fixedPerPeriodCents={fixedPerPeriodCents(fixedMonthlyCents(payments, "expense"))}
    />,
  ];

  const initialStep = Math.min(Math.max(profile.onboarding_step, 0), WELCOME_STEP_COUNT - 1);
  return <WelcomeWizard initialStep={initialStep} views={views} />;
}

export default function BienvenidaPage() {
  return (
    <Suspense fallback={<p className="p-4 text-sm text-(--muted)">Cargando…</p>}>
      <Welcome />
    </Suspense>
  );
}
