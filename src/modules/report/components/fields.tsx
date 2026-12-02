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
import { useHasIcons } from "../../../core/icon-sheets";
import type { Messages } from "../../../core/messages";
import {
  DESCRIPTION_MAX,
  EMAIL_MAX,
  type ReportValues,
  TITLE_MAX,
} from "../model/validation";
import { CHOICE_ICONS } from "./choice-icons";

export const FORM_ID = "pulsarix-report-form";

interface FieldsProps {
  messages: Messages;
  control: Control<ReportValues>;
}

/**
 * Single-choice and optional: compact chips on one row (they wrap on a phone), pressing the chosen one clears it.
 * The one-line meaning of each choice stays the chip's accessible description. A chip group spans
 * the full row of the form grid, so Type and Severity (shown for a bug only) never share a row with a single-line field.
 */
function ChoiceChips({
  name,
  messages,
  control,
  className,
  onChoose,
}: FieldsProps & {
  name: "type" | "impact";
  className?: string;
  /** Called with the new value as it is chosen, before the form re-renders. */
  onChoose?: (value: string) => void;
}) {
  const labels: Record<string, string> = messages.choices[name];
  const hints: Record<string, string> = messages.choiceHints[name];
  // No icon sheet: the chips carry no icon, so none reserves an empty slot.
  const icons = useHasIcons();
  return (
    <FormCell span="full" className={className}>
      <Controller
        control={control}
        name={name}
        render={({ field }) => (
          <ChipGroupField
            type="single"
            name={name}
            label={messages.fields[name]}
            deselectable
            value={field.value || null}
            onValueChange={(value) => {
              field.onChange(value ?? "");
              onChoose?.(value ?? "");
            }}
            options={Object.entries(labels).map(([value, label]) => ({
              value,
              label,
              description: hints[value],
              icon: icons ? CHOICE_ICONS[value] : undefined,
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
  privacyUrl,
}: FieldsProps & { anonymous: boolean; privacyUrl?: string | null }) {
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
        <>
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
          <FormCell span="full">
            <p className="text-muted-foreground text-xs">
              <PrivacyNote messages={messages} privacyUrl={privacyUrl} />
            </p>
          </FormCell>
        </>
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
          minRows={4}
          maxRows={10}
          maxLength={DESCRIPTION_MAX}
          required
        />
      </FormCell>
    </>
  );
}

/** What is sent with a report, and the link to the integrator's privacy page. */
export function PrivacyNote({
  messages,
  privacyUrl,
}: {
  messages: Messages;
  privacyUrl?: string | null;
}) {
  return (
    <>
      {messages.privacy}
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
