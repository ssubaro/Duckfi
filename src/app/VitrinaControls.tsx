"use client";

import { useState } from "react";
import { Segmented } from "@/components/ui/Segmented";
import { Toggle } from "@/components/ui/Toggle";

// Parte interactiva de la vitrina temporal (la reemplaza Task 4 de F1).

export function VitrinaControls() {
  const [period, setPeriod] = useState("quincena");
  const [priv, setPriv] = useState(false);
  return (
    <div className="flex flex-col items-start gap-2 [&>button]:w-full">
      <Segmented
        name="Periodo"
        options={[
          { value: "quincena", label: "Quincena" },
          { value: "mes", label: "Mes" },
        ]}
        value={period}
        onChange={setPeriod}
      />
      <Toggle
        checked={priv}
        onChange={setPriv}
        label="Modo privado"
        description="Oculta los montos en pantalla"
      />
    </div>
  );
}
