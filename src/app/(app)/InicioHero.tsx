import Link from "next/link";
import { formatMXN } from "@/lib/domain/money";
import type { PeriodType } from "@/lib/domain/period";

export type InicioHeroProps =
  | {
      kind: "current";
      /** null = sin presupuesto definido. */
      availableCents: number | null;
      daysLeft: number;
      hidden: boolean;
    }
  | {
      kind: "closed";
      /** Ingresos − gastos del periodo. */
      resultCents: number;
      periodsBack: number;
      type: PeriodType;
      hidden: boolean;
    };

const VALUE = "font-pixel text-[54px] leading-none";

/** Signed result: "+$2,100" / "−$500" (hidden: "+$■■■■"). */
function signedMXN(cents: number, hidden: boolean): string {
  const sign = cents < 0 ? "−" : "+";
  return `${sign}${formatMXN(Math.abs(cents), { hidden })}`;
}

/** Hero de Inicio (mockup DashRetro): Disponible hoy, o Resultado del periodo si está cerrado. */
export function InicioHero(props: InicioHeroProps) {
  const current = props.kind === "current";
  return (
    <div className={`flex flex-col gap-1.5 ${current ? "mt-2.5" : "mt-1"}`}>
      <p className="text-[15px] font-bold">
        {current ? "Disponible hoy" : "Resultado del periodo"}
      </p>
      {current ? (
        props.availableCents === null ? (
          <Link
            href="/ajustes#presupuesto"
            className="inline-flex min-h-11 items-center self-start text-[15px] font-bold text-(--accent) underline underline-offset-4"
          >
            Define tu presupuesto
          </Link>
        ) : (
          <p
            className={`${VALUE} ${props.availableCents < 0 ? "text-(--warn)" : "text-(--accent)"}`}
          >
            {formatMXN(props.availableCents, { hidden: props.hidden })}
          </p>
        )
      ) : (
        <p className={`${VALUE} ${props.resultCents < 0 ? "text-(--warn)" : "text-(--up)"}`}>
          {signedMXN(props.resultCents, props.hidden)}
        </p>
      )}
      <p className="text-xs text-(--muted)">
        {current
          ? `${props.daysLeft} ${props.daysLeft === 1 ? "día restante" : "días restantes"}`
          : `Cerrado · ${props.type === "mes" ? "mes" : "quincena"} ${props.periodsBack} atrás`}
      </p>
    </div>
  );
}
