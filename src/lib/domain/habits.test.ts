import { describe, expect, it } from "vitest";
import {
  addDays,
  bestStreak,
  consistencyDelta,
  formatDelta,
  currentStreak,
  heatmap,
  heatmapRange,
  habitMoney,
  habitMoneyText,
  isLoggableDate,
  joinSpanish,
  streakLabel,
  streakParts,
  type DoneLog,
  type HabitInfo,
  type HabitMoneyResult,
} from "./habits";

const TODAY = "2026-12-01";

describe("fechas", () => {
  it("addDays cruza año y bisiesto", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2028-03-01", -1)).toBe("2028-02-29");
  });

  it("isLoggableDate solo hoy y ayer", () => {
    expect(isLoggableDate("2026-12-01", TODAY)).toBe(true);
    expect(isLoggableDate("2026-11-30", TODAY)).toBe(true);
    expect(isLoggableDate("2026-12-02", TODAY)).toBe(false);
    expect(isLoggableDate("2026-11-29", TODAY)).toBe(false);
  });
});

describe("rachas", () => {
  const three = ["2026-11-28", "2026-11-29", "2026-11-30"];

  it("cuenta días consecutivos que terminan ayer", () => {
    expect(streakParts(three, TODAY)).toEqual({ before: 3, doneToday: false });
    expect(currentStreak(three, TODAY)).toBe(3);
  });

  it("suma hoy si está hecho", () => {
    expect(currentStreak([...three, "2026-12-01"], TODAY)).toBe(4);
  });

  it("se rompe si falta ayer", () => {
    expect(currentStreak(["2026-11-29", "2026-12-01"], TODAY)).toBe(1);
    expect(currentStreak([], TODAY)).toBe(0);
    expect(currentStreak(["2026-11-29"], TODAY)).toBe(0);
  });

  it("cruza el año", () => {
    expect(currentStreak(["2026-12-30", "2026-12-31", "2027-01-01"], "2027-01-01")).toBe(3);
  });

  it("ignora futuras y duplicados", () => {
    expect(currentStreak(["2026-12-02"], TODAY)).toBe(0);
    expect(currentStreak(["2026-11-30", "2026-11-30"], TODAY)).toBe(1);
  });

  it("bestStreak", () => {
    const dates = ["2026-11-01", "2026-11-02", "2026-11-05", "2026-11-06", "2026-11-07"];
    expect(bestStreak(dates)).toBe(3);
    expect(bestStreak([...dates].reverse())).toBe(3);
    expect(bestStreak([])).toBe(0);
  });

  it("streakLabel", () => {
    expect(streakLabel(1)).toBe("1 día");
    expect(streakLabel(0)).toBe("0 días");
    expect(streakLabel(12)).toBe("12 días");
  });
});

describe("heatmap", () => {
  const mk = (id: string, createdOn = "2026-09-01"): HabitInfo => ({ id, createdOn });
  const habits = [mk("a"), mk("b"), mk("c")];
  const levelOf = (cells: { date: string; level: unknown }[], date: string) =>
    cells.find((c) => c.date === date)?.level;

  it("rango lunes a domingo de 84 días", () => {
    expect(heatmapRange(TODAY)).toEqual({ start: "2026-09-14", end: "2026-12-06" });
    expect(heatmapRange("2026-12-06").end).toBe("2026-12-06");
    expect(heatmapRange("2026-12-07")).toEqual({ start: "2026-09-21", end: "2026-12-13" });
  });

  it("niveles, futuros y orden", () => {
    const logs: DoneLog[] = [
      { habitId: "a", date: "2026-10-02" },
      { habitId: "a", date: "2026-10-03" },
      { habitId: "b", date: "2026-10-03" },
      { habitId: "a", date: "2026-10-04" },
      { habitId: "b", date: "2026-10-04" },
      { habitId: "c", date: "2026-10-04" },
      { habitId: "zzz", date: "2026-10-05" },
    ];
    const { cells } = heatmap(habits, logs, TODAY);
    expect(cells).toHaveLength(84);
    expect(cells[0]?.date).toBe("2026-09-14");
    expect(cells[83]?.date).toBe("2026-12-06");
    expect(levelOf(cells, "2026-10-01")).toBe(0);
    expect(levelOf(cells, "2026-10-02")).toBe(1);
    expect(levelOf(cells, "2026-10-03")).toBe(2);
    expect(levelOf(cells, "2026-10-04")).toBe(3);
    expect(levelOf(cells, "2026-10-05")).toBe(0);
    for (const d of ["2026-12-02", "2026-12-03", "2026-12-04", "2026-12-05", "2026-12-06"]) {
      expect(levelOf(cells, d)).toBeNull();
    }
    expect(levelOf(cells, "2026-12-01")).toBe(0);
  });

  it("null antes de que existan hábitos", () => {
    const { cells } = heatmap([mk("a", "2026-10-10")], [], TODAY);
    expect(levelOf(cells, "2026-10-09")).toBeNull();
    expect(levelOf(cells, "2026-10-10")).toBe(0);
  });

  it("pct cuenta hasta ayer desde createdOn", () => {
    const hs = [mk("a", "2026-11-24"), mk("b", "2026-11-29")];
    const logs: DoneLog[] = [
      ...["2026-11-25", "2026-11-26", "2026-11-27", "2026-11-28", "2026-11-29", "2026-11-30"].map(
        (date) => ({ habitId: "a", date }),
      ),
      { habitId: "b", date: "2026-11-30" },
    ];
    expect(heatmap(hs, logs, TODAY).pct).toBe(78);
    expect(heatmap(hs, [...logs, { habitId: "a", date: TODAY }], TODAY).pct).toBe(78);
  });

  it("sin hábitos", () => {
    const r = heatmap([], [], TODAY);
    expect(r.pct).toBeNull();
    expect(r.cells.every((c) => c.level === null)).toBe(true);
  });
});

describe("hábitos × dinero", () => {
  const base = { windowStart: "2026-09-14", today: TODAY };
  const pad2 = (n: number) => String(n).padStart(2, "0");
  const evenDays = Array.from({ length: 15 }, (_, i) => `2026-11-${pad2((i + 1) * 2)}`);
  const allNov = Array.from({ length: 30 }, (_, i) => `2026-11-${pad2(i + 1)}`);
  const oddDays = allNov.filter((d) => !evenDays.includes(d));
  const spend = (days: string[], amountCents: number) =>
    days.map((d) => ({ occurredAt: `${d}T12:00:00-06:00`, amountCents }));

  it("compara días con y sin hábito", () => {
    const r = habitMoney({
      ...base,
      createdOn: "2026-11-01",
      doneDates: evenDays,
      expenses: [...spend(evenDays, 10000), ...spend(oddDays, 15000)],
    });
    expect(r).toEqual({
      status: "ok",
      daysOfData: 30,
      withDays: 15,
      withoutDays: 15,
      withAvgCents: 10000,
      withoutAvgCents: 15000,
      diffPct: 50,
    });
  });

  it("asigna el gasto a su día local y excluye hoy", () => {
    const r = habitMoney({
      ...base,
      createdOn: "2026-11-01",
      doneDates: ["2026-11-29"],
      expenses: [
        { occurredAt: "2026-11-30T23:30:00-06:00", amountCents: 3000 },
        { occurredAt: "2026-12-01T10:00:00-06:00", amountCents: 99999 },
      ],
    });
    expect(r).toMatchObject({
      status: "ok",
      withDays: 1,
      withAvgCents: 0,
      withoutAvgCents: Math.round(3000 / 29),
    });
  });

  it("pocos días", () => {
    expect(habitMoney({ ...base, createdOn: "2026-11-20", doneDates: [], expenses: [] })).toEqual({
      status: "insufficient",
      reason: "days",
      daysOfData: 11,
    });
  });

  it("todos los días hechos: sin contraste", () => {
    expect(
      habitMoney({ ...base, createdOn: "2026-11-01", doneDates: allNov, expenses: [] }),
    ).toEqual({ status: "insufficient", reason: "contrast", daysOfData: 30 });
  });

  it("diffPct null si con hábito no se gasta", () => {
    const r = habitMoney({
      ...base,
      createdOn: "2026-11-01",
      doneDates: evenDays,
      expenses: spend(oddDays, 5000),
    });
    expect(r).toMatchObject({ status: "ok", withAvgCents: 0, diffPct: null });
  });

  it("diffPct 0 si no se gasta ni con ni sin hábito", () => {
    const r = habitMoney({ ...base, createdOn: "2026-11-01", doneDates: evenDays, expenses: [] });
    expect(r).toMatchObject({ status: "ok", withAvgCents: 0, withoutAvgCents: 0, diffPct: 0 });
  });

  it("limita a windowStart", () => {
    const r = habitMoney({ ...base, createdOn: "2026-06-14", doneDates: [], expenses: [] });
    expect(r).toMatchObject({ daysOfData: 78 });
  });
});

describe("textos", () => {
  const ok = (diffPct: number | null): HabitMoneyResult => ({
    status: "ok",
    daysOfData: 30,
    withDays: 15,
    withoutDays: 15,
    withAvgCents: 10000,
    withoutAvgCents: 15000,
    diffPct,
  });
  const name = "Cocinar en casa";

  it("habitMoneyText", () => {
    expect(habitMoneyText(ok(50), name, "Comida")).toBe(
      "Los días sin «Cocinar en casa» gastas 50% más en Comida.",
    );
    expect(habitMoneyText(ok(-20), name, "Comida")).toBe(
      "Los días sin «Cocinar en casa» gastas 20% menos en Comida.",
    );
    expect(habitMoneyText(ok(0), name, "Comida")).toBe(
      "Gastas lo mismo en Comida con o sin «Cocinar en casa».",
    );
    expect(habitMoneyText(ok(null), name, "Comida")).toBe(
      "Los días con «Cocinar en casa» no gastas en Comida.",
    );
    expect(
      habitMoneyText({ status: "insufficient", reason: "days", daysOfData: 11 }, name, "Comida"),
    ).toBe("Faltan 3 días de datos para comparar (mínimo 14).");
    expect(
      habitMoneyText({ status: "insufficient", reason: "days", daysOfData: 13 }, name, "Comida"),
    ).toBe("Falta 1 día de datos para comparar (mínimo 14).");
    expect(
      habitMoneyText(
        { status: "insufficient", reason: "contrast", daysOfData: 20 },
        name,
        "Comida",
      ),
    ).toBe("Aún no hay días con y sin «Cocinar en casa» para comparar.");
  });

  it("joinSpanish", () => {
    expect(joinSpanish(["Comida"])).toBe("Comida");
    expect(joinSpanish(["Comida", "Súper"])).toBe("Comida y Súper");
    expect(joinSpanish(["Comida", "Súper", "Salud"])).toBe("Comida, Súper y Salud");
  });
});

describe("consistencyDelta", () => {
  const habit: HabitInfo = { id: "h", createdOn: "2026-10-01" };
  const range = (from: string, n: number, skip: readonly number[] = []): DoneLog[] =>
    Array.from({ length: n }, (_, i) => i)
      .filter((i) => !skip.includes(i))
      .map((i) => ({ habitId: "h", date: addDays(from, i) }));

  it("puntos entre el mes actual (del 1 a ayer) y el anterior completo", () => {
    // Noviembre: 27 de 30 (90%); diciembre del 1 al 9: 9 de 9 (100%).
    const logs = [...range("2026-11-01", 30, [3, 10, 20]), ...range("2026-12-01", 9)];
    expect(consistencyDelta([habit], logs, "2026-12-10")).toBe(10);
  });

  it("null el día 1 (el mes en curso no tiene días esperados)", () => {
    const logs = range("2026-11-01", 30);
    expect(consistencyDelta([habit], logs, "2026-12-01")).toBeNull();
  });

  it("null si el mes anterior no tiene días esperados", () => {
    const fresh: HabitInfo = { id: "h", createdOn: "2026-12-01" };
    expect(consistencyDelta([fresh], range("2026-12-01", 9), "2026-12-10")).toBeNull();
  });

  it("negativo y cuenta solo los días desde que existe cada hábito", () => {
    const late: HabitInfo = { id: "g", createdOn: "2026-11-16" };
    // Noviembre: h 30/30 y g 15/15 = 100%; diciembre (1 a 4): h 4/4, g 2/4 = 75%.
    const logs = [
      ...range("2026-11-01", 30),
      ...range("2026-12-01", 4),
      ...Array.from({ length: 15 }, (_, i) => ({ habitId: "g", date: addDays("2026-11-16", i) })),
      { habitId: "g", date: "2026-12-01" },
      { habitId: "g", date: "2026-12-02" },
    ];
    expect(consistencyDelta([habit, late], logs, "2026-12-05")).toBe(-25);
  });

  it("formatDelta", () => {
    expect(formatDelta(8)).toBe("+8%");
    expect(formatDelta(-3)).toBe("−3%");
    expect(formatDelta(0)).toBe("0%");
    expect(formatDelta(null)).toBe("—");
  });
});
