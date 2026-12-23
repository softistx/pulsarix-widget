import {
  ChipGroupField,
  EmailFormField,
  FormCell,
  TextareaFormField,
  TextFormField,
} from "@softistx/material/embed";
import {
  type Control,
  Controller,
  useController,
  useWatch,
} from "react-hook-form";
import type { Messages } from "../../../core/messages";
import type { FormField } from "../model/form";
import {
  DESCRIPTION_MAX,
  EMAIL_MAX,
  type ReportValues,
  TITLE_MAX,
} from "../model/validation";
import { CHOICE_TONES, IMPACT_ICONS, TYPE_ICONS } from "./choice-icons";

export const FORM_ID = "pulsarix-report-form";

export interface FieldsProps {
  messages: Messages;
  control: Control<ReportValues>;
}

/**
 * Single-choice and optional: compact chips on one row (they wrap on a phone), pressing the chosen one clears it.
 * The one-line meaning of each choice stays the chip's accessible description. A chip group spans
 * the full row of the form grid, so Type and Severity (shown for a bug only) never share a row with a single-line field.
 */
export function ChoiceChips({
  name,
  messages,
  control,
  className,
  onChoose,
  field: asked,
}: FieldsProps & {
  name: "type" | "impact";
  /** The project form's field: its label, help and subset of choices. */
  field?: FormField;
  className?: string;
  /** Called with the new value as it is chosen, before the form re-renders. */
  onChoose?: (value: string) => void;
}) {
  const labels: Record<string, string> = messages.choices[name];
  const hints: Record<string, string> = messages.choiceHints[name];
  const longs: Record<string, string> =
    name === "type" ? messages.choiceLong.type : {};
  const values = asked
    ? asked.choices.map((choice) => [choice.id, choice.label] as const)
    : Object.entries(labels);
  return (
    <FormCell span="full" className={className}>
      <Controller
        control={control}
        name={name}
        render={({ field, fieldState }) => (
          <ChipGroupField
            type="single"
            ref={field.ref}
            name={name}
            label={asked?.label ?? messages.fields[name]}
            helperText={fieldState.error?.message ?? asked?.help ?? undefined}
            error={!!fieldState.error}
            required={asked?.required}
            deselectable={!asked?.required}
            // Chips size to their label and wrap: no equal-width columns, so no label truncates.
            overflow="wrap"
            value={field.value || null}
            onValueChange={(value) => {
              field.onChange(value ?? "");
              onChoose?.(value ?? "");
            }}
            options={values.map(([value, label]) => ({
              value,
              label,
              description: longs[value]
                ? `${longs[value]}: ${hints[value]}`
                : hints[value],
              icon: TYPE_ICONS[value] ?? IMPACT_ICONS[value],
              tone: CHOICE_TONES[value],
            }))}
          />
        )}
      />
    </FormCell>
  );
}

/**
 * The report on one two-column grid: the title beside the optional e-mail (anonymous reporters), then the
 * optional type chips, the impact chips (a bug only) and the description (its label follows the type) on
 * full rows. Single-line fields pair with single-line fields only; everything long spans the row.
 */
export function ReportFields({
  messages,
  control,
  anonymous,
}: FieldsProps & { anonymous: boolean }) {
  const type = useWatch({ control, name: "type" });
  const { field: impact } = useController({ control, name: "impact" });
  // The impact only describes a problem: choosing another type drops it in the same event, so no frame shows it stale.
  const dropImpact = (chosen: string) => {
    if (chosen !== "bug" && impact.value) impact.onChange("");
  };
  const words =
    messages.fields.description[
      type === "bug" || type === "question" || type === "suggestion"
        ? type
        : "none"
    ];
  return (
    <>
      <FormCell span={anonymous ? undefined : "full"}>
        <TextFormField
          control={control}
          name="title"
          label={messages.fields.title}
          helperText={messages.fields.titleHint}
          maxLength={TITLE_MAX}
          autoComplete="off"
          required
        />
      </FormCell>
      {anonymous ? (
        <FormCell>
          <EmailFormField
            control={control}
            name="email"
            inputMode="email"
            label={messages.fields.email}
            helperText={messages.fields.emailHint}
            maxLength={EMAIL_MAX}
            autoComplete="email"
          />
        </FormCell>
      ) : null}
      {/* The choice comes first: it words the description. The impact row appears under the type for a
          bug only (it fades in, no focus move, none under reduced motion). */}
      <ChoiceChips
        name="type"
        messages={messages}
        control={control}
        onChoose={dropImpact}
      />
      {type === "bug" ? (
        <ChoiceChips
          name="impact"
          messages={messages}
          control={control}
          className="pulsarix-reveal"
        />
      ) : null}
      <FormCell span="full">
        <TextareaFormField
          control={control}
          name="description"
          label={words.label}
          helperText={words.hint}
          minRows={5}
          maxRows={10}
          maxLength={DESCRIPTION_MAX}
        />
      </FormCell>
    </>
  );
}

/** What is sent with a report, and the link to the integrator's privacy page. */
export function PrivacyNote({
  messages,
  privacyUrl,
  noAddress,
}: {
  messages: Messages;
  privacyUrl?: string | null;
  noAddress?: boolean;
}) {
  return (
    <>
      {noAddress ? messages.privacyNoAddress : messages.privacy}
      {privacyUrl ? (
        <>
          {" "}
          <a
            href={privacyUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-primary-text underline"
          >
            {messages.privacyLink}
          </a>
        </>
      ) : null}
    </>
  );
}
