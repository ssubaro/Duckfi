import { Window } from "@/components/ui/Window";
import { SettingsHeader } from "../../ajustes/SettingsHeader";
import { createGoal } from "../actions";
import { GoalForm } from "../GoalForm";

export default function NuevaMetaPage() {
  return (
    <>
      <SettingsHeader title="Nueva meta" backHref="/metas" backLabel="Volver a Metas" />
      <Window title="meta.cfg" variant="secondary" collapsible={false}>
        <GoalForm action={createGoal} />
      </Window>
    </>
  );
}
