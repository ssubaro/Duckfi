// Consultas puras (reciben el cliente): se prueban contra Supabase local sin cookies de Next.
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";

export type Category = Database["public"]["Tables"]["categories"]["Row"];
export type Account = Database["public"]["Tables"]["accounts"]["Row"] & {
  /** Rubros permitidos de una cuenta Vales; vacío si no es Vales. */
  allowedCategoryIds: string[];
};
export type Profile = Database["public"]["Tables"]["profiles"]["Row"];

export interface ListOptions {
  /** Include archived rows (Ajustes shows them under "Archivados"). Default: false. */
  includeArchived?: boolean;
}

type Client = SupabaseClient<Database>;

export async function fetchCategories(client: Client, opts: ListOptions = {}): Promise<Category[]> {
  let query = client.from("categories").select("*");
  if (!opts.includeArchived) query = query.eq("archived", false);
  const { data, error } = await query.order("created_at").order("name");
  if (error) throw new Error(`No se pudieron cargar los rubros: ${error.message}`);
  return data;
}

export async function fetchAccounts(client: Client, opts: ListOptions = {}): Promise<Account[]> {
  let query = client.from("accounts").select("*, account_categories(category_id)");
  if (!opts.includeArchived) query = query.eq("archived", false);
  const { data, error } = await query.order("created_at").order("name");
  if (error) throw new Error(`No se pudieron cargar las cuentas: ${error.message}`);
  return data.map(({ account_categories, ...account }) => ({
    ...account,
    allowedCategoryIds: account_categories.map((l) => l.category_id),
  }));
}

export async function fetchProfile(client: Client): Promise<Profile> {
  const { data, error } = await client.from("profiles").select("*").single();
  if (error) throw new Error(`No se pudo cargar el perfil: ${error.message}`);
  return data;
}
