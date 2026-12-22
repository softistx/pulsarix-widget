import { useEffect, useMemo, useState } from "react";
import type { Locale } from "../../../config";
import { fetchWidgetForm, type WidgetProject } from "../api";
import { usableForm } from "../model/controls";
import type { ProjectForm } from "../model/form";

/**
 * The key's own config (`attachmentsEnabled`, the project's name): unknown counts as off, so
 * the controls never flash. They show once the config says so; an API that does not send it,
 * or a failed config read, leaves them off (v1 behaviour, see `fetchWidgetForm`).
 * `project` is what the owner of the dialog already read (a switch of view remounts the flow).
 */
export function useProject({
  apiBase,
  projectKey,
  locale,
  project,
  attachments,
  onProject,
}: {
  apiBase: string | null;
  projectKey: string | null;
  locale: Locale;
  project?: WidgetProject | null;
  attachments: boolean;
  onProject?: (project: WidgetProject | null) => void;
}): {
  projectName: string | null;
  controls: boolean;
  form: ProjectForm | null;
} {
  const [own, setOwn] = useState<{
    read: boolean;
    config: WidgetProject | null;
  }>({
    read: project !== undefined && project !== null,
    config: project ?? null,
  });
  const controls = attachments && (own.config?.attachments ?? false);
  useEffect(() => {
    if (!projectKey || !apiBase || own.read) return;
    const controller = new AbortController();
    void fetchWidgetForm({
      apiBase,
      publicKey: projectKey,
      locale,
      signal: controller.signal,
    }).then((config) => {
      if (controller.signal.aborted) return;
      setOwn({ read: true, config });
      onProject?.(config);
    });
    return () => controller.abort();
  }, [apiBase, projectKey, locale, own.read, onProject]);
  const form = useMemo(
    () => usableForm(own.config?.form ?? null),
    [own.config],
  );
  return { projectName: own.config?.projectName ?? null, controls, form };
}
