import {
  Alert,
  DialogBody,
  DialogHeader,
  DialogTitle,
  FormGrid,
  Input,
  SkeletonText,
} from "@softistx/material/embed";
import type { FormEventHandler, ReactNode, Ref } from "react";
import type { Control } from "react-hook-form";
import type { IntakeError } from "../../../core/api/api";
import type { Messages } from "../../../core/messages";
import { failureText } from "../model/failure-text";
import type { ProjectForm } from "../model/form";
import type { ReportValues } from "../model/validation";
import { CustomFields } from "./custom-fields";
import { FORM_ID, ReportFields } from "./fields";
import { FormFooter, FormHeader } from "./form-frame";

/** A field a person never sees; a bot that fills every field trips the API's check. */
function Honeypot({ inputRef }: { inputRef: Ref<HTMLInputElement> }) {
  return (
    <Input
      ref={inputRef}
      name="url_confirm"
      type="text"
      tabIndex={-1}
      autoComplete="off"
      aria-hidden="true"
      defaultValue=""
      className="absolute -left-[9999px] h-0 w-0 opacity-0"
    />
  );
}

/** The live region that announces a failed submit. */
function FailureAlert({
  messages,
  failure,
  alertBox,
}: {
  messages: Messages;
  failure: IntakeError | null;
  alertBox: Ref<HTMLDivElement>;
}) {
  return (
    <div
      role="alert"
      ref={alertBox}
      className={failure ? "mt-4 scroll-mb-24" : "scroll-mb-24"}
    >
      {failure ? (
        <Alert
          variant="error"
          title={messages.failure.summary}
          description={failureText(messages, failure)}
        />
      ) : null}
    </div>
  );
}

export interface FormProps {
  messages: Messages;
  /** The project is not read yet: a placeholder holds the form's place. */
  loading: boolean;
  projectName: string | null;
  /** The project's own form; null for the built-in one. */
  projectForm: ProjectForm | null;
  control: Control<ReportValues>;
  onSubmit: FormEventHandler<HTMLFormElement>;
  onClose: () => void;
  honeypot: Ref<HTMLInputElement>;
  alertBox: Ref<HTMLDivElement>;
  failure: IntakeError | null;
  submitting: boolean;
  blocked: boolean;
  /** The reporter has no identity: the form asks for an e-mail. */
  anonymous: boolean;
  /** The attachments control; null when the key or the page turned attachments off. */
  attachments: ReactNode;
  /** How many files are ready to send. */
  files: number;
  /** The screenshot editor: it takes the dialog's place while it is open. */
  editor: ReactNode;
  /** The integrator's privacy page, linked after the privacy line. */
  privacyUrl?: string | null;
  /** The page turned its address off (`pageUrl: false`). */
  noAddress?: boolean;
  titleRef?: Ref<HTMLHeadingElement>;
  /** Back to the list of forms; absent when the key has one. */
  onBack?: () => void;
}

/** The report: one form, from the title to the attachments, then Cancel and Send on one line. */
export function Form({
  messages,
  loading,
  projectName,
  projectForm,
  control,
  onSubmit,
  onClose,
  honeypot,
  alertBox,
  failure,
  submitting,
  blocked,
  anonymous,
  attachments,
  files,
  editor,
  privacyUrl,
  noAddress,
  titleRef,
  onBack,
}: FormProps) {
  if (editor)
    return (
      <>
        <DialogHeader>
          <DialogTitle>{messages.screenshot.editorLabel}</DialogTitle>
        </DialogHeader>
        <DialogBody>{editor}</DialogBody>
      </>
    );
  return (
    <>
      <FormHeader
        messages={messages}
        projectName={projectName}
        title={projectForm?.title}
        intro={projectForm?.intro}
        titleRef={titleRef}
        back={onBack ? { onBack, disabled: submitting } : undefined}
      />
      <DialogBody
        role="region"
        aria-label={projectForm?.title || messages.title}
        // Temporary, until @softistx/material#6676: the body keeps 4 px of vertical padding that adds to the dialog gap.
        className="scroll-pt-4 pb-0!"
        aria-busy={loading || undefined}
      >
        {/* About the built-in form's height, so the dialog does not jump. */}
        {loading ? (
          <div className="min-h-[460px]" data-testid="form-placeholder">
            <SkeletonText lines={8} />
          </div>
        ) : null}
        <form
          hidden={loading}
          id={FORM_ID}
          onSubmit={onSubmit}
          noValidate
          className={loading ? undefined : "relative grid"}
        >
          <FormGrid columns={2}>
            {loading ? null : projectForm ? (
              <CustomFields
                form={projectForm}
                messages={messages}
                control={control}
                anonymous={anonymous}
                attachments={attachments}
                files={files}
              />
            ) : (
              <>
                <ReportFields
                  messages={messages}
                  control={control}
                  anonymous={anonymous}
                />
                {attachments}
              </>
            )}
          </FormGrid>
          <Honeypot inputRef={honeypot} />
          <FailureAlert
            messages={messages}
            failure={failure}
            alertBox={alertBox}
          />
        </form>
      </DialogBody>
      <FormFooter
        messages={messages}
        onClose={onClose}
        submitting={submitting}
        blocked={blocked || loading}
        privacyUrl={privacyUrl}
        showPrivacy={anonymous}
        noAddress={noAddress}
      />
    </>
  );
}
