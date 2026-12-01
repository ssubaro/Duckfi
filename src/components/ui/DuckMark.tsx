// Pixel art de los mockups: "login" (LoginRetro, 20x29 a 5 px) e "icon" (Icono, 14x11 a 8 px).
// Los colores salen de variables CSS (--duck-*) definidas por tema en tokens.css:
// claro = contorno azul, oscuro = relleno lima. No hay prop de tema.

const LOGIN_ART = [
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

const ICON_ART = [
  "....XXXX......",
  "...XXXXXX.....",
  "...XXEXXX.....",
  "BBBXXXXXX.....",
  ".BBXXXXX......",
  "....XXXX....X.",
  "...XXXXXXXXXXX",
  "..XXXXWWWXXXXX",
  "..XXXXXWWWXXX.",
  "...XXXXXXXXX..",
  ".....BB..BB...",
];

const SPECS = {
  login: { art: LOGIN_ART, px: 5, prefix: "--duck-" },
  icon: { art: ICON_ART, px: 8, prefix: "--duck-icon-" },
} as const;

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
  size: "login" | "icon";
  className?: string;
}

export function DuckMark({ size, className }: DuckMarkProps) {
  const { art, px, prefix } = SPECS[size];
  const cols = art[0]?.length ?? 0;
  const rows = art.length;
  return (
    <svg
      role="img"
      aria-label="Pato de Duckfi"
      viewBox={`0 0 ${cols} ${rows}`}
      width={cols * px}
      height={rows * px}
      shapeRendering="crispEdges"
      className={className}
    >
      {runsOf(art).map((r) => (
        <rect
          key={`${r.y}-${r.x}`}
          x={r.x}
          y={r.y}
          width={r.w}
          height={1}
          fill={`var(${prefix}${r.ch.toLowerCase()})`}
        />
      ))}
    </svg>
  );
}
