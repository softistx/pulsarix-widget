import type { ReactNode } from "react";
import type { Columns, GridCell } from "../model/layout";

// Temporary, until @softistx/material's FormGrid takes 1 and 4 columns and FormCell can open a new
// row: a local grid with FormGrid's gaps and breakpoints.
// The one-column class stops at the first breakpoint: the library's stylesheet, which comes later,
// repeats a bare `grid-cols-1` that would beat the container steps.
const GRID: Record<Columns, string> = {
  1: "grid-cols-1",
  2: "@max-[448px]:grid-cols-1 @min-[448px]:grid-cols-2",
  3: "@max-[448px]:grid-cols-1 @min-[448px]:grid-cols-2 @min-[672px]:grid-cols-3",
  4: "@max-[448px]:grid-cols-1 @min-[448px]:grid-cols-2 @min-[672px]:grid-cols-3 @min-[864px]:grid-cols-4",
};

// A span never asks for more columns than the container's width gives. The end alone is set, so
// that a new row's start holds.
const SPAN: Record<Columns, string> = {
  1: "",
  2: "@min-[448px]:[grid-column-end:span_2]",
  3: "@min-[448px]:[grid-column-end:span_2] @min-[672px]:[grid-column-end:span_3]",
  4: "@min-[448px]:[grid-column-end:span_2] @min-[672px]:[grid-column-end:span_3] @min-[864px]:[grid-column-end:span_4]",
};

const place = ({ span, newLine }: GridCell, columns: Columns) =>
  span === columns
    ? "col-span-full"
    : `${SPAN[span]}${newLine ? " col-start-1" : ""}`;

/** A group's cells on 1 column in a narrow container, then on up to `columns`, in reading order. */
export function ColumnGrid({
  columns,
  cells,
  children,
}: {
  columns: Columns;
  cells: GridCell[];
  children: (cell: GridCell) => ReactNode;
}) {
  return (
    <div className="@container w-full min-w-0">
      <div
        data-slot="column-grid"
        data-columns={columns}
        className={`grid min-w-0 items-start gap-x-4 gap-y-3 ${GRID[columns]}`}
      >
        {cells.map((cell) => (
          <div
            key={"field" in cell ? cell.field.id : cell.block.id}
            data-span={cell.span === columns ? "full" : cell.span}
            data-new-line={cell.newLine || undefined}
            className={`min-w-0 ${place(cell, columns)}`}
          >
            {children(cell)}
          </div>
        ))}
      </div>
    </div>
  );
}
