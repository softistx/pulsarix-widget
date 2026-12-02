import {
  ChipGroupField,
  EmailFormField,
  FormCell,
  FormSection,
  TextareaFormField,
  TextFormField,
} from "@softistx/material/embed";
import { type ReactNode, type Ref, useEffect } from "react";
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
}: FieldsProps & { name: "type" | "impact"; className?: string }) {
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
            onValueChange={(value) => field.onChange(value ?? "")}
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

/** A titled section of the form; the rule above it separates it from the section before. */
export function Section({
  title,
  description,
  children,
  ...rest
}: {
  title?: string;
  description?: ReactNode;
  children: ReactNode;
  "data-testid"?: string;
  role?: string;
  tabIndex?: number;
  body?: "grid" | "stack";
  columns?: 1 | 2 | 3;
  className?: string;
  ref?: Ref<HTMLDivElement>;
}) {
  return (
    <FormSection
      {...rest}
      variant="heading"
      titleAs="h3"
      title={title ?? ""}
      description={description}
      separated={!!title}
    >
      {children}
    </FormSection>
  );
}

/** The report, in the order it is told: the title, the description and the optional type and (for a bug only) impact, then the attachments, then the e-mail. */
export function ReportFields({ messages, control }: FieldsProps) {
  const type = useWatch({ control, name: "type" });
  const { field: impact } = useController({ control, name: "impact" });
  // The impact only describes a problem: a type that is not a bug drops a stale value.
  useEffect(() => {
    if (type !== "bug" && impact.value) impact.onChange("");
  }, [type, impact.value, impact.onChange]);
  return (
    <Section title={messages.fields.details} columns={2}>
      {/* The title is the only single-line field of the section: the full row, like the description. */}
      <FormCell span="full">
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
      <FormCell span="full">
        <TextareaFormField
          control={control}
          name="description"
          label={messages.fields.description}
          helperText={messages.fields.descriptionHint}
          minRows={4}
          maxRows={10}
          maxLength={DESCRIPTION_MAX}
          required
        />
      </FormCell>
      {/* The optional type closes the section, one row of chips; the impact row appears under it
          for a bug only (it fades in, no focus move, none under reduced motion). */}
      <ChoiceChips name="type" messages={messages} control={control} />
      {type === "bug" ? (
        <ChoiceChips
          name="impact"
          messages={messages}
          control={control}
          className="pulsarix-reveal"
        />
      ) : null}
    </Section>
  );
}

/** The last section of an anonymous report: the optional e-mail, with its privacy line. */
export function ContactFields({
  messages,
  control,
  privacyUrl,
}: FieldsProps & { privacyUrl?: string | null }) {
  return (
    <Section
      title={messages.fields.contact}
      description={<PrivacyNote messages={messages} privacyUrl={privacyUrl} />}
      columns={2}
    >
      <FormCell span="full">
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
    </Section>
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
