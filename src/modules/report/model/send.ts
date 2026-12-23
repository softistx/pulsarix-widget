import {
  METADATA_MAX_BYTES,
  METADATA_MAX_ENTRIES,
  METADATA_VALUE_MAX,
  type MetadataEntry,
  type PageUrlOption,
} from "../../../config";
import type { Messages } from "../../../core/messages";
import { fitScreenshot, screenshotName } from "../../files/model/rules";
import {
  type PutResult,
  putFile,
  type UploadFailure,
} from "../../files/model/upload";
import type { ReportInput, submitReport } from "../api";
import type { UploadOutcome } from "../components/confirmation";
import { sentAnswers } from "./answers";
import type { FormField } from "./form";
import type { ReportValues } from "./validation";

/** One file that goes up after the report: the screenshot or an attachment. */
export interface Upload {
  id: string;
  role: "screenshot" | "file";
  file: File;
  /** Taken with the capture button: its name and page key carry its position among captures. */
  capture?: boolean;
}

/**
 * What goes up besides the text. A screenshot too big for 5 MB is squeezed once, or left out
 * (`leftOut` says so in the confirmation).
 */
export async function collectUploads({
  controls,
  ready,
  messages,
}: {
  controls: boolean;
  /** Every ready attachment, in order. */
  ready: { id: string; file: File; captured?: true }[];
  messages: Messages;
}): Promise<{ toSend: Upload[]; leftOut: UploadOutcome[] }> {
  const toSend: Upload[] = [];
  const leftOut: UploadOutcome[] = [];
  if (!controls) return { toSend, leftOut };
  // The first capture goes up as the report's screenshot; the others, and the files, as files.
  const firstCapture = ready.find((entry) => entry.captured);
  for (const entry of ready) {
    if (!entry.captured) {
      toSend.push({ id: entry.id, role: "file", file: entry.file });
      continue;
    }
    const role = entry === firstCapture ? "screenshot" : "file";
    const fitted = await fitScreenshot(entry.file);
    if (fitted)
      toSend.push({ id: entry.id, role, file: fitted, capture: true });
    else
      leftOut.push({
        name: messages.files.screenshot,
        role,
        type: entry.file.type,
        size: entry.file.size,
        ok: false,
        reason: "size",
      });
  }
  return { toSend, leftOut };
}

/** The page of each capture that goes up, in order; "" for a capture with no page. */
export function capturePagesOf(
  ready: { id: string; captured?: true; pageUrl?: string }[],
  toSend: Upload[],
): string[] {
  const sent = new Set(toSend.map((item) => item.id));
  return ready
    .filter((entry) => entry.captured && sent.has(entry.id))
    .map((entry) => entry.pageUrl ?? "");
}

/**
 * The address to send for the page the widget runs on, read at each call. By default origin and
 * path only, since the query string and the fragment can carry a host page's tokens; with the
 * `pageUrl` option, what the host's function makes of it, or nothing (`false`, `undefined`, a
 * throw, any other value: never the real address instead). None from a `file://` page or a
 * sandboxed frame, whose origin is the string "null".
 */
export function pageOf(option?: PageUrlOption): string | undefined {
  if (location.origin === "null") return undefined;
  const address = (location.origin + location.pathname).slice(0, 2_048);
  if (option === undefined) return address;
  if (typeof option !== "function") return undefined;
  try {
    const chosen: unknown = option(new URL(address));
    if (typeof chosen !== "string") return undefined;
    return chosen.split(/[?#]/, 1)[0]?.slice(0, 2_048) || undefined;
  } catch {
    return undefined;
  }
}

const encoder = new TextEncoder();
const sizeOf = (e: MetadataEntry) =>
  encoder.encode(e.key).length + encoder.encode(e.value).length;

/**
 * The host's metadata with one `capture-N-page` entry per capture. The captures' entries are kept
 * and the host's are dropped from the end until the whole fits the API's limits (entries, bytes).
 */
function withCapturePages(
  host: MetadataEntry[],
  pages: string[],
): MetadataEntry[] {
  const own = pages.flatMap((value, index) =>
    value
      ? [
          {
            key: `capture-${index + 1}-page`,
            value: value.slice(0, METADATA_VALUE_MAX),
          },
        ]
      : [],
  );
  const room = (list: MetadataEntry[]) =>
    list.length + own.length <= METADATA_MAX_ENTRIES &&
    [...list, ...own].reduce((n, e) => n + sizeOf(e), 0) <= METADATA_MAX_BYTES;
  const kept = host.filter((entry) => !RESERVED_KEY.test(entry.key));
  while (kept.length && !room(kept)) kept.pop();
  return [...kept, ...own];
}

/** Keys the widget writes itself: a host's entry of the same shape is dropped. */
const RESERVED_KEY = /^capture-\d+-page$/;

/** A capture is `screenshot.png`, then `screenshot-2.png`…; a file keeps its own name. */
function nameOf(item: Upload, toSend: Upload[]): string {
  if (!item.capture) return item.file.name;
  const no = toSend.filter((u) => u.capture).indexOf(item) + 1;
  const base = screenshotName(item.file.type);
  return no > 1 ? base.replace(/(\.\w+)$/, `-${no}$1`) : base;
}

/** The API's input for a report: the typed values, the page, the honeypot and the file list. */
export function buildInput({
  values,
  locale,
  metadata,
  honeypot,
  filledInMs,
  toSend,
  capturePages = [],
  pageUrl,
}: {
  values: ReportValues;
  locale: ReportInput["locale"];
  metadata?: MetadataEntry[];
  honeypot: string;
  filledInMs: number;
  toSend: Upload[];
  /** The page of each capture, in order: the first is the report's page, each is also metadata. */
  capturePages?: string[];
  /** The `pageUrl` option. */
  pageUrl?: PageUrlOption;
}): ReportInput {
  // `false` (or anything but a function) also withholds a page recorded before it was set.
  const withheld = pageUrl !== undefined && typeof pageUrl !== "function";
  const pages = withheld ? [] : capturePages;
  const allMetadata = withCapturePages(metadata ?? [], pages);
  return {
    title: values.title.trim(),
    description: values.description.trim(),
    email: values.email.trim(),
    pageUrl: pages[0] || pageOf(pageUrl),
    locale,
    ...(values.type ? { type: values.type } : {}),
    // The impact describes a problem: never sent without the bug type, even a stale value.
    ...(values.type === "bug" && values.impact
      ? { impact: values.impact }
      : {}),
    website: honeypot,
    filledInMs,
    ...(allMetadata.length ? { metadata: allMetadata } : {}),
    files: toSend.map((item) => ({
      role: item.role,
      name: nameOf(item, toSend),
      type: item.file.type,
      size: item.file.size,
    })),
  };
}

/**
 * The input of a project form's report: its version and custom answers, and of the predefined
 * fields only those it showed.
 */
export function withForm(
  input: ReportInput,
  values: ReportValues,
  formVersionId: string,
  fields: FormField[],
): ReportInput {
  const shown = new Set<string>(fields.map((field) => field.source));
  const { type, impact, ...rest } = input;
  const answers = sentAnswers(fields, values.answers, values.host);
  return {
    ...rest,
    description: shown.has("description") ? input.description : "",
    email: shown.has("email") ? input.email : "",
    ...(shown.has("type") && type ? { type } : {}),
    // The form says which types ask the impact: not only a bug, as the built-in form does.
    ...(shown.has("impact") && values.impact ? { impact: values.impact } : {}),
    formVersionId,
    ...(answers.length ? { answers } : {}),
  };
}

/** Puts each file to its ticket, in parallel; a missing or mismatched ticket is "unknown". */
export function uploadAll({
  apiBase,
  report,
  toSend,
  messages,
  onProgress,
  signal,
  retryDelayMs,
  privateUploads,
}: {
  apiBase: string;
  report: Awaited<ReturnType<typeof submitReport>>;
  toSend: Upload[];
  messages: Messages;
  onProgress: (id: string, percent: number) => void;
  signal: AbortSignal;
  retryDelayMs?: number;
  privateUploads?: boolean;
}): Promise<UploadOutcome[]> {
  return Promise.all(
    toSend.map(async (item, index): Promise<UploadOutcome> => {
      const ticket = report.files[index];
      const done = (
        result: PutResult | { ok: false; reason: UploadFailure },
      ) => ({
        name:
          item.role === "screenshot"
            ? messages.files.screenshot
            : nameOf(item, toSend),
        role: item.role,
        type: item.file.type,
        size: item.file.size,
        ...result,
      });
      if (!ticket || ticket.role !== item.role)
        return done({ ok: false, reason: "unknown" });
      return done(
        await putFile({
          apiBase,
          privateUploads,
          slot: ticket.slot,
          ticket: ticket.ticket,
          file: item.file,
          onProgress: (percent) => onProgress(item.id, percent),
          signal,
          retryDelayMs,
        }),
      );
    }),
  );
}
