import { connection } from "next/server";
import { createServerSupabase } from "@/lib/supabase/server";
import { fetchScheduled, type ScheduledData } from "./scheduled-queries";

export type { ScheduledPaymentRow } from "./scheduled-queries";

// Igual que vales.ts: connection() fija la lectura de la sesión al momento de la petición.
export async function listScheduled(): Promise<ScheduledData> {
  await connection();
  return fetchScheduled(await createServerSupabase());
}
