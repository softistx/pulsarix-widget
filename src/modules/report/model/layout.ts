/** How a group's items sit on the grid: its own columns, or the fields' widths on an older form. */
import { type ControlKind, controlFor, isSingleLine } from "./controls";
import type { FormField, FormGroup, FormRow } from "./form";
import { packRows } from "./form";
import { type FormBlock, type FormItem, itemsOf } from "./items";

export type Columns = 1 | 2 | 3 | 4;

export type GridCell = FormItem & {
  /** The columns the cell takes when the grid has them all. */
  span: Columns;
  newLine: boolean;
};

const clamp = (value: number, max: number): Columns =>
  Math.min(Math.max(Math.trunc(value) || 1, 1), max) as Columns;

/** The columns of the group's grid; null for a group that keeps the fields' widths. */
export const columnsOf = ({ columns }: FormGroup): Columns | null =>
  columns ? clamp(columns, 4) : null;

/** A multi-choice shown as a select has a span too, as the API counts it. */
const takesSpan = (control: ControlKind) =>
  isSingleLine(control) || control === "multiSelect";

/** A block and a wide question take the whole row. */
export const gridCells = (group: FormGroup, columns: Columns): GridCell[] =>
  itemsOf(group).flatMap((item): GridCell[] => {
    if ("block" in item) return [{ ...item, span: columns, newLine: false }];
    const control = controlFor(item.field);
    if (!control) return [];
    return [
      takesSpan(control)
        ? {
            ...item,
            span: clamp(item.field.span ?? 1, columns),
            newLine: !!item.field.newLine,
          }
        : { ...item, span: columns, newLine: false },
    ];
  });

export type Run = { rows: FormRow[] } | { block: FormBlock };

/** The runs of questions between the blocks, each packed by the questions' widths. */
export function widthRuns(group: FormGroup): Run[] {
  const runs: Run[] = [];
  let fields: FormField[] = [];
  const flush = () => {
    if (fields.length) runs.push({ rows: packRows(fields) });
    fields = [];
  };
  for (const item of itemsOf(group)) {
    if ("field" in item) fields.push(item.field);
    else {
      flush();
      runs.push({ block: item.block });
    }
  }
  flush();
  return runs;
}
