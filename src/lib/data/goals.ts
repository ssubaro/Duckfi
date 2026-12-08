import { connection } from "next/server";
import type { LocalDate } from "@/lib/domain/period";
import { createServerSupabase } from "@/lib/supabase/server";
import { fetchContributions, fetchGoals, type ContributionRow, type Goal } from "./goals-queries";

export type { ContributionRow, Goal };

async function serverClient() {
  await connection();
  return createServerSupabase();
}

export async function listGoals(opts?: { includeArchived?: boolean }): Promise<Goal[]> {
  return fetchGoals(await serverClient(), opts);
}

export async function listContributions(opts: {
  goalIds?: string[];
  from?: LocalDate;
  to?: LocalDate;
}): Promise<ContributionRow[]> {
  return fetchContributions(await serverClient(), opts);
}
