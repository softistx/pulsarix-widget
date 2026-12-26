import {
  Button,
  DialogClose,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@softistx/material/embed";
import type { Ref } from "react";
import { inlineGlyph } from "../../../core/glyphs";
import type { Messages } from "../../../core/messages";
import { BackButton } from "../../../core/shell/back-button";
import { FORM_ID, PrivacyNote } from "./fields";

/** The project name, the title and the intro. */
export function FormHeader({
  messages,
  projectName,
  title,
  intro,
  titleRef,
  back,
}: {
  messages: Messages;
  projectName: string | null;
  /** A project form's own title and intro, over the built-in words. */
  title?: string;
  intro?: string | null;
  /** Lets a view reached from the list take the focus. */
  titleRef?: Ref<HTMLHeadingElement>;
  /** The way back to the list, when the key offers several forms. */
  back?: { onBack: () => void; disabled?: boolean };
}) {
  const heading = (
    <DialogTitle
      ref={titleRef}
      tabIndex={titleRef ? -1 : undefined}
      className="min-w-0 outline-none"
    >
      {title || messages.title}
    </DialogTitle>
  );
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
      {back ? (
        <div className="flex min-w-0 items-center gap-1 pe-12">
          <BackButton label={messages.back} {...back} />
          {heading}
        </div>
      ) : (
        heading
      )}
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
