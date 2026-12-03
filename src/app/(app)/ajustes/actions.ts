"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { ActionResult } from "@/lib/action-result";
import { parseAmountToCents } from "@/lib/domain/money";
import { createServerSupabase } from "@/lib/supabase/server";
import { generateCaptureToken } from "@/lib/tokens";
import { accountInputSchema, categoryInputSchema } from "@/lib/validation/catalog";

const MONTHLY_ERROR = "Escribe el monto mensual de los vales";
const SAVE_ERROR = "No se pudo guardar. Intenta de nuevo.";
const idSchema = z.uuid();
// El tipo (gasto/ingreso) de un rubro no cambia después de crearlo: los movimientos ya lo usan.
const categoryUpdateSchema = categoryInputSchema.omit({ kind: true });

function invalid(error: z.ZodError): ActionResult {
  return { ok: false, error: error.issues[0]?.message ?? "Datos inválidos" };
}

function refresh(): void {
  revalidatePath("/ajustes", "layout");
  revalidatePath("/nuevo");
}

export async function createCategory(input: unknown): Promise<ActionResult> {
  const parsed = categoryInputSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const supabase = await createServerSupabase();
  const { error } = await supabase.from("categories").insert({
    name: parsed.data.name,
    kind: parsed.data.kind,
    color_index: parsed.data.colorIndex,
  });
  if (error) return { ok: false, error: SAVE_ERROR };
  refresh();
  return { ok: true };
}

export async function updateCategory(id: string, input: unknown): Promise<ActionResult> {
  const parsedId = idSchema.safeParse(id);
  if (!parsedId.success) return { ok: false, error: "Rubro no encontrado" };
  const parsed = categoryUpdateSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from("categories")
    .update({ name: parsed.data.name, color_index: parsed.data.colorIndex })
    .eq("id", parsedId.data)
    .select("id");
  if (error) return { ok: false, error: SAVE_ERROR };
  if (data.length === 0) return { ok: false, error: "Rubro no encontrado" };
  refresh();
  return { ok: true };
}

export async function setCategoryArchived(id: string, archived: boolean): Promise<ActionResult> {
  const parsedId = idSchema.safeParse(id);
  if (!parsedId.success || typeof archived !== "boolean") {
    return { ok: false, error: "Rubro no encontrado" };
  }
  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from("categories")
    .update({ archived })
    .eq("id", parsedId.data)
    .select("id");
  if (error) return { ok: false, error: SAVE_ERROR };
  if (data.length === 0) return { ok: false, error: "Rubro no encontrado" };
  refresh();
  return { ok: true };
}

/** 22023: la BD rechazó los rubros (vacío, no es de gasto o ajeno). */
function accountDbError(error: { code?: string }): ActionResult {
  return {
    ok: false,
    error: error.code === "22023" ? "Rubros no válidos para los vales" : SAVE_ERROR,
  };
}

/** save_account espera p_id null al crear (mismo patrón que save_habit). */
const NEW_ACCOUNT = null as unknown as string;

export async function createAccount(input: unknown): Promise<ActionResult> {
  const parsed = accountInputSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const monthly = parsed.data.monthlyAmountCents;
  if (parsed.data.type === "voucher" && !(monthly !== undefined && monthly > 0)) {
    return { ok: false, error: MONTHLY_ERROR };
  }
  const supabase = await createServerSupabase();
  const { error } = await supabase.rpc("save_account", {
    p_id: NEW_ACCOUNT,
    p_name: parsed.data.name,
    p_type: parsed.data.type,
    // keepBalance solo aplica al editar: una cuenta nueva sin saldo empieza en 0.
    p_initial_balance_cents: parsed.data.initialBalanceCents ?? 0,
    p_category_ids: parsed.data.categoryIds,
    // Solo Vales; en otros tipos la RPC recibe null (la firma lo exige sin tipar el null).
    p_monthly_amount_cents: (parsed.data.monthlyAmountCents ?? null) as unknown as number,
    p_renewal_day: (parsed.data.renewalDay ?? null) as unknown as number,
  });
  if (error) return accountDbError(error);
  refresh();
  return { ok: true };
}

export async function updateAccount(id: string, input: unknown): Promise<ActionResult> {
  const parsedId = idSchema.safeParse(id);
  if (!parsedId.success) return { ok: false, error: "Cuenta no encontrada" };
  const parsed = accountInputSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const supabase = await createServerSupabase();
  let balance = parsed.data.initialBalanceCents;
  let monthly = parsed.data.monthlyAmountCents;
  const isVoucher = parsed.data.type === "voucher";
  // Vales guarda saldo inicial 0 (la RPC lo fuerza). Modo privado, campo vacío: se conserva el
  // saldo (o el monto mensual) guardado.
  if (isVoucher) balance = 0;
  if (balance === undefined || (isVoucher && monthly === undefined)) {
    const { data, error } = await supabase
      .from("accounts")
      .select("initial_balance_cents, monthly_amount_cents")
      .eq("id", parsedId.data)
      .maybeSingle();
    if (error) return { ok: false, error: SAVE_ERROR };
    if (!data) return { ok: false, error: "Cuenta no encontrada" };
    balance ??= data.initial_balance_cents;
    monthly ??= data.monthly_amount_cents ?? undefined;
  }
  if (isVoucher && !(monthly !== undefined && monthly > 0))
    return { ok: false, error: MONTHLY_ERROR };
  const { data, error } = await supabase.rpc("save_account", {
    p_id: parsedId.data,
    p_name: parsed.data.name,
    p_type: parsed.data.type,
    p_initial_balance_cents: balance,
    p_category_ids: parsed.data.categoryIds,
    p_monthly_amount_cents: (isVoucher ? (monthly ?? null) : null) as unknown as number,
    p_renewal_day: (parsed.data.renewalDay ?? null) as unknown as number,
  });
  if (error) return accountDbError(error);
  if (!data) return { ok: false, error: "Cuenta no encontrada" };
  refresh();
  return { ok: true };
}

/** Archivar la cuenta predeterminada la quita como predeterminada del Atajo. */
export async function setAccountArchived(id: string, archived: boolean): Promise<ActionResult> {
  const parsedId = idSchema.safeParse(id);
  if (!parsedId.success || typeof archived !== "boolean") {
    return { ok: false, error: "Cuenta no encontrada" };
  }
  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from("accounts")
    .update({ archived })
    .eq("id", parsedId.data)
    .select("id");
  if (error) return { ok: false, error: SAVE_ERROR };
  if (data.length === 0) return { ok: false, error: "Cuenta no encontrada" };
  if (archived) {
    const { error: clearError } = await supabase
      .from("profiles")
      .update({ default_account_id: null })
      .eq("default_account_id", parsedId.data);
    if (clearError) return { ok: false, error: SAVE_ERROR };
  }
  refresh();
  return { ok: true };
}

export async function setDefaultAccount(id: string): Promise<ActionResult> {
  const parsedId = idSchema.safeParse(id);
  if (!parsedId.success) return { ok: false, error: "Cuenta no encontrada" };
  const supabase = await createServerSupabase();
  const { data: account, error: accountError } = await supabase
    .from("accounts")
    .select("id")
    .eq("id", parsedId.data)
    .eq("archived", false)
    .maybeSingle();
  if (accountError) return { ok: false, error: SAVE_ERROR };
  if (!account) return { ok: false, error: "Esa cuenta no está disponible" };
  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError || !userData.user) return { ok: false, error: "Sesión expirada. Vuelve a entrar." };
  const { error } = await supabase
    .from("profiles")
    .update({ default_account_id: account.id })
    .eq("user_id", userData.user.id);
  if (error) return { ok: false, error: SAVE_ERROR };
  refresh();
  return { ok: true };
}

export type TokenResult = { ok: true; token: string } | { ok: false; error: string };

/**
 * Genera un token nuevo del Atajo y revoca los anteriores. Inserta primero el nuevo: si falla,
 * el anterior sigue activo. El token en claro solo viaja en esta respuesta; en BD queda su hash.
 */
export async function regenerateCaptureToken(): Promise<TokenResult> {
  const supabase = await createServerSupabase();
  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError || !userData.user) return { ok: false, error: "Sesión expirada. Vuelve a entrar." };
  const { token, hash } = generateCaptureToken();
  const { data: created, error } = await supabase
    .from("api_tokens")
    .insert({ token_hash: hash })
    .select("id")
    .single();
  if (error) return { ok: false, error: SAVE_ERROR };
  const { error: revokeError } = await supabase
    .from("api_tokens")
    .update({ revoked_at: new Date().toISOString() })
    .is("revoked_at", null)
    .neq("id", created.id);
  if (revokeError) {
    // No dejar dos tokens activos: se descarta el nuevo y se conserva el anterior.
    await supabase
      .from("api_tokens")
      .update({ revoked_at: new Date().toISOString() })
      .eq("id", created.id);
    return { ok: false, error: SAVE_ERROR };
  }
  revalidatePath("/ajustes", "layout");
  return { ok: true, token };
}

const preferencesSchema = z.object({
  defaultPeriod: z.enum(["quincena", "mes"]).optional(),
  privateOnOpen: z.boolean().optional(),
});

/** Periodo por defecto de Movimientos y modo privado al abrir (perfil). */
export async function updatePreferences(input: unknown): Promise<ActionResult> {
  const parsed = preferencesSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const { defaultPeriod, privateOnOpen } = parsed.data;
  const patch = {
    ...(defaultPeriod !== undefined && { default_period: defaultPeriod }),
    ...(privateOnOpen !== undefined && { private_on_open: privateOnOpen }),
  };
  if (Object.keys(patch).length === 0) return { ok: true };
  const supabase = await createServerSupabase();
  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError || !userData.user) return { ok: false, error: "Sesión expirada. Vuelve a entrar." };
  const { error } = await supabase.from("profiles").update(patch).eq("user_id", userData.user.id);
  if (error) return { ok: false, error: SAVE_ERROR };
  revalidatePath("/", "layout");
  return { ok: true };
}

const BUDGET_ERROR = "Escribe un monto mayor a $0 y hasta $1,000,000.";
const MAX_BUDGET_CENTS = 100_000_000;
const budgetSchema = z.object({ amount: z.string() });

/** Presupuesto por quincena (el mes usa el doble). Vacío lo quita. */
export async function updatePeriodBudget(input: unknown): Promise<ActionResult> {
  const parsed = budgetSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: BUDGET_ERROR };
  const text = parsed.data.amount.trim();
  let cents: number | null = null;
  if (text !== "") {
    cents = parseAmountToCents(text);
    if (cents === null || cents < 1 || cents > MAX_BUDGET_CENTS) {
      return { ok: false, error: BUDGET_ERROR };
    }
  }
  const supabase = await createServerSupabase();
  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError || !userData.user) return { ok: false, error: "Sesión expirada. Vuelve a entrar." };
  const { error } = await supabase
    .from("profiles")
    .update({ period_budget_cents: cents })
    .eq("user_id", userData.user.id);
  if (error) return { ok: false, error: SAVE_ERROR };
  revalidatePath("/", "layout");
  return { ok: true };
}
