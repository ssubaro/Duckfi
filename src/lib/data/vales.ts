import { connection } from "next/server";
import type { LocalDate } from "@/lib/domain/period";
import { createServerSupabase } from "@/lib/supabase/server";
import { fetchValesMonth, fetchVoucherCategoryIds, type ValesMonth } from "./vales-queries";

// Igual que catalog.ts: connection() fija la lectura de la sesión al momento de la petición.
async function serverClient() {
  await connection();
  return createServerSupabase();
}

export async function listVoucherCategoryIds(): Promise<Set<string>> {
  return fetchVoucherCategoryIds(await serverClient());
}

/** Mes de vales en curso (null sin cuentas Vales activas). */
export async function getValesMonth(today: LocalDate): Promise<ValesMonth | null> {
  return fetchValesMonth(await serverClient(), today);
}
