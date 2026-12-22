/**
 * The number and date answers. An answer is the typed text (a date as "2026-03-09"), while
 * material's fields hold a number and a `Date`: these convert between the two.
 */
import { DateField, NumberField } from "@softistx/material/embed";
import { useMemo } from "react";
import { Controller } from "react-hook-form";
import { dayOf, dayText, toNumber } from "../model/answers";
import type { FormField } from "../model/form";
import type { FieldsProps } from "./fields";

type AnswerProps = Pick<FieldsProps, "control"> & { field: FormField };

export function NumberAnswer({ field: asked, control }: AnswerProps) {
  return (
    <Controller
      control={control}
      name={`answers.${asked.id}`}
      render={({ field, fieldState }) => {
        const text = typeof field.value === "string" ? field.value : "";
        const value = text.trim() ? toNumber(text) : Number.NaN;
        return (
          <NumberField
            ref={field.ref}
            name={field.name}
            label={asked.label}
            helperText={fieldState.error?.message ?? asked.help ?? undefined}
            error={!!fieldState.error}
            required={asked.required}
            value={Number.isFinite(value) ? value : null}
            onChange={(next) =>
              field.onChange(next === null ? "" : String(next))
            }
            onBlur={field.onBlur}
          />
        );
      }}
    />
  );
}

/** The date field takes no `ref`: the form focuses a refused date through its first segment. */
const FOCUSABLE = '[role="spinbutton"], input, button';

function DayField({
  text,
  onText,
  ...props
}: Omit<Parameters<typeof DateField>[0], "value" | "onValueChange"> & {
  text: string;
  onText: (text: string) => void;
}) {
  const value = useMemo(() => dayOf(text), [text]);
  return (
    <DateField
      {...props}
      value={value}
      onValueChange={(next) => onText(dayText(next))}
    />
  );
}

export function DateAnswer({ field: asked, control }: AnswerProps) {
  return (
    <Controller
      control={control}
      name={`answers.${asked.id}`}
      render={({ field, fieldState }) => (
        <div
          ref={(node) => {
            if (node)
              field.ref({
                focus: () =>
                  node.querySelector<HTMLElement>(FOCUSABLE)?.focus(),
              });
          }}
        >
          <DayField
            name={field.name}
            label={asked.label}
            helperText={fieldState.error?.message ?? asked.help ?? undefined}
            error={!!fieldState.error}
            required={asked.required}
            text={typeof field.value === "string" ? field.value : ""}
            onText={field.onChange}
          />
        </div>
      )}
    />
  );
}
