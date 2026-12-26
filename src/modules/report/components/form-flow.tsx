import { useEffect, useRef, useState } from "react";
import { useWatch } from "react-hook-form";
import type { IntakeError } from "../../../core/api/api";
import { type Entry, useAttachments } from "../../files/hooks/use-attachments";
import { MAX_TOTAL_BYTES, screenshotName } from "../../files/model/rules";
import { EditorHost } from "../../screenshot/components/editor-host";
import { usePane } from "../../screenshot/hooks/use-pane";
import type { ProjectView } from "../hooks/use-project";
import { useReportForm } from "../hooks/use-report-form";
import { firstRefused } from "../model/first-refused";
import { shownFields } from "../model/form";
import { pageOf } from "../model/send";
import { runSubmit } from "../model/submit";
import { MIN_FILL_MS, type ReportFlowProps } from "../model/types";
import type { ReportValues } from "../model/validation";
import { AttachmentsControl } from "./attachments";
import { Confirmation, type UploadOutcome } from "./confirmation";
import { Form } from "./form";

export type FormFlowProps = Omit<
  ReportFlowProps,
  "attachments" | "fields" | "project" | "onProject" | "drafts"
> & {
  /** What the dialog read of the key, for the form shown. */
  view: ProjectView;
  /** The chosen files, kept while the reporter looks at the list. */
  keptFiles?: { current: Entry[] };
  /** Back to the list of forms; absent when the key has one. */
  onBack?: () => void;
};

/** One form, then its confirmation. */
export function FormFlow({
  messages,
  locale,
  projectKey,
  apiBase,
  onSubmitted,
  onError,
  onClose,
  onEditing,
  onDone,
  onRequests,
  minFillMs = MIN_FILL_MS,
  maskText = false,
  retryDelayMs,
  prefill,
  metadata,
  privacyUrl,
  pageUrl,
  draft,
  identity,
  view,
  keptFiles,
  onBack,
}: FormFlowProps) {
  const openedAt = useRef(Date.now());
  const honeypot = useRef<HTMLInputElement>(null);
  const done = useRef<HTMLDivElement>(null);
  const alertBox = useRef<HTMLDivElement>(null);
  const aborted = useRef(new AbortController());
  // Closing the dialog unmounts this: nothing is sent, and nothing is reported, after it.
  useEffect(() => {
    const controller = new AbortController();
    aborted.current = controller;
    return () => controller.abort();
  }, []);
  const [failure, setFailure] = useState<IntakeError | null>(null);
  const { loading, projectName, controls, form, host } = view;
  const [sent, setSent] = useState<{
    tracking: boolean;
    uploads: UploadOutcome[];
  } | null>(null);
  const files = useAttachments(messages.files, keptFiles);
  const title = useRef<HTMLHeadingElement>(null);
  // Reached from the list: its title takes the focus.
  useEffect(() => title.current?.focus(), []);
  const pane = usePane(messages, maskText, onEditing);
  // Captures and files are one list, each removable; every image can be edited again.
  const items: Entry[] = files.entries;
  const readyBytes = files.ready.reduce((sum, e) => sum + e.file.size, 0);

  // A failure shows in the scrolling body, above the sticky footer on a phone.
  useEffect(() => {
    if (failure) alertBox.current?.scrollIntoView?.({ block: "nearest" });
  }, [failure]);
  // A rate limit holds Send off for the wait the alert names, then lets the person send again.
  // `minutes` may be absent from the API's refusal: wait one minute then, never zero.
  useEffect(() => {
    if (failure?.kind !== "rate-limited") return;
    const timer = setTimeout(
      () => setFailure(null),
      Math.max(1, failure.minutes ?? 1) * 60_000,
    );
    return () => clearTimeout(timer);
  }, [failure]);
  const { control, handleSubmit, formState, setError, setFocus, getValues } =
    useReportForm({
      messages,
      draft,
      prefill,
      projectForm: form,
      anonymous: !identity,
      attachments: controls,
      files: files.ready.length,
      host,
    });
  /** What the conditions read besides the values. */
  const asked = (values: ReportValues) => ({
    type: values.type,
    anonymous: !identity,
    attachments: controls,
    supplied: values.host,
    given: values,
    files: files.ready.length,
  });
  // Files of a question the conditions hid are not sent: they weigh nothing.
  const attachmentsAsked = useWatch({
    control,
    compute: (values: ReportValues) =>
      !form ||
      shownFields(form, asked(values)).some(
        (field) => field.source === "attachments",
      ),
  });
  const overTotal =
    controls && attachmentsAsked && readyBytes > MAX_TOTAL_BYTES;

  useEffect(() => {
    if (sent) done.current?.focus();
  }, [sent]);
  useEffect(() => {
    onDone?.(!!sent);
    return () => onDone?.(false);
  }, [sent, onDone]);

  const submit = handleSubmit(
    (values) =>
      runSubmit(values, {
        messages,
        locale,
        projectKey,
        apiBase,
        controls,
        overTotal,
        ready: files.ready,
        pageUrl,
        patch: files.patch,
        metadata,
        identity,
        draft,
        minFillMs,
        retryDelayMs,
        openedAt: openedAt.current,
        honeypot: honeypot.current?.value ?? "",
        signal: aborted.current.signal,
        form,
        setFieldError: (name, message) => {
          setError(name, { type: "server", message });
          setFocus(name);
        },
        setFailure,
        setSent,
        onSubmitted,
        onError,
      }),
    (errors) => {
      if (!form) return;
      const first = firstRefused(shownFields(form, asked(getValues())), errors);
      if (first) setFocus(first);
    },
  );

  if (sent) {
    return (
      <Confirmation
        messages={messages}
        tracking={sent.tracking}
        uploads={sent.uploads}
        thanks={form?.thanks}
        doneRef={done}
        onRequests={onRequests}
      />
    );
  }

  return (
    <Form
      messages={messages}
      loading={loading}
      projectName={projectName}
      projectForm={form}
      control={control}
      onSubmit={submit}
      onClose={onClose}
      titleRef={onBack ? title : undefined}
      onBack={onBack}
      honeypot={honeypot}
      alertBox={alertBox}
      failure={failure}
      submitting={formState.isSubmitting}
      blocked={
        failure?.kind === "rejected" ||
        failure?.kind === "config" ||
        failure?.kind === "rate-limited" ||
        overTotal
      }
      anonymous={!identity}
      files={files.ready.length}
      attachments={
        controls ? (
          <AttachmentsControl
            messages={messages}
            locale={locale}
            region={pane.region}
            items={items}
            locked={formState.isSubmitting}
            overTotal={overTotal}
            canCapture={pane.canCapture}
            busy={pane.busy}
            notice={pane.notice}
            maskText={pane.maskText}
            onMaskText={pane.setMaskText}
            onCapture={() =>
              void pane.capture((blob) => {
                const page = pageOf(pageUrl);
                const entry = files.addCapture(
                  new File([blob], screenshotName(blob.type), {
                    type: blob.type,
                  }),
                  page,
                );
                if (entry) pane.setEdit({ id: entry.id, source: blob });
                else pane.setNotice(messages.files.count);
              })
            }
            onDrop={(accepted, refused) => {
              const added = files.add(accepted, refused);
              // An uploaded image opens in the editor right away, like a capture.
              const image = added.find((e) => e.file.type.startsWith("image/"));
              if (image) pane.setEdit({ id: image.id, source: image.file });
            }}
            onEdit={(id) => {
              const entry = files.entries.find((e) => e.id === id);
              if (entry) pane.setEdit({ id, source: entry.file });
            }}
            onRemove={files.remove}
          />
        ) : null
      }
      editor={
        pane.edit ? (
          <EditorHost
            messages={messages}
            source={pane.edit.source}
            pageUrl={files.entries.find((e) => e.id === pane.edit?.id)?.pageUrl}
            onSave={(file) => {
              const editing = pane.edit;
              pane.setEdit(null);
              const entry = files.entries.find((e) => e.id === editing?.id);
              if (editing && entry)
                files.patch(editing.id, {
                  file: !entry.captured
                    ? new File(
                        [file],
                        `${entry.file.name.replace(/\.[^.]+$/, "")}.png`,
                        { type: file.type },
                      )
                    : file,
                });
              pane.focusRegion();
            }}
            onCancel={() => {
              pane.setEdit(null);
              pane.focusRegion();
            }}
          />
        ) : null
      }
      privacyUrl={privacyUrl}
      noAddress={pageUrl === false}
    />
  );
}
