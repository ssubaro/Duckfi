export type TemplateId = "basic" | "home" | "young" | "custom";

export interface CategoryTemplate {
  id: TemplateId;
  title: string;
  audience: string;
  recommended: boolean;
  expenses: readonly string[];
  incomes: readonly string[];
}

/** Más que los 6 colores: pasado el sexto rubro, los colores se repiten (igual que en Ajustes). */
export const MAX_EXPENSE_CATEGORIES = 12;
export const MAX_INCOME_CATEGORIES = 6;
export const MAX_NAME_LENGTH = 40;
export const PROTECTED_EXPENSE = "Otros";
export const DEFAULT_TEMPLATE_ID: TemplateId = "basic";

export const CATEGORY_TEMPLATES: readonly CategoryTemplate[] = [
  {
    id: "basic",
    title: "Básica",
    audience: "La mayoría",
    recommended: true,
    expenses: ["Comida", "Transporte", "Casa", "Salud", "Salidas", "Otros"],
    incomes: ["Sueldo", "Extras"],
  },
  {
    id: "home",
    title: "Hogar y familia",
    audience: "Quien mantiene una casa",
    recommended: false,
    expenses: ["Súper", "Comida fuera", "Casa", "Hijos y escuela", "Transporte", "Otros"],
    incomes: ["Sueldo", "Extras"],
  },
  {
    id: "young",
    title: "Joven independiente",
    audience: "Quien no paga renta",
    recommended: false,
    expenses: ["Comida", "Transporte", "Salidas", "Suscripciones", "Ropa y cuidado", "Otros"],
    incomes: ["Sueldo", "Extras"],
  },
  {
    id: "custom",
    title: "Crear mis categorías",
    audience: "Quien ya sabe cómo organizarse",
    recommended: false,
    expenses: ["Comida", "Otros"],
    incomes: ["Sueldo"],
  },
];

export type NormalizeResult =
  { ok: true; expenses: string[]; incomes: string[] } | { ok: false; error: string };

export function normalizeTemplateNames(input: {
  expenses: readonly string[];
  incomes: readonly string[];
}): NormalizeResult {
  const expenses = input.expenses.map((n) => n.trim());
  const incomes = input.incomes.map((n) => n.trim());

  for (const n of [...expenses, ...incomes]) {
    if (n.length === 0) return { ok: false, error: "Escribe un nombre para cada rubro" };
    if (n.length > MAX_NAME_LENGTH) return { ok: false, error: "Máximo 40 caracteres" };
  }
  for (const list of [expenses, incomes]) {
    if (new Set(list.map((n) => n.toLowerCase())).size !== list.length) {
      return { ok: false, error: "Hay rubros repetidos" };
    }
  }
  if (expenses.length > MAX_EXPENSE_CATEGORIES)
    return { ok: false, error: `Máximo ${MAX_EXPENSE_CATEGORIES} rubros de gasto` };
  if (!expenses.some((n) => n.toLowerCase() === PROTECTED_EXPENSE.toLowerCase())) {
    return { ok: false, error: "Deja el rubro Otros" };
  }
  if (incomes.length === 0) return { ok: false, error: "Deja al menos un rubro de ingreso" };
  if (incomes.length > MAX_INCOME_CATEGORIES)
    return { ok: false, error: `Máximo ${MAX_INCOME_CATEGORIES} rubros de ingreso` };

  return { ok: true, expenses, incomes };
}

interface CategoryLike {
  id: string;
  name: string;
  kind: string;
  archived: boolean;
}

export function pickCategoryId(
  categories: readonly CategoryLike[],
  kind: "income" | "expense",
  preferredNames: readonly string[],
): string | null {
  const live = categories.filter((c) => c.kind === kind && !c.archived);
  for (const name of preferredNames) {
    const found = live.find((c) => c.name.toLowerCase() === name.toLowerCase());
    if (found) return found.id;
  }
  return live[0]?.id ?? null;
}

const VOUCHER_CATEGORY_NAMES = ["comida", "súper", "comida fuera"];

export function defaultVoucherCategoryIds(categories: readonly CategoryLike[]): string[] {
  return categories
    .filter(
      (c) =>
        c.kind === "expense" &&
        !c.archived &&
        VOUCHER_CATEGORY_NAMES.includes(c.name.toLowerCase()),
    )
    .map((c) => c.id);
}

export const SUBSCRIPTION_SUGGESTIONS: readonly string[] = [
  "Netflix",
  "Spotify",
  "Disney+",
  "Amazon Prime",
  "Gimnasio",
  "Teléfono",
];

export type WelcomeStepId =
  "categorias" | "sueldo" | "vales" | "msi" | "suscripciones" | "privacidad" | "presupuesto";

export const WELCOME_STEPS: readonly { id: WelcomeStepId; title: string }[] = [
  { id: "categorias", title: "Tus categorías" },
  { id: "sueldo", title: "Tu sueldo" },
  { id: "vales", title: "Vales de despensa" },
  { id: "msi", title: "Meses sin intereses" },
  { id: "suscripciones", title: "Suscripciones" },
  { id: "privacidad", title: "Privacidad" },
  { id: "presupuesto", title: "Tu presupuesto" },
];

export const WELCOME_STEP_COUNT = 7;
