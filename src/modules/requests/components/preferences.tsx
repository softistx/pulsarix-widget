import {
  DialogBody,
  DialogHeader,
  DialogTitle,
} from "@softistx/material/embed";
import type { Locale } from "../../../config";
import { BackButton } from "../../../core/shell/back-button";
import { useRequestsText } from "../hooks/use-requests-text";
import { Privacy, type PrivacyProps } from "./privacy";

/** The reporter's preferences, behind the list's gear: e-mails about the replies, "Delete my data". */
export function Preferences({
  locale,
  onBack,
  ...privacy
}: PrivacyProps & { locale: Locale; onBack: () => void }) {
  const text = useRequestsText(locale);
  return (
    <>
      <DialogHeader>
        <div className="flex min-w-0 items-center gap-1 pe-12">
          <BackButton label={text.thread.back} onBack={onBack} />
          <DialogTitle>{text.prefs.title}</DialogTitle>
        </div>
      </DialogHeader>
      <DialogBody role="region" aria-label={text.prefs.title}>
        <Privacy locale={locale} {...privacy} />
      </DialogBody>
    </>
  );
}
