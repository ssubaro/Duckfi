import { publicEnv, type PublicEnv } from "@/lib/env";

export interface EnvBadgeProps {
  /** Defaults to NEXT_PUBLIC_APP_ENV; injectable for tests. */
  env?: PublicEnv["NEXT_PUBLIC_APP_ENV"];
}

/** Marks non-production environments ("QA" / "LOCAL"). Renders nothing in prod. */
export function EnvBadge({ env = publicEnv.NEXT_PUBLIC_APP_ENV }: EnvBadgeProps) {
  if (env === "prod") return null;

  const label = env.toUpperCase();
  return (
    <div
      title={`Ambiente ${label}`}
      className="pointer-events-none fixed top-[calc(env(safe-area-inset-top)+0.25rem)] right-[calc(env(safe-area-inset-right)+0.5rem)] z-50 border-2 border-(--line) bg-(--warn) px-1.5 font-mono text-xs font-bold tracking-widest text-(--bg)"
    >
      {label}
    </div>
  );
}
