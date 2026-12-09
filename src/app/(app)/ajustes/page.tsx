import Link from "next/link";
import { Suspense } from "react";
import { Window } from "@/components/ui/Window";
import { getProfile, listAccounts, listCategories } from "@/lib/data/catalog";
import { getUserEmail } from "@/lib/data/session";
import { signOut } from "@/app/(auth)/login/actions";
import { parseTheme } from "@/lib/prefs";
import { AppearanceSettings } from "./AppearanceSettings";
import { BudgetSetting } from "./BudgetSetting";
import { Swatch } from "./catalog-ui";
import { SettingsHeader } from "./SettingsHeader";

const LINK_BUTTON =
  "inline-flex min-h-11 items-center justify-center border-2 border-(--line) bg-(--surface) px-3 font-mono text-xs font-bold uppercase text-(--ink)";
const DASHED_LINK =
  "inline-flex min-h-11 items-center border-2 border-dashed border-(--line) px-3 text-xs font-bold text-(--ink)";
const TYPE_LABEL: Record<string, string> = { cash: "Efectivo", debit: "Débito", credit: "Crédito" };

async function AccountWindow() {
  const [profile, email] = await Promise.all([getProfile(), getUserEmail()]);
  const name = profile.display_name?.trim() || "Mi cuenta";
  return (
    <Window title="cuenta.usr">
      <div className="flex items-center gap-3">
        <span
          aria-hidden="true"
          className="flex size-12 shrink-0 items-center justify-center border-2 border-(--line) bg-(--accent) font-[family-name:var(--font-dotgothic16)] text-2xl text-(--on-accent)"
        >
          {name.charAt(0).toUpperCase()}
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="truncate text-[15px] font-bold">{name}</span>
          <span className="truncate text-xs text-(--muted)">{email ?? ""}</span>
        </span>
        <form action={signOut}>
          <button
            type="submit"
            className="min-h-11 cursor-pointer border-2 border-(--line) bg-(--surface) px-2.5 text-xs font-bold text-(--warn)"
          >
            SALIR
          </button>
        </form>
      </div>
    </Window>
  );
}

async function PreferencesWindows() {
  const profile = await getProfile();
  return (
    <>
      <AppearanceSettings
        theme={parseTheme(profile.theme)}
        defaultPeriod={profile.default_period === "mes" ? "mes" : "quincena"}
        privateOnOpen={profile.private_on_open}
      />
      <BudgetSetting
        key={profile.period_budget_cents ?? "none"}
        budgetCents={profile.period_budget_cents}
      />
    </>
  );
}

async function CategoriesWindow() {
  const categories = await listCategories();
  return (
    <Window title="rubros.txt" variant="secondary">
      <ul className="flex flex-wrap gap-1.5" aria-label="Rubros activos">
        {categories.map((c) => (
          <li
            key={c.id}
            className="flex h-8 items-center gap-1.5 border-2 border-(--line) px-2.5 text-xs font-semibold"
          >
            <Swatch index={c.color_index} />
            {c.name}
          </li>
        ))}
      </ul>
      <div className="mt-3">
        <Link href="/ajustes/rubros" className={DASHED_LINK}>
          + RUBRO · EDITAR RUBROS ›
        </Link>
      </div>
    </Window>
  );
}

async function AccountsWindow() {
  const [accounts, profile] = await Promise.all([listAccounts(), getProfile()]);
  return (
    <Window title="cuentas.dat" variant="secondary">
      <ul className="flex flex-col" aria-label="Cuentas activas">
        {accounts.map((a) => (
          <li
            key={a.id}
            className="flex min-h-9 items-center justify-between gap-2 border-b border-(--grid) text-sm last:border-b-0"
          >
            <span className="min-w-0 truncate font-semibold">
              {a.name}
              {a.id === profile.default_account_id ? " ★" : ""}
            </span>
            <span className="shrink-0 font-mono text-xs text-(--muted)">
              {TYPE_LABEL[a.type] ?? a.type}
            </span>
          </li>
        ))}
      </ul>
      <div className="mt-3">
        <Link href="/ajustes/cuentas" className={DASHED_LINK}>
          + CUENTA · EDITAR CUENTAS ›
        </Link>
      </div>
    </Window>
  );
}

function PaymentsWindow() {
  return (
    <Window title="pagos.dat" variant="secondary">
      <p className="mb-3 text-[13px] leading-snug">
        Sueldo, suscripciones y compras a meses sin intereses que se anotan solos o te avisan.
      </p>
      <Link href="/ajustes/pagos" className={DASHED_LINK}>
        + PAGO · EDITAR PAGOS PROGRAMADOS ›
      </Link>
    </Window>
  );
}

function Fallback({ title }: { title: string }) {
  return (
    <Window title={title} variant="secondary">
      <p className="text-sm text-(--muted)">Cargando…</p>
    </Window>
  );
}

export default function AjustesPage() {
  return (
    <>
      <SettingsHeader title="Ajustes" />
      <div className="flex flex-col gap-3">
        <Suspense fallback={<Fallback title="cuenta.usr" />}>
          <AccountWindow />
        </Suspense>
        <Suspense fallback={<Fallback title="apariencia.cfg" />}>
          <PreferencesWindows />
        </Suspense>
        <Suspense fallback={<Fallback title="rubros.txt" />}>
          <CategoriesWindow />
        </Suspense>
        <Suspense fallback={<Fallback title="cuentas.dat" />}>
          <AccountsWindow />
        </Suspense>
        <PaymentsWindow />
        <Window title="atajo_ios.lnk">
          <div className="flex flex-col gap-2">
            <p className="text-[13px] leading-snug">
              Token del Atajo de iOS para capturar con el Botón de Acción.
            </p>
            <p className="text-xs text-(--muted)">Configúralo en Ajustes › Atajo de iOS</p>
            <Link href="/ajustes/atajo" className={LINK_BUTTON}>
              Ver guía del Atajo
            </Link>
          </div>
        </Window>
      </div>
    </>
  );
}
