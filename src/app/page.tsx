import { DuckMark } from "@/components/ui/DuckMark";
import { GlassNav, type GlassNavItem } from "@/components/ui/GlassNav";
import { IconButton } from "@/components/ui/IconButton";
import { PixelNumber } from "@/components/ui/PixelNumber";
import { Window } from "@/components/ui/Window";
import { VitrinaControls } from "./VitrinaControls";

// Vitrina temporal de los componentes base con datos ficticios (Task 4 de F1 la reemplaza).

const navItems: GlassNavItem[] = [
  { href: "/", label: "Inicio" },
  { href: "/movimientos", label: "Movs" },
  { href: "/habitos", label: "Hábitos" },
  { href: "/metas", label: "Metas" },
];
const fab: GlassNavItem = { href: "/movimientos/nuevo", label: "Nuevo movimiento" };

const summary = [
  { label: "Ingresos", cents: 1850000, tone: "up" as const, note: "▲ 4% vs quincena anterior" },
  { label: "Gastos", cents: 1236050, tone: "expense" as const, note: "▼ 2% vs quincena anterior" },
];

const budgets = [
  { category: "Comida", spent: 348000, limit: 400000, color: "var(--cat-0)" },
  { category: "Transporte", spent: 92000, limit: 150000, color: "var(--cat-2)" },
  { category: "Salidas", spent: 118000, limit: 100000, color: "var(--cat-5)" },
];

function budgetStatus(spent: number, limit: number): string {
  const pct = Math.round((spent / limit) * 100);
  if (pct > 100) return `${pct}% · excedido`;
  if (pct >= 80) return `${pct}% · cerca`;
  return `${pct}%`;
}

export default function Home() {
  return (
    <>
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-5 px-4 pt-6 pb-40">
        <header className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <DuckMark size="icon" className="h-auto w-10" />
            <h1 className="text-[26px] leading-tight font-bold">Inicio</h1>
          </div>
          <IconButton label="Ajustes" shape="square" href="/ajustes">
            <span aria-hidden="true" className="font-mono text-lg font-bold">
              ⋯
            </span>
          </IconButton>
        </header>

        <VitrinaControls />

        <section aria-labelledby="hero-label">
          <p id="hero-label" className="font-mono text-xs tracking-widest text-(--muted) uppercase">
            Disponible hoy
          </p>
          <PixelNumber cents={26750} size="hero" />
        </section>

        <Window title="resumen.dat">
          <dl className="grid grid-cols-2 gap-3">
            {summary.map((item) => (
              <div key={item.label}>
                <dt className="font-mono text-xs text-(--muted) uppercase">{item.label}</dt>
                <dd>
                  <PixelNumber cents={item.cents} tone={item.tone} />
                  <p className="text-xs text-(--muted)">{item.note}</p>
                </dd>
              </div>
            ))}
            <div>
              <dt className="font-mono text-xs text-(--muted) uppercase">Para metas</dt>
              <dd>
                <PixelNumber cents={300000} />
              </dd>
            </div>
            <div>
              <dt className="font-mono text-xs text-(--muted) uppercase">Modo privado</dt>
              <dd>
                <PixelNumber cents={300000} hidden />
              </dd>
            </div>
          </dl>
        </Window>

        <Window title="presupuestos.txt">
          <ul className="flex flex-col gap-2">
            {budgets.map((b) => (
              <li key={b.category} className="flex items-center gap-2 text-sm">
                <span
                  aria-hidden="true"
                  className="size-3 shrink-0 border border-(--line)"
                  style={{ background: b.color }}
                />
                <span className="flex-1">{b.category}</span>
                <span className="font-mono text-xs">{budgetStatus(b.spent, b.limit)}</span>
              </li>
            ))}
          </ul>
        </Window>

        <Window title="por_pagar · 7 días" variant="secondary" aside="$2,340">
          <p className="text-sm text-(--muted)">Renta · vence en 3 días</p>
        </Window>
      </main>
      <GlassNav items={navItems} fab={fab} />
    </>
  );
}
