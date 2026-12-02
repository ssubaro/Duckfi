import type { goalChartGeometry } from "@/lib/domain/goals";

export type GoalChartGeometry = ReturnType<typeof goalChartGeometry>;

/**
 * Goal chart of metas.exe (MetasRetro): a 340x120 SVG stretched to the window width, the
 * history in --accent up to "today" and the dashed projection in --up (on time) or --warn
 * (late). Coordinates come from goalChartGeometry; nothing is computed here.
 */
export function GoalChart({
  geometry,
  tone,
  ariaLabel,
}: {
  geometry: GoalChartGeometry;
  tone: "up" | "warn";
  ariaLabel: string;
}) {
  const color = tone === "warn" ? "var(--warn)" : "var(--up)";
  const { hist, area, proj, nowX, dot } = geometry;
  return (
    <>
      <svg
        width="100%"
        height="120"
        viewBox="0 0 340 120"
        preserveAspectRatio="none"
        role="img"
        aria-label={ariaLabel}
        className="block"
      >
        <line
          x1="0"
          y1="14"
          x2="340"
          y2="14"
          stroke="var(--muted)"
          strokeWidth="1"
          strokeDasharray="3 4"
        />
        {hist && (
          <>
            <polygon points={area} fill="var(--accent)" fillOpacity="0.14" />
            <polyline
              data-line="hist"
              points={hist}
              fill="none"
              stroke="var(--accent)"
              strokeWidth="3"
              strokeLinejoin="round"
            />
          </>
        )}
        {proj && (
          <polyline
            data-line="proj"
            points={proj}
            fill="none"
            stroke={color}
            strokeWidth="3"
            strokeDasharray="6 5"
          />
        )}
        <line
          data-line="now"
          x1={nowX}
          y1="10"
          x2={nowX}
          y2="116"
          stroke="var(--line)"
          strokeWidth="1"
        />
        {dot && <rect x={dot.x} y={dot.y} width="8" height="8" fill={color} />}
      </svg>
      <div className="flex justify-between font-mono text-[10px] text-(--muted)">
        <span>{geometry.startLabel}</span>
        <span>HOY</span>
        <span>META {geometry.targetLabel}</span>
      </div>
    </>
  );
}
