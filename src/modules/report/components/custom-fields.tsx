import {
  ChipGroupField,
  EmailFormField,
  FormCell,
  FormSection,
  TextareaFormField,
  TextFormField,
} from "@softistx/material/embed";
import type { ReactNode } from "react";
import { Controller, useWatch } from "react-hook-form";
import { ANSWER_MAX } from "../model/answers";
import { type ControlKind, controlFor } from "../model/controls";
import {
  type FormField,
  fullRow,
  type ProjectForm,
  shownGroups,
} from "../model/form";
import { DESCRIPTION_MAX, EMAIL_MAX, TITLE_MAX } from "../model/validation";
import { ChoiceChips, type FieldsProps } from "./fields";

/** A custom single or multiple choice of a few options. */
function Choices({
  field: asked,
  control,
  multiple,
}: Pick<FieldsProps, "control"> & { field: FormField; multiple: boolean }) {
  return (
    <Controller
      control={control}
      name={`answers.${asked.id}`}
      render={({ field, fieldState }) => {
        const shared = {
          ref: field.ref,
          name: field.name,
          label: asked.label,
          helperText: fieldState.error?.message ?? asked.help ?? undefined,
          error: !!fieldState.error,
          required: asked.required,
          overflow: "wrap" as const,
          options: asked.choices.map(({ id, label }) => ({ value: id, label })),
        };
        return multiple ? (
          <ChipGroupField
            {...shared}
            type="multiple"
            value={Array.isArray(field.value) ? field.value : []}
            onValueChange={field.onChange}
          />
        ) : (
          <ChipGroupField
            {...shared}
            type="single"
            deselectable={!asked.required}
            value={typeof field.value === "string" ? field.value || null : null}
            onValueChange={(value) => field.onChange(value ?? "")}
          />
        );
      }}
    />
  );
}

function Field({
  field,
  kind,
  messages,
  control,
  attachments,
}: FieldsProps & {
  field: FormField;
  kind: ControlKind;
  attachments: ReactNode;
}) {
  const shared = {
    control,
    label: field.label,
    helperText: field.help ?? undefined,
    required: field.required,
  };
  switch (kind) {
    case "title":
      return (
        <TextFormField
          {...shared}
          name="title"
          maxLength={TITLE_MAX}
          autoComplete="off"
        />
      );
    case "email":
      return (
        <EmailFormField
          {...shared}
          name="email"
          inputMode="email"
          maxLength={EMAIL_MAX}
          autoComplete="email"
        />
      );
    case "description":
      return (
        <TextareaFormField
          {...shared}
          name="description"
          minRows={5}
          maxRows={10}
          maxLength={DESCRIPTION_MAX}
        />
      );
    case "text":
      return (
        <TextFormField
          {...shared}
          name={`answers.${field.id}`}
          maxLength={ANSWER_MAX}
          autoComplete="off"
        />
      );
    case "textarea":
      return (
        <TextareaFormField
          {...shared}
          name={`answers.${field.id}`}
          minRows={3}
          maxRows={8}
          maxLength={ANSWER_MAX}
        />
      );
    case "chips":
    case "multiChips":
      return (
        <Choices
          field={field}
          control={control}
          multiple={kind === "multiChips"}
        />
      );
    case "attachments":
      return attachments;
    default:
      // `type` and `impact` bring their own cell (`ChoiceChips`).
      return (
        <ChoiceChips
          name={kind}
          field={field}
          messages={messages}
          control={control}
        />
      );
  }
}

/** A project form's groups and fields, in order, each group a titled section of the form grid. */
export function CustomFields({
  form,
  messages,
  control,
  anonymous,
  attachments,
}: FieldsProps & {
  form: ProjectForm;
  anonymous: boolean;
  /** The attachments control; null when the key or the page turned attachments off. */
  attachments: ReactNode;
}) {
  const type = useWatch({ control, name: "type" });
  const supplied = useWatch({ control, name: "host" });
  const groups = shownGroups(form, {
    supplied,
    type,
    anonymous,
    attachments: !!attachments,
  });
  return groups.map((group) => {
    const full = fullRow(group.fields);
    return (
      <FormSection
        key={group.id}
        title={group.title ?? ""}
        titleAs="h3"
        variant="heading"
        description={group.help ?? undefined}
      >
        {group.fields.map((field) => {
          const kind = controlFor(field);
          if (!kind) return null;
          const drawn = (
            <Field
              key={field.id}
              field={field}
              kind={kind}
              messages={messages}
              control={control}
              attachments={attachments}
            />
          );
          // These bring their own cell.
          if (["type", "impact", "attachments"].includes(kind)) return drawn;
          return (
            <FormCell
              key={field.id}
              span={full.has(field.id) ? "full" : undefined}
            >
              {drawn}
            </FormCell>
          );
        })}
      </FormSection>
    );
  });
}
