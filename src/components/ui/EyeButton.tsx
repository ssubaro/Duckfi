import { togglePrivacy } from "@/app/prefs-actions";
import { IconButton } from "./IconButton";
import { EyeIcon, EyeOffIcon } from "./NavIcons";

/**
 * El ojo del encabezado: alterna el modo privado de la sesión. Es un <form> con la Server
 * Action para que el servidor vuelva a pintar sin montos (los ocultos nunca viajan al cliente).
 */
export function EyeButton({ hidden }: { hidden: boolean }) {
  return (
    <form action={togglePrivacy}>
      <IconButton
        type="submit"
        shape="round"
        pressed={!hidden}
        label={hidden ? "Mostrar montos" : "Ocultar montos"}
      >
        {hidden ? <EyeOffIcon /> : <EyeIcon />}
      </IconButton>
    </form>
  );
}
