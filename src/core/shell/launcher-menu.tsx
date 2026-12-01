import {
  Badge,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  Icon,
} from "@softistx/material/embed";
import { type ReactNode, useRef } from "react";
import type { LauncherSide } from "../../config";
import { useHasIcons } from "../icon-sheets";
import type { Messages } from "../messages";

/**
 * The identified reporter's menu beside the tab: "Report a problem" and "My requests" (with its unread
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
  // No icon sheet: no icon, and no empty slot before the label.
  const icons = useHasIcons();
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
          onSelect={() => choose(onReport)}
        >
          {icons ? (
            <Icon
              name="circle-exclamation"
              className="size-5"
              aria-hidden="true"
            />
          ) : null}
          <span>{messages.title}</span>
        </DropdownMenuItem>
        <DropdownMenuItem
          className="pulsarix-tab-item text-body-md"
          aria-label={
            unread > 0
              ? `${messages.myRequests}, ${messages.launcherUnread(unread)}`
              : undefined
          }
          onSelect={() => choose(onRequests)}
        >
          {icons ? (
            <Icon name="list-ul" className="size-5" aria-hidden="true" />
          ) : null}
          <span>{messages.myRequests}</span>
          {unread > 0 ? (
            <Badge
              variant="error"
              className="pulsarix-unread"
              aria-hidden="true"
            >
              {unread}
            </Badge>
          ) : null}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
