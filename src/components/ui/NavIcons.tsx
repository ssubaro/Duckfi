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
