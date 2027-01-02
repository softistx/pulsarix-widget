import {
  Badge,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@softistx/material/embed";
import { type ReactNode, useRef } from "react";
import type { LauncherSide } from "../../config";
import { inlineGlyph } from "../glyphs";
import type { Messages } from "../messages";

/**
 * The identified reporter's menu beside the tab: "New request" and "My requests" (with its unread
 * badge). Escape and a click outside close it, and focus goes back to the tab (`trigger`).
 */
export function LauncherMenu({
  messages,
  side,
  label,
  unread,
  open,
  onOpenChange,
  trigger,
  onReport,
  onRequests,
}: {
  messages: Messages;
  side: LauncherSide;
  label: string;
  unread: number;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  trigger: ReactNode;
  onReport: () => void;
  onRequests: () => void;
}) {
  // A choice opens the dialog, which takes focus: the menu must not pull it back onto the tab.
  const chose = useRef(false);
  const choose = (action: () => void) => {
    chose.current = true;
    action();
  };
  return (
    <DropdownMenu open={open} onOpenChange={onOpenChange}>
      <DropdownMenuTrigger asChild>{trigger}</DropdownMenuTrigger>
      <DropdownMenuContent
        side={side === "right" ? "left" : "right"}
        align="start"
        sideOffset={10}
        collisionPadding={8}
        aria-label={label}
        onCloseAutoFocus={(event) => {
          if (chose.current) {
            chose.current = false;
            event.preventDefault();
          }
        }}
      >
        <DropdownMenuItem
          className="pulsarix-tab-item text-body-md"
          icon={inlineGlyph("plus")}
          onSelect={() => choose(onReport)}
        >
          <span>{messages.title}</span>
        </DropdownMenuItem>
        <DropdownMenuItem
          className="pulsarix-tab-item text-body-md"
          aria-label={
            unread > 0
              ? `${messages.myRequests}, ${messages.launcherUnread(unread)}`
              : undefined
          }
          icon={inlineGlyph("list-ul")}
          onSelect={() => choose(onRequests)}
        >
          <span>{messages.myRequests}</span>
          {unread > 0 ? (
            <Badge variant="default" aria-hidden="true">
              {unread}
            </Badge>
          ) : null}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
