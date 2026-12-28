import { IconCheck } from "@tabler/icons-react";
import { type ComponentProps, type ReactNode, useId } from "react";

export const buttonStyle = {
  main: "flex h-12 cursor-pointer items-center justify-center rounded-control bg-ink px-5 font-bold text-panel disabled:cursor-default disabled:opacity-50",
  outline:
    "flex h-12 cursor-pointer items-center justify-center rounded-control border-[1.5px] border-ink px-5 font-bold",
  danger:
    "flex h-12 cursor-pointer items-center justify-center rounded-control bg-danger px-5 font-bold text-panel disabled:cursor-default",
};

const boxStyle =
  "w-full rounded-control border-[1.5px] border-field bg-panel px-3.5 placeholder:text-ink-muted placeholder:opacity-100 disabled:bg-page aria-invalid:border-danger";

export function FieldError({
  id,
  children,
}: {
  id?: string;
  children?: string;
}) {
  return (
    children && (
      <p id={id} className="font-bold text-danger text-small">
        {children}
      </p>
    )
  );
}

function Labelled({
  label,
  error,
  children,
}: {
  label: string;
  error?: string;
  children: (props: {
    id: string;
    "aria-invalid"?: true;
    "aria-describedby"?: string;
  }) => ReactNode;
}) {
  const id = useId();
  const errorId = `${id}-error`;
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-1.5">
      <label htmlFor={id} className="font-bold text-small">
        {label}
      </label>
      {children({
        id,
        ...(error && { "aria-invalid": true, "aria-describedby": errorId }),
      })}
      <FieldError id={errorId}>{error}</FieldError>
    </div>
  );
}

export function TextField({
  label,
  error,
  ...input
}: ComponentProps<"input"> & { label: string; error?: string }) {
  return (
    <Labelled label={label} error={error}>
      {(props) => (
        <input
          autoComplete="off"
          {...input}
          {...props}
          className={`${boxStyle} h-[50px] file:h-full`}
        />
      )}
    </Labelled>
  );
}

export function TextArea({
  label,
  error,
  ...input
}: ComponentProps<"textarea"> & { label: string; error?: string }) {
  return (
    <Labelled label={label} error={error}>
      {(props) => (
        <textarea
          {...input}
          {...props}
          className={`${boxStyle} field-sizing-content min-h-24 py-3`}
        />
      )}
    </Labelled>
  );
}

export function SelectField({
  label,
  error,
  ...input
}: ComponentProps<"select"> & { label: string; error?: string }) {
  return (
    <Labelled label={label} error={error}>
      {(props) => (
        <select {...input} {...props} className={`${boxStyle} h-[50px]`} />
      )}
    </Labelled>
  );
}

export function Checkbox({
  label,
  ...input
}: ComponentProps<"input"> & { label: string }) {
  return (
    <label className="relative flex cursor-pointer items-center gap-2.5 self-start py-2.5">
      <input
        type="checkbox"
        {...input}
        className="peer size-6 shrink-0 appearance-none rounded-md border-[1.5px] border-field bg-panel checked:border-ink checked:bg-ink"
      />
      <IconCheck
        size={17}
        aria-hidden
        className="pointer-events-none absolute left-[3.5px] hidden text-panel peer-checked:block"
      />
      {label}
    </label>
  );
}

export function Choices<Value extends string>({
  legend,
  name,
  options,
  defaultValue,
  error,
  isSeparate,
  ...input
}: {
  legend: string;
  name: string;
  options: Partial<Record<Value, string>>;
  defaultValue?: Value;
  error?: string;
  isSeparate?: boolean;
} & Omit<ComponentProps<"input">, "defaultValue">) {
  return (
    <div className="flex flex-col items-start gap-1.5">
      <fieldset
        className={
          isSeparate
            ? "flex flex-wrap gap-2.5"
            : "flex flex-wrap overflow-clip rounded-control border border-ink bg-panel"
        }
      >
        <legend className="sr-only">{legend}</legend>
        {Object.entries<string | undefined>(options).map(([value, label]) => (
          <label
            key={value}
            className={`flex h-12 cursor-pointer items-center px-4 outline-ink -outline-offset-4 has-checked:bg-ink has-checked:font-bold has-checked:text-panel has-checked:outline-panel has-focus-visible:outline-2 has-disabled:cursor-default has-disabled:text-ink-muted ${isSeparate ? "rounded-control border-[1.5px] border-ink px-5 font-bold" : ""}`}
          >
            <input
              type="radio"
              name={name}
              value={value}
              defaultChecked={value === defaultValue}
              {...input}
              className="sr-only"
            />
            {label}
          </label>
        ))}
      </fieldset>
      <FieldError>{error}</FieldError>
    </div>
  );
}
