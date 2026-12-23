/** The report module's operations: `submitClientReport` and `widgetForm`. */

import { type FileTicket, publicCall } from "../../core/api/api";
import type {
  PersistedId,
  ReportImpact,
  ReportType,
  SubmitClientReportMutation,
  SubmitClientReportMutationVariables,
  WidgetFormQuery,
} from "../../core/api/public";
import type { ProjectForm } from "./model/form";

export type { ReportImpact, ReportType };

export type ReportInput = Omit<
  SubmitClientReportMutationVariables["input"],
  "locale" | "website"
> & {
  locale: string;
  website: string;
};

export type SubmittedReport = Omit<
  SubmitClientReportMutation["submitClientReport"],
  "files"
> & {
  /** One ticket per declared file; empty when none was declared. */
  files: FileTicket[];
};

export interface SubmitOptions {
  apiBase: string;
  publicKey: string;
  input: ReportInput;
  /** The host's identity token: the report is then the reporter's own, listed in My requests. */
  identity?: string | null;
  fetch?: typeof fetch;
  signal?: AbortSignal;
}

export async function submitReport({
  apiBase,
  publicKey,
  input,
  identity,
  fetch,
  signal,
}: SubmitOptions): Promise<SubmittedReport> {
  const { email, files, metadata, ...rest } = input;
  const report = await publicCall({
    apiBase,
    id: "submitClientReport",
    variables: {
      publicKey,
      input: {
        ...rest,
        ...(email ? { email } : {}),
        ...(files?.length ? { files } : {}),
        ...(metadata?.length ? { metadata } : {}),
      },
    },
    locale: input.locale,
    identity,
    fetch,
    signal,
  });
  return { ...report, files: report.files ?? [] };
}

export interface WidgetProject {
  /** The project's display name; null when the API did not give one. */
  projectName: string | null;
  /** Whether the key takes a screenshot and files (the key's `attachmentsEnabled`). */
  attachments: boolean;
  /** The project's published form; absent or null for the built-in one. */
  form?: ProjectForm | null;
}

/**
 * The public `widgetForm` operation: the project a key belongs to and its form. A read the
 * built-in form does without, so any
 * failure answers null: the built-in form, with no project name.
 */
export async function fetchWidgetForm({
  apiBase,
  publicKey,
  locale,
  fetch: doFetch = fetch,
  signal,
}: {
  apiBase: string;
  publicKey: string;
  locale: string;
  fetch?: typeof fetch;
  signal?: AbortSignal;
}): Promise<WidgetProject | null> {
  try {
    const id: PersistedId = "widgetForm";
    const response = await doFetch(
      `${apiBase.replace(/\/+$/, "")}/public/graphql`,
      {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "accept-language": locale,
        },
        body: JSON.stringify({ id, variables: { publicKey } }),
        credentials: "omit",
        // Only the origin in `Referer`: the API never needs the page's path.
        referrerPolicy: "origin",
        signal,
      },
    );
    if (!response.ok) return null;
    const body = (await response.json()) as {
      data?: { widgetForm?: Partial<WidgetFormQuery["widgetForm"]> };
    };
    const config = body.data?.widgetForm;
    if (!config) return null;
    const name =
      typeof config.projectName === "string" ? config.projectName.trim() : "";
    return {
      projectName: name ? name.slice(0, 120) : null,
      // Absent (an older API) counts as off: the widget then behaves as v1, with no file controls.
      attachments: config.attachments === true,
      form: Array.isArray(config.form?.groups) ? config.form : null,
    };
  } catch {
    return null;
  }
}
