import { tr } from "../i18n/index.tsx";

interface Props {
  name: string;
  label: string;
  isNew?: boolean; // una contraseña que se está eligiendo, no la que ya existe
  showHint?: boolean; // aclara el largo mínimo
}
export function PasswordField({ name, label, isNew, showHint }: Props) {
  return (
    <div className="field">
      <label htmlFor={"acc-" + name}>{label}</label>
      <input
        id={"acc-" + name}
        name={name}
        type="password"
        autoComplete={isNew ? "new-password" : "current-password"}
        required
        minLength={showHint ? 8 : undefined}
        placeholder={showHint ? tr("Al menos 8 caracteres") : undefined}
      />
    </div>
  );
}
