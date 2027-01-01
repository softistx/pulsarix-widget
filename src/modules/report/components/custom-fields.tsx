import {
  AutocompleteFormField,
  ChipGroupField,
  EmailFormField,
  FormCell,
  FormGrid,
  FormSection,
  SelectFormField,
  TextareaFormField,
  TextFormField,
} from "@softistx/material/embed";
import type { ReactNode } from "react";
import { Controller, useWatch } from "react-hook-form";
import { ANSWER_MAX } from "../model/answers";
import { type ControlKind, controlFor } from "../model/controls";
import {
  type FormField,
  type FormGroup,
  type ProjectForm,
  shownGroups,
} from "../model/form";
import type { FormBlock } from "../model/items";
import { columnsOf, gridCells, widthRuns } from "../model/layout";
import {
  DESCRIPTION_MAX,
  EMAIL_MAX,
  type ReportValues,
  TITLE_MAX,
} from "../model/validation";
import { DateAnswer, NumberAnswer } from "./answer-fields";
import { ColumnGrid } from "./column-grid";
import { ChoiceChips, type FieldsProps } from "./fields";
import { Block } from "./form-block";

const optionsOf = (field: FormField) =>
  field.choices.map(({ id, label }) => ({ value: id, label }));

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
          options: optionsOf(asked),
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
    case "select":
      return (
        <SelectFormField
          {...shared}
          name={`answers.${field.id}`}
          options={optionsOf(field)}
        />
      );
    case "multiSelect":
      return (
        <AutocompleteFormField
          {...shared}
          mode="multiple"
          name={`answers.${field.id}`}
          options={optionsOf(field)}
        />
      );
    case "number":
      return <NumberAnswer field={field} control={control} />;
    case "date":
      return <DateAnswer field={field} control={control} />;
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

/** A group's questions and blocks: on the group's columns, or on the questions' widths without. */
function GroupBody({
  group,
  messages,
  control,
  attachments,
}: FieldsProps & { group: FormGroup; attachments: ReactNode }) {
  // Rows and cells hold only the fields that have a control.
  const draw = (field: FormField) => (
    <Field
      key={field.id}
      field={field}
      kind={controlFor(field) as ControlKind}
      messages={messages}
      control={control}
      attachments={attachments}
    />
  );
  const block = (drawn: FormBlock) => (
    <Block
      key={drawn.id}
      block={drawn}
      messages={messages}
      headingAs={group.title ? "h4" : "h3"}
    />
  );
  const columns = columnsOf(group);
  if (columns)
    return (
      <ColumnGrid columns={columns} cells={gridCells(group, columns)}>
        {(cell) => ("block" in cell ? block(cell.block) : draw(cell.field))}
      </ColumnGrid>
    );
  return widthRuns(group).map((run) => {
    if ("block" in run) return block(run.block);
    return run.rows.map(({ columns, cells }) => (
      <FormGrid key={cells[0]?.field.id} columns={columns}>
        {cells.map(({ field, span }) => {
          // These bring their own cell.
          const kind = controlFor(field) as ControlKind;
          if (["type", "impact", "attachments"].includes(kind))
            return draw(field);
          return (
            <FormCell key={field.id} span={span === 1 ? undefined : span}>
              {draw(field)}
            </FormCell>
          );
        })}
      </FormGrid>
    ));
  });
}

/** A project form's groups and fields, in order: each group a titled section. */
export function CustomFields({
  form,
  messages,
  control,
  anonymous,
  attachments,
  files,
}: FieldsProps & {
  form: ProjectForm;
  anonymous: boolean;
  /** The attachments control; null when the key or the page turned attachments off. */
  attachments: ReactNode;
  /** How many files are ready to send. */
  files: number;
}) {
  // Every value: a condition may read any question above the one it shows.
  const values = useWatch({ control }) as Partial<ReportValues>;
  const groups = shownGroups(form, {
    supplied: values.host,
    type: values.type ?? "",
    given: values,
    files,
    anonymous,
    attachments: !!attachments,
  });
  return groups.map((group) => (
    <FormSection
      key={group.id}
      title={group.title ?? ""}
      titleAs="h3"
      variant="heading"
      description={group.help ?? undefined}
      body="stack"
    >
      <GroupBody
        group={group}
        messages={messages}
        control={control}
        attachments={attachments}
      />
    </FormSection>
  ));
}
