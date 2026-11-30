import { GlassNav, type GlassNavItem } from "@/components/ui/GlassNav";
import { PixelNumber } from "@/components/ui/PixelNumber";
import { Window } from "@/components/ui/Window";

// Vitrina temporal (F0) de los componentes base con datos ficticios.

function Icon({ d }: { d: string }) {
  return (
    <svg
      viewBox="0 0 20 20"
      width="20"
      height="20"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
    >
      <path d={d} strokeLinecap="square" />
    </svg>
  );
}

const navItems: GlassNavItem[] = [
  { href: "/", label: "Inicio", icon: <Icon d="M3 9 10 3l7 6v8H3z" /> },
  { href: "/movimientos", label: "Movimientos", icon: <Icon d="M3 6h14M3 10h14M3 14h9" /> },
  { href: "/habitos", label: "Hábitos", icon: <Icon d="M4 10l4 4 8-9" /> },
  { href: "/metas", label: "Metas", icon: <Icon d="M10 3v14M4 17h12M10 4l6 3-6 3" /> },
  {
    href: "/ajustes",
    label: "Ajustes",
    icon: <Icon d="M10 7a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM10 1v3M10 16v3M1 10h3M16 10h3" />,
  },
];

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
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-5 px-4 pt-6 pb-32">
        <header>
          <h1 className="font-mono text-sm font-bold tracking-widest uppercase">Duckfi</h1>
          <p className="text-sm text-(--muted)">Vitrina de componentes · datos ficticios</p>
        </header>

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

        <Window title="rubros.cfg">
          <ul className="grid grid-cols-3 gap-2 text-xs">
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <li key={i} className="flex items-center gap-1.5">
                <span
                  aria-hidden="true"
                  className="size-4 shrink-0 border border-(--line)"
                  style={{ background: `var(--cat-${i})` }}
                />
                <span className="font-mono">cat-{i}</span>
              </li>
            ))}
          </ul>
        </Window>
      </main>
      <GlassNav items={navItems} />
    </>
  );
}
