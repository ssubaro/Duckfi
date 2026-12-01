// Pato oficial de pixel art (LoginRetro, 20x29). Los colores salen de variables CSS (--duck-*)
// definidas por tema en tokens.css: claro = solo contorno azul, oscuro = relleno amarillo.
// No hay prop de tema.

const ART = [
  ".....KKKKK..........",
  "....KWWWWGK.........",
  "...KWRRRGWRK........",
  "...KCCCCCCRK........",
  "...KWWWWWCCK........",
  "...KWWWWKWKCK.......",
  "...KOOWWKWKCCK......",
  "..KOOOOWWWKCCK......",
  ".KOOOOOWWWKKK.......",
  "..KKKWWWWK..........",
  ".....KWWWK..........",
  ".....KWWWK..........",
  ".....KWWWK..........",
  "....KWWWWK..........",
  "...KWWWWWWK.....KK..",
  "..KWWWWWWWWKK.KKGK..",
  ".KWWWWWWWWWWWKKGGK..",
  ".KWWWWWWWWWWWWWKKWKK",
  "KWWWWWWWWWWWWWWWWKGK",
  "KWWWWWWWWWWWWWWWGKGK",
  "KWWWWWWWWWWWWWWWKGK.",
  "KKWWWWWWWWWWWWWWWKK.",
  ".KGWWWWWWWWWWWWWWWK.",
  "..KGKWWWWWWWGKGGKK..",
  "...KKKGGGGGGKKKK....",
  ".....KOKKKKKOK......",
  ".....KOK...KOK......",
  ".....KOK...KOK......",
  "....KOOK..KOOK......",
];

interface Run {
  x: number;
  y: number;
  w: number;
  ch: string;
}

/** Horizontal runs of the same letter, so the SVG has far fewer rects than pixels. */
function runsOf(art: readonly string[]): Run[] {
  const runs: Run[] = [];
  art.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      const ch = row.charAt(x);
      let end = x;
      while (end + 1 < row.length && row.charAt(end + 1) === ch) end++;
      if (ch !== ".") runs.push({ x, y, w: end - x + 1, ch });
      x = end + 1;
    }
  });
  return runs;
}

export interface DuckMarkProps {
  /** Lado de cada celda en px. */
  cell?: number;
  className?: string;
}

export function DuckMark({ cell = 5, className }: DuckMarkProps) {
  const cols = ART[0]?.length ?? 0;
  const rows = ART.length;
  const w = cols * cell;
  const h = rows * cell;
  return (
    <svg
      role="img"
      aria-label="Pato de Duckfi"
      viewBox={`0 0 ${w} ${h}`}
      width={w}
      height={h}
      shapeRendering="crispEdges"
      className={className}
    >
      {runsOf(ART).map((r) => (
        <rect
          key={`${r.y}-${r.x}`}
          x={r.x * cell}
          y={r.y * cell}
          width={r.w * cell}
          height={cell}
          fill={`var(--duck-${r.ch.toLowerCase()})`}
        />
      ))}
    </svg>
  );
}
