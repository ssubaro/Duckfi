import type { SupabaseClient } from "@supabase/supabase-js";
import postgres from "postgres";
import { inject } from "vitest";
import type { Database } from "@/lib/supabase/database.types";

type Client = SupabaseClient<Database>;

export interface PaymentRow {
  account_id: string;
  category_id: string;
  kind: "income" | "expense";
  type: "salary" | "subscription" | "installment" | "other";
  name: string;
  amount_cents: number;
  days: number[];
  mode: "auto" | "manual";
  status: "active" | "paused" | "cancelled" | "finished";
  starts_on: string;
  generated_through: string | null;
  installments_total: number | null;
  installments_paid_before: number | null;
  total_cents: number | null;
}

let connection: ReturnType<typeof postgres> | undefined;

/** Conexión directa como dueño de la BD (salta RLS y permisos). Solo para pruebas. */
export function db() {
  connection ??= postgres(inject("supabase").dbUrl, { max: 2, onnotice: () => {} });
  return connection;
}

export async function closeDb(): Promise<void> {
  await connection?.end();
  connection = undefined;
}

/** Cuenta (débito), rubro de gasto y rubro de ingreso del usuario del cliente. */
export async function seedPaymentBase(client: Client) {
  const account = await client
    .from("accounts")
    .insert({ name: "Débito", type: "debit" })
    .select("id")
    .single();
  const expense = await client
    .from("categories")
    .insert({ name: "Suscripciones", kind: "expense", color_index: 0 })
    .select("id")
    .single();
  const income = await client
    .from("categories")
    .insert({ name: "Sueldo", kind: "income", color_index: 1 })
    .select("id")
    .single();
  if (account.error) throw account.error;
  if (expense.error) throw expense.error;
  if (income.error) throw income.error;
  return {
    accountId: account.data.id,
    expenseCategoryId: expense.data.id,
    incomeCategoryId: income.data.id,
  };
}

/**
 * INSERT directo en `scheduled_payments` (la app no puede insertar).
 * `account_id` y `category_id` son obligatorios en `overrides`.
 */
export async function insertPayment(
  userId: string,
  overrides: Partial<PaymentRow> & Pick<PaymentRow, "account_id" | "category_id">,
): Promise<string> {
  const sql = db();
  const startsOn = overrides.starts_on ?? "2027-01-01";
  const p: PaymentRow = {
    kind: "expense",
    type: "subscription",
    name: "Netflix",
    amount_cents: 10000,
    days: [10],
    mode: "manual",
    status: "active",
    starts_on: startsOn,
    generated_through: null,
    installments_total: null,
    installments_paid_before: null,
    total_cents: null,
    ...overrides,
  };
  const [row] = await sql<{ id: string }[]>`
    insert into public.scheduled_payments
      (user_id, account_id, category_id, kind, type, name, amount_cents, days, mode, status,
       starts_on, generated_through, installments_total, installments_paid_before, total_cents)
    values
      (${userId}, ${p.account_id}, ${p.category_id}, ${p.kind}, ${p.type}, ${p.name},
       ${p.amount_cents}, ${p.days}::smallint[], ${p.mode}, ${p.status},
       ${p.starts_on},
       ${p.generated_through ?? sql`(${p.starts_on}::date - 1)`},
       ${p.installments_total}, ${p.installments_paid_before}, ${p.total_cents})
    returning id`;
  return row!.id;
}

/** Llama la función de generación (devuelve ocurrencias creadas). */
export async function generate(today: string, userId?: string): Promise<number> {
  const sql = db();
  const [row] = await sql<{ n: number }[]>`
    select public.generate_scheduled_occurrences(${today}::date, ${userId ?? null}::uuid) as n`;
  return row!.n;
}
