import { DialogBody, ListRow } from "@softistx/material/embed";
import { useEffect, useRef } from "react";
import { inlineGlyph } from "../../../core/glyphs";
import type { Messages } from "../../../core/messages";
import type { ListedForm } from "../model/form";
import { FormHeader } from "./form-frame";

/** The key's forms, one row each: the first view when there are several. */
export function FormList({
  messages,
  projectName,
  forms,
  focusId,
  onChoose,
}: {
  messages: Messages;
  projectName: string | null;
  forms: ListedForm[];
  /** The form the reporter came back from. */
  focusId: string | null;
  onChoose: (id: string) => void;
}) {
  const title = useRef<HTMLHeadingElement>(null);
  const back = useRef<HTMLButtonElement>(null);
  useEffect(() => (back.current ?? title.current)?.focus(), []);
  return (
    <>
      <FormHeader
        messages={messages}
        projectName={projectName}
        intro={messages.chooseForm}
        titleRef={title}
      />
      <DialogBody role="region" aria-label={messages.title}>
        <ul className="m-0 grid list-none grid-cols-[minmax(0,1fr)] gap-3 p-0">
          {forms.map((form) => (
            <li key={form.id}>
              <button
                type="button"
                ref={form.id === focusId ? back : undefined}
                onClick={() => onChoose(form.id)}
                className="relative block min-h-11 w-full min-w-0 cursor-pointer overflow-hidden rounded-2xl bg-card text-start outline-none before:pointer-events-none before:absolute before:inset-0 before:bg-foreground before:opacity-0 before:transition-opacity hover:before:opacity-[0.06] focus-visible:ring-2 focus-visible:ring-ring active:before:opacity-10"
              >
                <ListRow
                  title={form.title}
                  meta={form.intro || undefined}
                  badge={inlineGlyph("chevron-left", "size-4 rotate-180")}
                />
              </button>
            </li>
          ))}
        </ul>
      </DialogBody>
    </>
  );
}
