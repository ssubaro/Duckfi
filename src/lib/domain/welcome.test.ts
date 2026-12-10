import { describe, expect, it } from "vitest";
import { CATEGORY_COLORS } from "./categories";
import {
  CATEGORY_TEMPLATES,
  DEFAULT_TEMPLATE_ID,
  MAX_EXPENSE_CATEGORIES,
  PROTECTED_EXPENSE,
  SUBSCRIPTION_SUGGESTIONS,
  WELCOME_STEPS,
  WELCOME_STEP_COUNT,
  defaultVoucherCategoryIds,
  normalizeTemplateNames,
  pickCategoryId,
} from "./welcome";

const cat = (
  id: string,
  name: string,
  kind: "income" | "expense" = "expense",
  archived = false,
) => ({
  id,
  name,
  kind,
  archived,
});

const ok = (expenses: string[], incomes: string[]) => normalizeTemplateNames({ expenses, incomes });

describe("CATEGORY_TEMPLATES", () => {
  it("tiene 4 plantillas en orden y solo la básica es recomendada", () => {
    expect(CATEGORY_TEMPLATES.map((t) => t.id)).toEqual(["basic", "home", "young", "custom"]);
    expect(CATEGORY_TEMPLATES.filter((t) => t.recommended).map((t) => t.id)).toEqual(["basic"]);
    expect(DEFAULT_TEMPLATE_ID).toBe("basic");
    expect(MAX_EXPENSE_CATEGORIES).toBe(12);
    expect(PROTECTED_EXPENSE).toBe("Otros");
  });

  it.each(CATEGORY_TEMPLATES.map((t) => [t.id, t] as const))(
    "plantilla %s cumple las reglas",
    (_id, t) => {
      expect(t.expenses.length).toBeLessThanOrEqual(CATEGORY_COLORS);
      expect(t.incomes.length).toBeLessThanOrEqual(6);
      expect(t.expenses).toContain("Otros");
      for (const list of [t.expenses, t.incomes]) {
        expect(new Set(list.map((n) => n.toLowerCase())).size).toBe(list.length);
        for (const n of list) {
          expect(n.length).toBeGreaterThanOrEqual(1);
          expect(n.length).toBeLessThanOrEqual(40);
        }
      }
      expect(normalizeTemplateNames({ expenses: t.expenses, incomes: t.incomes }).ok).toBe(true);
    },
  );

  it("contenido exacto de las plantillas", () => {
    const byId = Object.fromEntries(CATEGORY_TEMPLATES.map((t) => [t.id, t]));
    expect(byId.basic?.expenses).toEqual([
      "Comida",
      "Transporte",
      "Casa",
      "Salud",
      "Salidas",
      "Otros",
    ]);
    expect(byId.basic?.incomes).toEqual(["Sueldo", "Extras"]);
    expect(byId.home?.expenses).toEqual([
      "Súper",
      "Comida fuera",
      "Casa",
      "Hijos y escuela",
      "Transporte",
      "Otros",
    ]);
    expect(byId.home?.incomes).toEqual(["Sueldo", "Extras"]);
    expect(byId.young?.expenses).toEqual([
      "Comida",
      "Transporte",
      "Salidas",
      "Suscripciones",
      "Ropa y cuidado",
      "Otros",
    ]);
    expect(byId.young?.incomes).toEqual(["Sueldo", "Extras"]);
    expect(byId.custom?.expenses).toEqual(["Comida", "Otros"]);
    expect(byId.custom?.incomes).toEqual(["Sueldo"]);
  });
});

describe("normalizeTemplateNames", () => {
  it("recorta espacios", () => {
    expect(ok([" Comida ", "Otros"], [" Sueldo"])).toEqual({
      ok: true,
      expenses: ["Comida", "Otros"],
      incomes: ["Sueldo"],
    });
  });

  it("rechaza vacíos tras recortar", () => {
    expect(ok(["  ", "Otros"], ["Sueldo"])).toEqual({
      ok: false,
      error: "Escribe un nombre para cada rubro",
    });
    expect(ok(["Otros"], [""])).toEqual({ ok: false, error: "Escribe un nombre para cada rubro" });
  });

  it("rechaza repetidos sin importar mayúsculas", () => {
    expect(ok(["comida", "Comida", "Otros"], ["Sueldo"])).toEqual({
      ok: false,
      error: "Hay rubros repetidos",
    });
    expect(ok(["Otros"], ["Sueldo", "sueldo"])).toEqual({
      ok: false,
      error: "Hay rubros repetidos",
    });
  });

  it("rechaza más de 40 caracteres", () => {
    expect(ok(["a".repeat(41), "Otros"], ["Sueldo"])).toEqual({
      ok: false,
      error: "Máximo 40 caracteres",
    });
    expect(ok(["a".repeat(40), "Otros"], ["Sueldo"]).ok).toBe(true);
  });

  it("rechaza más de 12 gastos y más de 6 ingresos", () => {
    const eleven = Array.from({ length: 11 }, (_, i) => `Rubro ${i + 1}`);
    expect(ok([...eleven, "Otros"], ["Sueldo"]).ok).toBe(true);
    expect(ok([...eleven, "Uno más", "Otros"], ["Sueldo"])).toEqual({
      ok: false,
      error: "Máximo 12 rubros de gasto",
    });
    expect(ok(["Otros"], ["A", "B", "C", "D", "E", "F", "G"])).toEqual({
      ok: false,
      error: "Máximo 6 rubros de ingreso",
    });
  });

  it("exige Otros en gastos", () => {
    expect(ok(["Comida"], ["Sueldo"])).toEqual({ ok: false, error: "Deja el rubro Otros" });
    expect(ok([], ["Sueldo"])).toEqual({ ok: false, error: "Deja el rubro Otros" });
  });

  it("exige al menos un ingreso", () => {
    expect(ok(["Otros"], [])).toEqual({ ok: false, error: "Deja al menos un rubro de ingreso" });
  });
});

describe("pickCategoryId", () => {
  const cats = [
    cat("1", "Casa"),
    cat("2", "Comida"),
    cat("3", "Súper", "expense", true),
    cat("4", "Sueldo", "income"),
  ];

  it("prefiere el primer nombre de la lista aunque venga después en el catálogo", () => {
    expect(pickCategoryId(cats, "expense", ["Comida", "Casa"])).toBe("2");
    expect(pickCategoryId(cats, "expense", ["comida"])).toBe("2");
  });

  it("ignora archivadas y cae a la primera no archivada del tipo", () => {
    expect(pickCategoryId(cats, "expense", ["Súper"])).toBe("1");
  });

  it("sin rubros del tipo devuelve null", () => {
    expect(pickCategoryId([cat("1", "Casa")], "income", ["Sueldo"])).toBeNull();
    expect(pickCategoryId([cat("1", "Casa", "expense", true)], "expense", [])).toBeNull();
  });

  it("respeta el tipo", () => {
    expect(pickCategoryId(cats, "income", ["Comida"])).toBe("4");
  });
});

describe("defaultVoucherCategoryIds", () => {
  const ids = (names: string[]) =>
    defaultVoucherCategoryIds(names.map((n, i) => cat(String(i), n)));

  it("Básica → solo Comida", () => {
    expect(ids(["Comida", "Transporte", "Casa", "Salud", "Salidas", "Otros"])).toEqual(["0"]);
  });
  it("Hogar → Súper y Comida fuera", () => {
    expect(
      ids(["Súper", "Comida fuera", "Casa", "Hijos y escuela", "Transporte", "Otros"]),
    ).toEqual(["0", "1"]);
  });
  it("Joven → Comida", () => {
    expect(
      ids(["Comida", "Transporte", "Salidas", "Suscripciones", "Ropa y cuidado", "Otros"]),
    ).toEqual(["0"]);
  });
  it("sin ninguno → []", () => {
    expect(ids(["Casa", "Otros"])).toEqual([]);
  });
  it("ignora archivadas e ingresos", () => {
    expect(
      defaultVoucherCategoryIds([
        cat("a", "Comida", "expense", true),
        cat("b", "Comida", "income"),
      ]),
    ).toEqual([]);
  });
});

describe("pasos y sugerencias", () => {
  it("7 pasos en orden", () => {
    expect(WELCOME_STEPS.map((s) => s.id)).toEqual([
      "categorias",
      "sueldo",
      "vales",
      "msi",
      "suscripciones",
      "privacidad",
      "presupuesto",
    ]);
    expect(WELCOME_STEP_COUNT).toBe(7);
    for (const s of WELCOME_STEPS) expect(s.title.length).toBeGreaterThan(0);
  });

  it("sugerencias de suscripción exactas", () => {
    expect(SUBSCRIPTION_SUGGESTIONS).toEqual([
      "Netflix",
      "Spotify",
      "Disney+",
      "Amazon Prime",
      "Gimnasio",
      "Teléfono",
    ]);
  });
});
