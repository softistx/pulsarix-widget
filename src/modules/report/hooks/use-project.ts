import { useEffect, useMemo, useRef, useState } from "react";
import type { HostFields, Locale } from "../../../config";
import { fetchWidgetForm, type WidgetProject } from "../api";
import { usableForm } from "../model/controls";
import type { ListedForm, ProjectForm } from "../model/form";
import { type HostValues, resolveHost } from "../model/host-values";

/** How long the form waits for the config before it settles on the built-in one. */
export const PROJECT_WAIT_MS = 2000;

/** No config: the built-in form, without a project name or attachments. */
const UNREAD: WidgetProject = {
  projectName: null,
  attachments: false,
  form: null,
};

/** What the dialog shows of the key. */
export interface ProjectView {
  loading: boolean;
  projectName: string | null;
  controls: boolean;
  /** The forms to choose from, when the key has several the widget can draw. */
  choices: ListedForm[] | null;
  /** The form shown; null for the built-in one, and while none is chosen. */
  form: ProjectForm | null;
  host: HostValues;
}

/**
 * The key's own config (`attachmentsEnabled`, the project's name, its form). Until it is read,
 * `loading` holds the form back; a failed read, or none after `PROJECT_WAIT_MS`, settles on the
 * built-in form for this opening, so a late answer never replaces what is on screen.
 * `project` is what the owner of the dialog already read (a switch of view remounts the flow).
 */
export function useProject({
  apiBase,
  projectKey,
  locale,
  project,
  attachments,
  fields,
  onProject,
  chosen,
}: {
  apiBase: string | null;
  projectKey: string | null;
  locale: Locale;
  project?: WidgetProject | null;
  attachments: boolean;
  fields?: HostFields;
  onProject?: (project: WidgetProject | null) => void;
  /** The id of the form chosen from the list. */
  chosen: string | null;
}): ProjectView {
  const [config, setConfig] = useState<WidgetProject | null>(project ?? null);
  const settled = useRef(!!project);
  useEffect(() => {
    // Once settled, this opening reads the config no more.
    if (!projectKey || !apiBase || settled.current) return;
    const controller = new AbortController();
    let late = false;
    const settle = (read: WidgetProject) => {
      settled.current = true;
      setConfig(read);
      onProject?.(read);
    };
    const timer = setTimeout(() => {
      late = true;
      settle(UNREAD);
    }, PROJECT_WAIT_MS);
    void fetchWidgetForm({
      apiBase,
      publicKey: projectKey,
      locale,
      signal: controller.signal,
    }).then((read) => {
      clearTimeout(timer);
      if (controller.signal.aborted) return;
      if (!late) settle(read ?? UNREAD);
      // Too late for the form on screen: a remount in this opening keeps the built-in one.
      else if (read) onProject?.({ ...read, form: null, forms: undefined });
    });
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [apiBase, projectKey, locale, onProject]);
  const controls = attachments && (config?.attachments ?? false);
  // The element reads its attributes on each render: equal values must stay one object.
  const given = JSON.stringify(fields ?? {});
  const listed = useMemo(() => {
    const forms = config?.forms ?? [];
    const values = JSON.parse(given) as HostFields;
    const drawable = forms.filter((form) =>
      usableForm(form, resolveHost(form, values, { warn: () => {} })),
    );
    // Every key some form takes: none of them is unknown to another.
    const keys = new Set(
      forms.flatMap((form) =>
        form.groups.flatMap((group) =>
          group.fields.flatMap((field) => field.hostKey ?? []),
        ),
      ),
    );
    return { several: forms.length > 1, drawable, keys };
  }, [config, given]);
  const choices = listed.drawable.length > 1 ? listed.drawable : null;
  const source = choices
    ? (choices.find((form) => form.id === chosen) ?? null)
    : listed.several
      ? (listed.drawable[0] ?? null)
      : (config?.form ?? null);
  const host = useMemo(
    () =>
      resolveHost(source, JSON.parse(given) as HostFields, {
        elsewhere: listed.keys,
      }),
    [source, given, listed],
  );
  const form = useMemo(() => usableForm(source, host), [source, host]);
  const loading = !!projectKey && !!apiBase && !config;
  return {
    loading,
    projectName: config?.projectName ?? null,
    controls,
    choices,
    form,
    host,
  };
}
