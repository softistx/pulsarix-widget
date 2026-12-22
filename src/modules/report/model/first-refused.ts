import type { FieldErrors } from "react-hook-form";
import { type FieldName, fieldName } from "./answers";
import type { FormField } from "./form";
import type { ReportValues } from "./validation";

/** The first field on screen that was refused. */
export function firstRefused(
  fields: FormField[],
  errors: FieldErrors<ReportValues>,
): FieldName | null {
  for (const field of fields) {
    const found =
      field.source === "custom"
        ? errors.answers?.[field.id]
        : field.source !== "attachments" && errors[field.source];
    if (found) return fieldName(field);
  }
  return null;
}
