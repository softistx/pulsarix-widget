import { useRef, useState } from "react";
import type { Entry } from "../../files/hooks/use-attachments";
import { useProject } from "../hooks/use-project";
import type { ReportFlowProps } from "../model/types";
import type { ReportValues } from "../model/validation";
import { FormFlow } from "./form-flow";
import { FormList } from "./form-list";

export {
  MIN_FILL_MS,
  type ReportFlowProps,
  type SubmitDetail,
} from "../model/types";

/** The kept value of `id`, made once. */
function keptFor<T>(map: Map<string, T>, id: string, make: () => T): T {
  const found = map.get(id) ?? make();
  map.set(id, found);
  return found;
}

/**
 * The dialog's content: the report form, then the confirmation; the key's list of forms first
 * when it has several. It lives inside the dialog's popup, so closing the dialog unmounts it and
 * the next opening starts blank (the typed text apart, which the owner of the dialog keeps).
 */
export function ReportFlow({
  attachments = true,
  fields,
  project,
  onProject,
  draft,
  drafts,
  ...props
}: ReportFlowProps) {
  const [chosen, setChosen] = useState<string | null>(null);
  // The form last left, whose row takes the focus back.
  const left = useRef<string | null>(null);
  const ownDrafts = useRef(new Map<string, { current: ReportValues | null }>());
  const files = useRef(new Map<string, { current: Entry[] }>());
  const view = useProject({
    apiBase: props.apiBase,
    projectKey: props.projectKey,
    locale: props.locale,
    project,
    attachments,
    fields,
    onProject,
    chosen,
  });

  if (view.choices && !view.form)
    return (
      <FormList
        messages={props.messages}
        projectName={view.projectName}
        forms={view.choices}
        focusId={left.current}
        onChoose={setChosen}
      />
    );
  const id = view.choices ? chosen : null;
  return (
    <FormFlow
      key={id ?? ""}
      {...props}
      view={view}
      draft={
        id
          ? keptFor(drafts ?? ownDrafts.current, id, () => ({ current: null }))
          : draft
      }
      keptFiles={
        id ? keptFor(files.current, id, () => ({ current: [] })) : undefined
      }
      onBack={
        id
          ? () => {
              left.current = id;
              setChosen(null);
            }
          : undefined
      }
    />
  );
}
