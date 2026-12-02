/** Engrane de Ajustes (decorativo: el IconButton aporta el nombre accesible). */
export function GearIcon({ size = 22 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M10 2h4l.6 2.9 2.1 1.2 2.8-1 2 3.4-2.2 1.9v2.4l2.2 1.9-2 3.4-2.8-1-2.1 1.2L14 22h-4l-.6-2.9-2.1-1.2-2.8 1-2-3.4 2.2-1.9v-2.4L2.5 9.3l2-3.4 2.8 1 2.1-1.2z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

const STROKE = {
  fill: "none",
  stroke: "currentColor",
  strokeWidth: "2.2",
  strokeLinejoin: "round",
  strokeLinecap: "round",
} as const;

/** Ojo abierto: montos visibles (decorativo). */
export function EyeIcon({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" {...STROKE} aria-hidden="true">
      <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

/** Ojo tachado: montos ocultos (decorativo). */
export function EyeOffIcon({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" {...STROKE} aria-hidden="true">
      <path d="M2 12s3.6-7 10-7c2 0 3.8.7 5.2 1.6M22 12s-3.6 7-10 7c-2 0-3.8-.7-5.2-1.6" />
      <path d="M9.9 14.1a3 3 0 0 1 4.2-4.2" />
      <path d="M3 21 21 3" />
    </svg>
  );
}

/** Sol: cambiar a modo claro (decorativo). */
export function SunIcon({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" {...STROKE} aria-hidden="true">
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8" />
    </svg>
  );
}

/** Luna: cambiar a modo oscuro (decorativo). */
export function MoonIcon({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" {...STROKE} aria-hidden="true">
      <path d="M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5a8.5 8.5 0 1 0 11 11z" />
    </svg>
  );
}
