import {
  Button,
  DialogClose,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@softistx/material/embed";
import { inlineGlyph } from "../../../core/glyphs";
import type { Messages } from "../../../core/messages";
import { FORM_ID, PrivacyNote } from "./fields";

/** The project name, the title and the intro. */
export function FormHeader({
  messages,
  projectName,
  title,
  intro,
}: {
  messages: Messages;
  projectName: string | null;
  /** A project form's own title and intro, over the built-in words. */
  title?: string;
  intro?: string | null;
}) {
  return (
    <DialogHeader
      eyebrow={
        projectName ? (
          <span data-testid="project-name">{projectName}</span>
        ) : undefined
      }
    >
      {/* Temporary, until @softistx/material#6672 (the X reads the icon sheet): drawn inline. */}
      <DialogClose aria-label={messages.close}>
        {inlineGlyph("xmark")}
      </DialogClose>
      <DialogTitle>{title || messages.title}</DialogTitle>
      <DialogDescription className="max-sm:sr-only">
        {intro ||
          (projectName ? messages.introFor(projectName) : messages.intro)}
      </DialogDescription>
    </DialogHeader>
  );
}

export function FormFooter({
  messages,
  onClose,
  submitting,
  blocked,
  privacyUrl,
  showPrivacy,
  noAddress,
}: {
  messages: Messages;
  onClose: () => void;
  submitting: boolean;
  blocked: boolean;
  privacyUrl?: string | null;
  /** The reporter is anonymous: the privacy caption sits under the actions. */
  showPrivacy?: boolean;
  noAddress?: boolean;
}) {
  return (
    <DialogFooter className="flex-wrap">
      <Button type="button" variant="tonal" onClick={onClose}>
        {messages.cancel}
      </Button>
      <Button
        type="submit"
        form={FORM_ID}
        className="pulsarix-send"
        loading={submitting}
        disabled={blocked}
      >
        {messages.submit}
      </Button>
      {showPrivacy ? (
        <p className="order-last flex-[0_0_100%]! text-muted-foreground text-xs">
          <PrivacyNote
            messages={messages}
            privacyUrl={privacyUrl}
            noAddress={noAddress}
          />
        </p>
      ) : null}
    </DialogFooter>
  );
}
