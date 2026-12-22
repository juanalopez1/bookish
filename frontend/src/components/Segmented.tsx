// Botones pegados para elegir una opción entre pocas.
import { type ReactNode, useId } from "react";
import { tr } from "../i18n/index.tsx";

export type Option<T extends string> = [value: T, label: ReactNode];

interface Props<T extends string> {
  name: string;
  value: T;
  options: Option<T>[];
  onChange: (value: T) => void;
  label?: string;
  labelledBy?: string;
}
export function Segmented<T extends string>({ name, value, options, onChange, label, labelledBy }: Props<T>) {
  const id = useId();
  return (
    <div
      className={"segmented" + (options.length === 3 ? " three" : "")}
      role="radiogroup"
      aria-label={label}
      aria-labelledby={labelledBy}
    >
      {options.map(([v, text]) => (
        <label key={v}>
          <input type="radio" name={name + id} value={v} checked={v === value} onChange={() => onChange(v)} />
          <span>{text}</span>
        </label>
      ))}
    </div>
  );
}

// El formato de una copia, en dos niveles: papel (que puede ser prestado) o digital (ebook o audiolibro).
export interface CopyFormat {
  digital: boolean;
  audio: boolean;
  borrowed: boolean;
}
export const formatOf = (f: CopyFormat) => (f.digital ? (f.audio ? "audio" : "ebook") : "paper");
export const ownershipOf = (f: CopyFormat) => (!f.digital && f.borrowed ? "borrowed" : "owned");
export function CopyFormatPicker({
  value,
  onChange,
  withLabels,
}: {
  value: CopyFormat;
  onChange: (value: CopyFormat) => void;
  withLabels?: boolean;
}) {
  const field = (label: string, control: ReactNode) =>
    withLabels ? (
      <div className="field">
        <label>{label}</label>
        {control}
      </div>
    ) : (
      control
    );
  return (
    <>
      {field(
        tr("Formato"),
        <Segmented
          name="format"
          label={tr("Formato")}
          value={value.digital ? "digital" : "paper"}
          options={[
            ["paper", tr("Papel")],
            ["digital", tr("Digital")],
          ]}
          onChange={(v) => onChange({ ...value, digital: v === "digital" })}
        />,
      )}
      <div className="dest-sub">
        {value.digital ? (
          field(
            tr("Tipo de digital"),
            <Segmented
              name="digital"
              label={tr("Tipo de digital")}
              value={value.audio ? "audio" : "ebook"}
              options={[
                ["ebook", tr("Ebook")],
                ["audio", tr("Audiolibro")],
              ]}
              onChange={(v) => onChange({ ...value, audio: v === "audio" })}
            />,
          )
        ) : (
          <label className="chk">
            <input
              type="checkbox"
              checked={value.borrowed}
              onChange={(e) => onChange({ ...value, borrowed: e.target.checked })}
            />{" "}
            {tr("Me lo prestaron")}
          </label>
        )}
      </div>
    </>
  );
}
