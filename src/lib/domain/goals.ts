import { monthLabel, quincenaLabel } from "./dashboard";
import { formatMXN } from "./money";
import { periodContaining, shiftPeriod, type LocalDate, type Period } from "./period";

export interface Contribution {
  date: LocalDate;
  amountCents: number;
}

export const GOAL_AVG_QUINCENAS = 4;
export const SIMULATOR_EXTRAS = [0, 50000, 100000] as const;

export type GoalProjection =
  | { status: "done"; savedCents: number; remainingCents: 0 }
  | { status: "no-recent"; savedCents: number; remainingCents: number }
  | {
      status: "on-time" | "late";
      savedCents: number;
      remainingCents: number;
      perQuincenaCents: number;
      quincenasLeft: number;
      projectedDate: LocalDate;
    };

const sum = (cs: readonly Contribution[]) => cs.reduce((s, c) => s + c.amountCents, 0);

export function contributedInPeriod(cs: readonly Contribution[], p: Period): number {
  return sum(cs.filter((c) => c.date >= p.start && c.date <= p.end));
}

/** Average per quincena over the 4 closed quincenas before the current one. */
export function averageContributionCents(cs: readonly Contribution[], today: LocalDate): number {
  const current = periodContaining(today, "quincena");
  const from = shiftPeriod(current, -GOAL_AVG_QUINCENAS).start;
  const to = shiftPeriod(current, -1).end;
  return Math.round(sum(cs.filter((c) => c.date >= from && c.date <= to)) / GOAL_AVG_QUINCENAS);
}

export function goalProjection(input: {
  targetCents: number;
  targetDate: LocalDate;
  contributions: readonly Contribution[];
  today: LocalDate;
  extraPerQuincenaCents?: number;
}): GoalProjection {
  const { targetCents, targetDate, today } = input;
  const past = input.contributions.filter((c) => c.date <= today);
  const savedCents = sum(past);
  if (savedCents >= targetCents) return { status: "done", savedCents, remainingCents: 0 };
  const remainingCents = targetCents - savedCents;
  const perQuincenaCents =
    averageContributionCents(past, today) + (input.extraPerQuincenaCents ?? 0);
  if (perQuincenaCents <= 0) return { status: "no-recent", savedCents, remainingCents };
  const quincenasLeft = Math.ceil(remainingCents / perQuincenaCents);
  const projectedDate = shiftPeriod(periodContaining(today, "quincena"), quincenasLeft).end;
  return {
    status: projectedDate > targetDate ? "late" : "on-time",
    savedCents,
    remainingCents,
    perQuincenaCents,
    quincenasLeft,
    projectedDate,
  };
}

const quincenaIndex = (d: LocalDate) => {
  const [y = 0, m = 1, day = 1] = d.split("-").map(Number);
  return y * 24 + (m - 1) * 2 + (day > 15 ? 1 : 0);
};
const quincenasBetween = (from: LocalDate, to: LocalDate) =>
  quincenaIndex(to) - quincenaIndex(from);

/** One point per quincena from the first contribution to the current one, cumulative at close. */
export function goalHistory(
  cs: readonly Contribution[],
  today: LocalDate,
  max = 12,
): { label: string; cumulativeCents: number }[] {
  const past = cs.filter((c) => c.date <= today);
  if (past.length === 0) return [];
  const first = past.reduce((m, c) => (c.date < m ? c.date : m), today);
  const current = periodContaining(today, "quincena");
  let q = periodContaining(first, "quincena");
  const points: { label: string; cumulativeCents: number }[] = [];
  let cumulative = 0;
  while (q.start <= current.start) {
    cumulative += contributedInPeriod(past, q);
    points.push({ label: quincenaLabel(q), cumulativeCents: cumulative });
    q = shiftPeriod(q, 1);
  }
  return points.slice(-max);
}

const CHART_W = 340;
const CHART_BASE = 116;
const CHART_TOP = 14;

export function goalChartGeometry(input: {
  history: readonly { label: string; cumulativeCents: number }[];
  projection: GoalProjection;
  targetCents: number;
  targetDate: LocalDate;
  startQuincena: Period;
  today: LocalDate;
}): {
  hist: string;
  area: string;
  proj: string | null;
  nowX: number;
  dot: { x: number; y: number } | null;
  startLabel: string;
  targetLabel: string;
} {
  const { history, projection, targetCents, targetDate, startQuincena, today } = input;
  const pastQ = quincenasBetween(startQuincena.start, today);
  const rawTotal = quincenasBetween(startQuincena.start, targetDate);
  const totalQ = Math.max(rawTotal, pastQ);
  const x = (i: number) => Math.round((i / Math.max(totalQ, 1)) * CHART_W);
  const y = (v: number) =>
    Math.round(CHART_BASE - (Math.min(v, targetCents) / targetCents) * (CHART_BASE - CHART_TOP));

  const hist = history
    .map((h, k) => `${x(pastQ - (history.length - 1 - k))},${y(h.cumulativeCents)}`)
    .join(" ");
  const nowX = x(pastQ);

  let proj: string | null = null;
  let dot: { x: number; y: number } | null = null;
  if (rawTotal > pastQ && (projection.status === "on-time" || projection.status === "late")) {
    const endX =
      projection.status === "on-time"
        ? Math.min(CHART_W, x(pastQ + projection.quincenasLeft))
        : CHART_W;
    const endY =
      projection.status === "on-time"
        ? CHART_TOP
        : y(projection.savedCents + projection.perQuincenaCents * (totalQ - pastQ));
    proj = `${nowX},${y(projection.savedCents)} ${endX},${endY}`;
    dot = { x: endX - 4, y: endY - 4 };
  }

  return {
    hist,
    area: `0,${CHART_BASE} ${hist} ${nowX},${CHART_BASE}`,
    proj,
    nowX,
    dot,
    startLabel: `${monthLabel(startQuincena.start)} ${startQuincena.start.slice(0, 4)}`,
    targetLabel: `${monthLabel(targetDate)} ${targetDate.slice(0, 4)}`,
  };
}

export function goalStatusText(
  p: GoalProjection,
  targetDate: LocalDate,
  extraCents: number,
): string {
  if (p.status === "done") return "¡Meta cumplida!";
  if (p.status === "no-recent") {
    return "Sin aportes recientes. Registra un aporte para ver cuándo llegas.";
  }
  const months = Math.ceil(p.quincenasLeft / 2);
  const span = months === 1 ? "1 mes" : `${months} meses`;
  const target = `${monthLabel(targetDate).toLowerCase()} ${targetDate.slice(0, 4)}`;
  const base =
    p.status === "on-time"
      ? `Llegas en ${span}, a tiempo.`
      : `Al ritmo actual llegas en ${span}, después de ${target}.`;
  return extraCents > 0 ? `${base} Con +${formatMXN(extraCents)} extra por quincena.` : base;
}

export function goalPct(saved: number, target: number): number {
  return Math.floor((saved * 100) / target);
}

/** Date of a contribution as shown in aportes.dat: "2 dic 2026". */
export function contributionDateLabel(d: LocalDate): string {
  const [y = 0, , day = 1] = d.split("-").map(Number);
  return `${day} ${monthLabel(d).toLowerCase()} ${y}`;
}
