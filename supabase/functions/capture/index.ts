// Edge Function `capture` (spec §9): registra un movimiento desde el Atajo de iOS.
// POST /functions/v1/capture · Authorization: Bearer <token del Atajo>
// Responde texto plano para que el Atajo lo muestre tal cual. Nunca repite el token.
// GET  /functions/v1/capture · mismo token → {"categories": [...], "accounts": [...]} (JSON)
// con los rubros de gasto y cuentas del dueño del token, para los menús del Atajo.
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { parseOccurredAt } from "../_shared/capture-date.ts";
import { CAPTURE_ERRORS, formatCaptureMessage } from "../_shared/capture-message.ts";
import { amountNumberToCents } from "../_shared/money.ts";

const NUMERIC = /^-?\d+(?:\.\d+)?$/;

const bodySchema = z.object({
  amount: z.union([z.number(), z.string().trim().regex(NUMERIC)]),
  category: z.string().trim().min(1).max(40),
  note: z.string().max(280).nullish(),
  /** Nombre de la cuenta (opcional). Vacío u omitido → cuenta predeterminada del perfil. */
  account: z.string().max(60).nullish(),
  idempotency_key: z.string().min(8).max(100),
  /** Fecha real del gasto (ISO 8601 con zona). Omitida → la hora en que llega. */
  occurred_at: z.string().nullish(),
});

type RpcResult =
  | {
      status: "ok" | "duplicate";
      category_name: string;
      amount_cents: number;
      kind: "income" | "expense";
      account_name: string;
    }
  | { status: "voucher_category"; allowed: string }
  | {
      status:
        | "unauthorized"
        | "rate_limited"
        | "invalid_amount"
        | "invalid_date"
        | "unknown_category"
        | "unknown_account"
        | "no_default_account";
    };

// El cliente se crea dentro del handler: si faltan variables de entorno, createClient lanza y
// el catch responde el 500 en español en vez de tumbar el módulo al cargar.
function createAdminClient() {
  return createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
    { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } },
  );
}

type OptionsResult =
  | { status: "ok"; categories: string[]; accounts: string[] }
  | { status: "unauthorized" | "rate_limited" };

function text(status: number, body: string, headers: Record<string, string> = {}): Response {
  return new Response(body, {
    status,
    headers: { "Content-Type": "text/plain; charset=utf-8", ...headers },
  });
}

async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

function bearerToken(req: Request): string | null {
  const match = /^Bearer\s+(\S+)\s*$/i.exec(req.headers.get("Authorization") ?? "");
  return match?.[1] ?? null;
}

async function options(token: string): Promise<Response> {
  try {
    const supabase = createAdminClient();
    const { data, error } = await supabase.rpc("capture_options", {
      p_token_hash: await sha256Hex(token),
    });
    if (error) {
      console.error("capture_options failed", { code: error.code, message: error.message });
      return text(500, CAPTURE_ERRORS.internal);
    }
    const result = data as OptionsResult;
    switch (result.status) {
      case "ok":
        return new Response(
          JSON.stringify({ categories: result.categories, accounts: result.accounts }),
          { status: 200, headers: { "Content-Type": "application/json; charset=utf-8" } },
        );
      case "unauthorized":
        return text(401, CAPTURE_ERRORS.unauthorized);
      case "rate_limited":
        return text(429, CAPTURE_ERRORS.rateLimited, { "Retry-After": "60" });
      default:
        return text(500, CAPTURE_ERRORS.internal);
    }
  } catch (err) {
    console.error("capture options failed", {
      message: err instanceof Error ? err.message : String(err),
    });
    return text(500, CAPTURE_ERRORS.internal);
  }
}

Deno.serve(async (req) => {
  if (req.method !== "POST" && req.method !== "GET") {
    return text(405, "Método no permitido.", { Allow: "GET, POST" });
  }

  const token = bearerToken(req);
  if (!token) return text(401, CAPTURE_ERRORS.unauthorized);
  if (req.method === "GET") return options(token);

  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return text(422, CAPTURE_ERRORS.invalidBody);
  }
  const parsed = bodySchema.safeParse(raw);
  if (!parsed.success) return text(422, CAPTURE_ERRORS.invalidBody);
  const input = parsed.data;

  const amount = typeof input.amount === "number" ? input.amount : Number(input.amount);
  const amountCents = amountNumberToCents(amount);
  if (amountCents === null) return text(422, CAPTURE_ERRORS.invalidAmount);

  const occurredAt = parseOccurredAt(input.occurred_at);
  if (!occurredAt.ok) return text(422, occurredAt.error);

  const note = input.note?.trim() ? input.note.trim() : null;
  const account = input.account?.trim() ? input.account.trim() : null;

  try {
    const supabase = createAdminClient();
    const { data, error } = await supabase.rpc("capture_transaction", {
      p_token_hash: await sha256Hex(token),
      p_amount_cents: amountCents,
      p_category: input.category,
      p_note: note,
      p_idempotency_key: input.idempotency_key,
      p_account: account,
      p_occurred_at: occurredAt.value,
    });
    if (error) {
      console.error("capture_transaction failed", { code: error.code, message: error.message });
      return text(500, CAPTURE_ERRORS.internal);
    }

    const result = data as RpcResult;
    switch (result.status) {
      case "ok":
      case "duplicate":
        return text(
          200,
          formatCaptureMessage({
            categoryName: result.category_name,
            amountCents: Number(result.amount_cents),
            kind: result.kind,
            accountName: result.account_name,
            duplicate: result.status === "duplicate",
          }),
        );
      case "unauthorized":
        return text(401, CAPTURE_ERRORS.unauthorized);
      case "rate_limited":
        return text(429, CAPTURE_ERRORS.rateLimited, { "Retry-After": "60" });
      case "invalid_amount":
        return text(422, CAPTURE_ERRORS.invalidAmount);
      case "invalid_date":
        return text(422, CAPTURE_ERRORS.invalidDate);
      case "unknown_category":
        return text(422, CAPTURE_ERRORS.unknownCategory(input.category));
      case "unknown_account":
        return text(422, CAPTURE_ERRORS.unknownAccount(account ?? ""));
      case "no_default_account":
        return text(422, CAPTURE_ERRORS.noDefaultAccount);
      case "voucher_category":
        return text(422, CAPTURE_ERRORS.voucherCategory(result.allowed));
      default:
        console.error("capture_transaction unexpected status", {
          status: (result as { status?: unknown }).status,
        });
        return text(500, CAPTURE_ERRORS.internal);
    }
  } catch (err) {
    console.error("capture failed", { message: err instanceof Error ? err.message : String(err) });
    return text(500, CAPTURE_ERRORS.internal);
  }
});
