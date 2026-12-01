import postgres from "postgres";
import { describe, expect, inject, it } from "vitest";
import { type PeriodType, periodContaining } from "@/lib/domain/period";

const DATES = [
  "2026-01-01",
  "2026-01-14",
  "2026-01-15",
  "2026-01-16",
  "2026-01-31",
  "2026-02-15",
  "2026-02-16",
  "2026-02-28",
  "2026-03-01",
  "2026-04-30",
  "2026-06-15",
  "2026-06-16",
  "2026-06-30",
  "2026-07-31",
  "2026-09-30",
  "2026-10-31",
  "2026-11-15",
  "2026-11-16",
  "2026-11-30",
  "2026-12-01",
  "2026-12-15",
  "2026-12-16",
  "2026-12-30",
  "2026-12-31",
  "2027-01-01",
  "2027-01-15",
  "2027-01-16",
  "2027-02-01",
  "2027-02-14",
  "2027-02-15",
  "2027-02-16",
  "2027-02-20",
  "2027-02-28",
  "2027-03-01",
  "2028-02-15",
  "2028-02-16",
  "2028-02-28",
  "2028-02-29",
  "2028-03-01",
  "2028-12-31",
];
const TYPES: PeriodType[] = ["quincena", "mes"];

describe("periodContaining vs SQL period_bounds", () => {
  it("matches for all sample dates and both types", async () => {
    const sql = postgres(inject("supabase").dbUrl, { max: 1 });
    try {
      for (const date of DATES) {
        for (const type of TYPES) {
          const [row] = await sql<{ start_date: string; end_date: string }[]>`
            select start_date::text, end_date::text from public.period_bounds(${date}::date, ${type})`;
          const p = periodContaining(date, type);
          if (!row) throw new Error(`no bounds for ${date}`);
          expect({ date, type, start: p.start, end: p.end }).toEqual({
            date,
            type,
            start: row.start_date,
            end: row.end_date,
          });
        }
      }
    } finally {
      await sql.end();
    }
  });
});
