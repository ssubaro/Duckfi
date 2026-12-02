import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { HabitsTodayWindow } from "./HabitsTodayWindow";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("@/app/(app)/habitos/actions", () => ({ setHabitLog: vi.fn() }));

describe("HabitsTodayWindow", () => {
  it("el título lleva hechos/total", () => {
    const items = [true, true, false, false].map((d, i) => ({
      id: `h${i}`,
      name: `Hábito ${i}`,
      categoryNames: [],
      doneToday: d,
      streakBefore: 0,
    }));
    render(<HabitsTodayWindow items={items} today="2026-12-01" heat={{ cells: [], pct: null }} />);
    expect(screen.getByText("hábitos_hoy · 2/4")).toBeInTheDocument();
  });
});
