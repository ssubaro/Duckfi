import { connection } from "next/server";
import { createServerSupabase } from "@/lib/supabase/server";
import { fetchVoucherBalance, fetchVoucherCategoryIds } from "./vales-queries";

// Igual que catalog.ts: connection() fija la lectura de la sesión al momento de la petición.
async function serverClient() {
  await connection();
  return createServerSupabase();
}

export async function listVoucherCategoryIds(): Promise<Set<string>> {
  return fetchVoucherCategoryIds(await serverClient());
}

export async function getVoucherBalance(): Promise<number | null> {
  return fetchVoucherBalance(await serverClient());
}
