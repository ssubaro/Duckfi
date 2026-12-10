import type { ReactElement } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  redirectIfOnboarded: vi.fn(async () => {}),
  getProfile: vi.fn(),
  listCategories: vi.fn(),
  listAccounts: vi.fn(),
  listScheduled: vi.fn(),
}));

vi.mock("@/lib/data/onboarding", () => ({ redirectIfOnboarded: m.redirectIfOnboarded }));
vi.mock("@/lib/data/catalog", () => ({
  getProfile: m.getProfile,
  listCategories: m.listCategories,
  listAccounts: m.listAccounts,
}));
vi.mock("@/lib/data/scheduled", () => ({ listScheduled: m.listScheduled }));
// Los pasos y el armazón son componentes cliente con sus propias pruebas: aquí solo se ven props.
vi.mock("./WelcomeWizard", () => ({ WelcomeWizard: () => null }));
vi.mock("./steps/CategoriesStep", () => ({ CategoriesStep: () => null }));
vi.mock("./steps/SalaryStep", () => ({ SalaryStep: () => null }));
vi.mock("./steps/VouchersStep", () => ({ VouchersStep: () => null }));
vi.mock("./steps/InstallmentsStep", () => ({ InstallmentsStep: () => null }));
vi.mock("./steps/SubscriptionsStep", () => ({ SubscriptionsStep: () => null }));
vi.mock("./steps/PrivacyStep", () => ({ PrivacyStep: () => null }));
vi.mock("./steps/BudgetStep", () => ({ BudgetStep: () => null }));

import BienvenidaPage from "./page";
import { BudgetStep } from "./steps/BudgetStep";
import { CategoriesStep } from "./steps/CategoriesStep";
import { InstallmentsStep } from "./steps/InstallmentsStep";
import { PrivacyStep } from "./steps/PrivacyStep";
import { SalaryStep } from "./steps/SalaryStep";
import { SubscriptionsStep } from "./steps/SubscriptionsStep";
import { VouchersStep } from "./steps/VouchersStep";

const cat = (id: string, name: string, kind: "income" | "expense") => ({
  id,
  name,
  kind,
  archived: false,
});
const CATEGORIES = [
  cat("c-sueldo", "Sueldo", "income"),
  cat("c-comida", "Comida", "expense"),
  cat("c-super", "Súper", "expense"),
  cat("c-susc", "Suscripciones", "expense"),
  cat("c-otros", "Otros", "expense"),
];
const ACCOUNTS = [
  { id: "a-cash", name: "Efectivo", type: "cash" },
  { id: "a-card", name: "Tarjeta", type: "credit" },
  { id: "a-vales", name: "Vales", type: "voucher" },
];
const payment = (over: Record<string, unknown>) => ({
  id: "p",
  name: "x",
  kind: "expense",
  type: "recurring",
  amountCents: 100_000,
  days: [1, 15],
  mode: "auto",
  status: "active",
  generatedThrough: "2026-12-01",
  isVoucherAccount: false,
  installment: null,
  ...over,
});

async function render(onboardingStep = 0): Promise<ReactElement[]> {
  m.getProfile.mockResolvedValue({ onboarding_step: onboardingStep });
  const outer = BienvenidaPage() as ReactElement<{ children: ReactElement }>;
  const inner = outer.props.children;
  const wizard = (await (inner.type as (p: unknown) => Promise<ReactElement>)(
    inner.props,
  )) as ReactElement<{ initialStep: number; views: ReactElement[]; skipLabels?: unknown }>;
  return [wizard, ...wizard.props.views];
}

beforeEach(() => {
  vi.clearAllMocks();
  m.listCategories.mockResolvedValue(CATEGORIES);
  m.listAccounts.mockResolvedValue(ACCOUNTS);
  m.listScheduled.mockResolvedValue({
    payments: [
      payment({ id: "1", kind: "income", amountCents: 870_000, days: [1, 15] }), // 17,400/mes
      payment({ id: "2", amountCents: 100_000, days: [5] }), // 1,000/mes
      payment({ id: "3", amountCents: 500_000, days: [1], isVoucherAccount: true }), // vales: no cuenta
    ],
    occurrences: [],
    rows: [],
  });
});

describe("/bienvenida", () => {
  it("llama redirectIfOnboarded y arma 7 vistas en el orden de WELCOME_STEPS", async () => {
    const [, ...views] = await render();
    expect(m.redirectIfOnboarded).toHaveBeenCalledOnce();
    expect(views.map((v) => v.type)).toEqual([
      CategoriesStep,
      SalaryStep,
      VouchersStep,
      InstallmentsStep,
      SubscriptionsStep,
      PrivacyStep,
      BudgetStep,
    ]);
  });

  it.each([
    [3, 3],
    [-2, 0],
    [99, 6],
  ])("initialStep %i queda acotado a %i", async (stored, expected) => {
    const [wizard] = await render(stored);
    expect((wizard as ReactElement<{ initialStep: number }>).props.initialStep).toBe(expected);
  });

  it("no pasa skipLabels (el presupuesto trae su propio TERMINAR)", async () => {
    const [wizard] = await render();
    expect((wizard as ReactElement<{ skipLabels?: unknown }>).props.skipLabels).toBeUndefined();
  });

  it("el sueldo usa la categoría Sueldo y no ofrece cuentas Vales", async () => {
    const [, , salary] = await render();
    expect((salary as ReactElement<Record<string, unknown>>).props).toEqual({
      accounts: [
        { id: "a-cash", name: "Efectivo" },
        { id: "a-card", name: "Tarjeta" },
      ],
      incomeCategoryId: "c-sueldo",
      alreadySaved: false,
    });
  });

  it("recarga a mitad: sueldo y vales ya guardados no se vuelven a pedir", async () => {
    m.listScheduled.mockResolvedValue({
      payments: [payment({ id: "s", kind: "income", type: "salary", days: [15, 31] })],
      occurrences: [],
      rows: [],
    });
    const [, , salary, vouchers] = await render();
    expect((salary as ReactElement<Record<string, unknown>>).props.alreadySaved).toBe(true);
    const hasVoucher = ACCOUNTS.some((a) => a.type === "voucher");
    expect((vouchers as ReactElement<Record<string, unknown>>).props.alreadySaved).toBe(hasVoucher);
  });

  it("vales recibe rubros de gasto y los rubros de comida por defecto", async () => {
    const [, , , vouchers] = await render();
    const props = (vouchers as ReactElement<Record<string, unknown>>).props;
    expect(props.defaultCategoryIds).toEqual(["c-comida", "c-super"]);
    expect(props.expenseCategories).toHaveLength(4);
  });

  it("MSI recibe cuentas con tipo y Otros por defecto", async () => {
    const [, , , , msi] = await render();
    const props = (msi as ReactElement<Record<string, unknown>>).props;
    expect(props.defaultCategoryId).toBe("c-otros");
    expect(props.accounts).toEqual(ACCOUNTS);
  });

  it("suscripciones usa Suscripciones por defecto y no ofrece cuentas Vales", async () => {
    const [, , , , , subs] = await render();
    const props = (subs as ReactElement<Record<string, unknown>>).props;
    expect(props.defaultCategoryId).toBe("c-susc");
    expect(props.accounts).toEqual([
      { id: "a-cash", name: "Efectivo" },
      { id: "a-card", name: "Tarjeta" },
    ]);
  });

  it("suscripciones cae en Otros si no hay Suscripciones", async () => {
    m.listCategories.mockResolvedValue(CATEGORIES.filter((c) => c.id !== "c-susc"));
    const [, , , , , subs] = await render();
    expect((subs as ReactElement<Record<string, unknown>>).props.defaultCategoryId).toBe("c-otros");
  });

  it("presupuesto: sugerido desde ingresos fijos y pagos fijos por quincena (sin vales)", async () => {
    const [, , , , , , , budget] = await render();
    // 17,400 × 0.9 / 2 = 7,830 → 7,800 · gastos fijos 1,000/mes → 500 por quincena
    expect((budget as ReactElement<Record<string, unknown>>).props).toEqual({
      suggestedCents: 780_000,
      fixedPerPeriodCents: 50_000,
    });
  });

  it("sin ingresos fijos no sugiere presupuesto", async () => {
    m.listScheduled.mockResolvedValue({ payments: [], occurrences: [], rows: [] });
    const [, , , , , , , budget] = await render();
    expect((budget as ReactElement<Record<string, unknown>>).props.suggestedCents).toBeNull();
  });
});
