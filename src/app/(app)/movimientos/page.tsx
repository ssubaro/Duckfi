import { Window } from "@/components/ui/Window";
import { ScreenHeader } from "../ScreenHeader";

// Provisional: la lista real de movimientos la construye una tarea posterior de F1.
export default function MovimientosPage() {
  return (
    <>
      <ScreenHeader title="Movimientos" />
      <Window title="movimientos.dat">
        <p className="text-sm">Aún no hay movimientos.</p>
      </Window>
    </>
  );
}
