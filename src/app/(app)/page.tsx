import Link from "next/link";
import { Window } from "@/components/ui/Window";
import { ScreenHeader } from "./ScreenHeader";

const LINK =
  "inline-flex min-h-11 items-center border-2 border-(--line) bg-(--surface) px-3 font-mono text-xs font-bold uppercase";

export default function InicioPage() {
  return (
    <>
      <ScreenHeader title="Inicio" />
      <Window title="inicio.exe">
        <p className="text-sm">El tablero llega en la Fase 2</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Link href="/nuevo" className={LINK}>
            Nuevo movimiento
          </Link>
          <Link href="/movimientos" className={LINK}>
            Movimientos
          </Link>
        </div>
      </Window>
    </>
  );
}
