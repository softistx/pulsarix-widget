import { Alert } from "@softistx/material/embed";
import type { Messages } from "../../../core/messages/types";
import type { FormBlock } from "../model/items";
import { RichText } from "./rich-text";

const TONES = {
  info: "info",
  warning: "warning",
  important: "error",
} as const;

/** A tone this version does not know is `info`. */
const toneOf = (tone: string | null | undefined): keyof typeof TONES =>
  tone && Object.hasOwn(TONES, tone) ? (tone as keyof typeof TONES) : "info";

/** A form's text, heading, note or rule between its questions. */
export function Block({
  block,
  messages,
  headingAs: Heading,
}: {
  block: FormBlock;
  messages: Messages;
  /** One level under the group's title, when it has one. */
  headingAs: "h3" | "h4";
}) {
  const text = block.text ?? "";
  // Only drawn blocks get here (`isDrawn`).
  if (block.kind === "separator")
    return <hr className="m-0 w-full border-0 border-t border-solid" />;
  if (block.kind === "heading")
    return (
      <Heading className="m-0 break-words font-semibold text-base">
        {text}
      </Heading>
    );
  if (block.kind === "text") return <RichText source={text} />;
  const tone = toneOf(block.tone);
  return (
    <Alert
      variant={TONES[tone]}
      role="note"
      aria-label={messages.tones[tone]}
      description={<RichText source={text} />}
    />
  );
}
