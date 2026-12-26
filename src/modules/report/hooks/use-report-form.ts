import { useEffect, useLayoutEffect, useMemo } from "react";
import { useForm } from "react-hook-form";
import type { Messages } from "../../../core/messages";
import { keptAnswers, type ProjectForm } from "../model/form";
import { applyHost, type HostValues } from "../model/host-values";
import { type ReportValues, resolverFor } from "../model/validation";

/**
 * The report form. Its starting values are the kept draft, else the prefill; every keystroke
 * lands in the draft (the dialog's owner keeps it across a close), which the confirmation clears.
 */
export function useReportForm({
  messages,
  draft,
  prefill,
  projectForm,
  anonymous,
  attachments,
  files,
  host,
}: {
  messages: Messages;
  draft?: { current: ReportValues | null };
  prefill?: { email: string; title: string };
  /** The project's form once read; null for the built-in one. */
  projectForm: ProjectForm | null;
  anonymous: boolean;
  attachments: boolean;
  /** How many files are ready to send. */
  files: number;
  /** The host's values that fit the form, by field id. */
  host: HostValues;
}) {
  const resolver = useMemo(
    () =>
      resolverFor(
        messages.errors,
        projectForm
          ? { form: projectForm, anonymous, attachments, files }
          : null,
      ),
    [messages, projectForm, anonymous, attachments, files],
  );
  const form = useForm<ReportValues>({
    defaultValues: draft?.current ?? {
      title: prefill?.title ?? "",
      description: "",
      email: prefill?.email ?? "",
      type: "",
      impact: "",
    },
    resolver,
    // A project form focuses its first error in form order, not in the order fields registered.
    shouldFocusError: !projectForm,
  });
  const { watch, getValues, setValue } = form;
  // The form arrives after the first keystrokes, or newer than the draft: keep what still fits.
  // Layout effects, so the values are in place before the form is painted.
  useLayoutEffect(() => {
    if (!projectForm) return;
    const { answers, kinds, type, impact } = getValues();
    const kept = keptAnswers(projectForm, answers, kinds);
    setValue("answers", kept.answers);
    setValue("kinds", kept.kinds);
    for (const field of projectForm.groups.flatMap((group) => group.fields)) {
      if (field.source !== "type" && field.source !== "impact") continue;
      const value = field.source === "type" ? type : impact;
      if (value && !field.choices.some((choice) => choice.id === value))
        setValue(field.source, "");
    }
  }, [projectForm, getValues, setValue]);
  // After the effect above: the host's values go into what the form kept.
  useLayoutEffect(() => {
    if (!projectForm) return;
    const applied = applyHost(projectForm, getValues(), host, prefill);
    for (const { name, value } of applied.changes) setValue(name, value);
    setValue("host", applied.host);
  }, [projectForm, host, prefill, getValues, setValue]);
  useEffect(() => {
    if (!draft) return;
    const subscription = watch((values) => {
      draft.current = {
        title: values.title ?? "",
        description: values.description ?? "",
        email: values.email ?? "",
        type: values.type ?? "",
        impact: values.impact ?? "",
        answers: values.answers as ReportValues["answers"],
        kinds: values.kinds as ReportValues["kinds"],
        host: values.host as ReportValues["host"],
      };
    });
    return () => subscription.unsubscribe();
  }, [draft, watch]);
  return form;
}
