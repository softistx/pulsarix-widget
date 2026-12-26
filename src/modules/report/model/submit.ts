import type { Locale, MetadataEntry, PageUrlOption } from "../../../config";
import { IntakeError } from "../../../core/api/api";
import type { Messages } from "../../../core/messages";
import { screenshotName } from "../../files/model/rules";
import { submitReport } from "../api";
import type { UploadOutcome } from "../components/confirmation";
import { type FieldName, placeRefusals } from "./answers";
import { type ProjectForm, sentFields, shownFields } from "./form";
import {
  buildInput,
  capturePagesOf,
  collectUploads,
  uploadAll,
  withForm,
} from "./send";
import type { SubmitDetail } from "./types";
import type { ReportValues } from "./validation";

/** What one submission needs from the flow: its settings, its attachments and where it reports. */
export interface SubmitContext {
  messages: Messages;
  locale: Locale;
  projectKey: string | null;
  apiBase: string | null;
  controls: boolean;
  overTotal: boolean;
  ready: { id: string; file: File; captured?: true; pageUrl?: string }[];
  pageUrl?: PageUrlOption;
  patch: (id: string, change: { progress: number }) => void;
  metadata?: MetadataEntry[];
  identity?: string | null;
  draft?: { current: ReportValues | null };
  minFillMs: number;
  retryDelayMs?: number;
  openedAt: number;
  honeypot: string;
  signal: AbortSignal;
  /** The project form on screen; absent or null for the built-in one. */
  form?: ProjectForm | null;
  /** Shows the API's refusal of one field under it. */
  setFieldError?: (name: FieldName, message: string) => void;
  setFailure: (failure: IntakeError | null) => void;
  setSent: (sent: { tracking: boolean; uploads: UploadOutcome[] }) => void;
  onSubmitted: (detail: SubmitDetail) => void;
  onError: (detail: { code: string }) => void;
}

/**
 * Sends the report, then puts each file to its ticket. A close before `submitReport` resolves
 * aborts it and emits nothing (the report may not exist). From then on the report is saved:
 * `pulsarix:submit` fires once even if the dialog closed during the PUTs (those read as not
 * uploaded); only the confirmation is skipped.
 */
export async function runSubmit(
  values: ReportValues,
  ctx: SubmitContext,
): Promise<void> {
  const { signal } = ctx;
  ctx.setFailure(null);
  const fail = (error: IntakeError) => {
    ctx.setFailure(error);
    ctx.onError({ code: error.code });
  };
  if (!ctx.projectKey || !ctx.apiBase)
    return fail(new IntakeError("config", "config"));
  const context = {
    type: values.type,
    anonymous: !ctx.identity,
    attachments: ctx.controls,
    supplied: values.host,
    given: values,
    files: ctx.ready.length,
  };
  const fields = ctx.form ? sentFields(ctx.form, context) : null;
  const files = fields?.find((field) => field.source === "attachments");
  // Files of a question no longer asked are not sent, whatever they weigh.
  if (ctx.overTotal && (!fields || files)) return;
  const wait = ctx.minFillMs - (Date.now() - ctx.openedAt);
  if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
  if (signal.aborted) return;
  const drawn = ctx.form ? shownFields(ctx.form, context) : [];
  if (files?.required && ctx.ready.length === 0)
    return ctx.setFailure(
      new IntakeError(
        "invalid",
        "files-required",
        undefined,
        ctx.messages.errors.filesRequired,
      ),
    );
  const { toSend, leftOut } = await collectUploads({
    controls: ctx.controls && (!fields || !!files),
    ready: ctx.ready,
    messages: ctx.messages,
  });
  const built = buildInput({
    values,
    locale: ctx.locale,
    metadata: ctx.metadata,
    honeypot: ctx.honeypot,
    filledInMs: Date.now() - ctx.openedAt,
    toSend,
    capturePages: capturePagesOf(ctx.ready, toSend),
    pageUrl: ctx.pageUrl,
  });
  const input =
    ctx.form && fields
      ? withForm(built, values, ctx.form.formVersionId, fields)
      : built;
  try {
    const report = await submitReport({
      apiBase: ctx.apiBase,
      publicKey: ctx.projectKey,
      input,
      identity: ctx.identity,
      signal,
    });
    const progress = (id: string, percent: number) =>
      ctx.patch(id, { progress: percent });
    for (const item of toSend) progress(item.id, 0);
    const results = await uploadAll({
      apiBase: ctx.apiBase,
      report,
      toSend,
      messages: ctx.messages,
      onProgress: progress,
      signal,
      retryDelayMs: ctx.retryDelayMs,
      privateUploads: ctx.pageUrl !== undefined,
    });
    const uploads = [...leftOut, ...results];
    // The report exists: the draft is spent, whether or not the dialog is still open.
    if (ctx.draft) ctx.draft.current = null;
    if (!signal.aborted) ctx.setSent({ tracking: report.tracking, uploads });
    ctx.onSubmitted({
      reportId: report.reportId,
      files: uploads.map(({ name, role, type, size, ok }) => ({
        name: role === "screenshot" ? screenshotName(type) : name,
        role,
        type,
        size,
        uploaded: ok,
      })),
    });
  } catch (error) {
    if (signal.aborted) return;
    if (!(error instanceof IntakeError))
      return fail(new IntakeError("unknown", "unknown"));
    if (!fields || !error.fields.length) return fail(error);
    const { placed, rest, supplied } = placeRefusals(
      error.fields,
      drawn,
      input.answers ?? [],
      fields.filter((field) => !drawn.some((one) => one.id === field.id)),
    );
    for (const { name, message } of placed) ctx.setFieldError?.(name, message);
    // What belongs to no field on screen is said in the alert; a value the site supplied is
    // named as such, since the reporter never saw it.
    const said = supplied[0]
      ? `${ctx.messages.errors.hostRefused} ${supplied[0]}`
      : placed.length
        ? undefined
        : rest[0];
    fail(
      said
        ? new IntakeError(error.kind, error.code, error.minutes, said)
        : error,
    );
  }
}
