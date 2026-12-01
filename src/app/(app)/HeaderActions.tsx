import { Suspense } from "react";
import { EyeButton } from "@/components/ui/EyeButton";
import { ThemeButton } from "@/components/ui/ThemeButton";
import { isPrivate } from "@/lib/data/prefs";

async function PrefsButtons() {
  const hidden = await isPrivate();
  return (
    <>
      <EyeButton hidden={hidden} />
      <ThemeButton />
    </>
  );
}

/** Ojo y tema del encabezado. El ojo depende de la cookie de la sesión: se lee por petición. */
export function HeaderActions() {
  return (
    <Suspense
      fallback={
        <>
          <span aria-hidden="true" className="size-11 shrink-0" />
          <span aria-hidden="true" className="size-11 shrink-0" />
        </>
      }
    >
      <PrefsButtons />
    </Suspense>
  );
}
