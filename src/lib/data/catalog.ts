import { connection } from "next/server";
import { createServerSupabase } from "@/lib/supabase/server";
import {
  fetchAccounts,
  fetchCategories,
  fetchProfile,
  type Account,
  type Category,
  type ListOptions,
  type Profile,
} from "./catalog-queries";

export type { Account, Category, ListOptions, Profile };

// La sesión de Supabase lee la hora al iniciar: sin esto, el prerender en runtime del
// prefetch (con cookies) la rechaza. connection() fija la lectura al momento de la petición.
async function serverClient() {
  await connection();
  return createServerSupabase();
}

export async function listCategories(opts?: ListOptions): Promise<Category[]> {
  return fetchCategories(await serverClient(), opts);
}

export async function listAccounts(opts?: ListOptions): Promise<Account[]> {
  return fetchAccounts(await serverClient(), opts);
}

export async function getProfile(): Promise<Profile> {
  return fetchProfile(await serverClient());
}
