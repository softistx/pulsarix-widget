import { useEffect, useState } from "react";

/** A modal of the host page: `aria-modal="true"` or a modal `<dialog>` (`:modal`, so a non-modal `show()` does not count). The widget's own dialog sits in its shadow root, out of reach of this query. */
const HOST_MODAL = '[aria-modal="true"], dialog:modal';

/**
 * A dialog the host marks only by role (a Radix Dialog or Sheet sets `role="dialog"` and
 * `data-state`, no `aria-modal`, #228). The widget's own dock is excluded by id, for a tree not
 * mounted in a shadow root (tests).
 */
const HOST_DIALOG_ROLE =
  '[role="dialog"]:not(#pulsarix-dock), [role="alertdialog"]:not(#pulsarix-dock)';

/** A role dialog that is shown: not closed, hidden, `display: none` or `visibility: hidden`, and, where the page has a layout, not empty. */
function isShown(el: Element): boolean {
  if (el.getAttribute("data-state") === "closed") return false;
  if (el.closest("[hidden]")) return false;
  const style = getComputedStyle(el);
  if (style.display === "none" || style.visibility === "hidden") return false;
  // An environment without layout (happy-dom) reports empty boxes everywhere: skip the size test there.
  const hasLayout = document.documentElement.getClientRects().length > 0;
  return !hasLayout || el.getClientRects().length > 0;
}

function hostModalOpen(): boolean {
  if (document.querySelector(HOST_MODAL)) return true;
  for (const el of document.querySelectorAll(HOST_DIALOG_ROLE))
    if (isShown(el)) return true;
  return false;
}

/**
 * Whether the host document shows a modal or a dialog right now (a dialog or sheet of the host's own). The
 * launcher hides meanwhile: at 360 px its edge tab would sit over it. Followed live
 * with one observer on the document, which only looks at the attributes that matter.
 */
export function useHostModalOpen(): boolean {
  const [open, setOpen] = useState(hostModalOpen);
  useEffect(() => {
    const check = () => setOpen(hostModalOpen());
    check();
    const observer = new MutationObserver(check);
    observer.observe(document, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ["aria-modal", "open", "role", "data-state", "hidden"],
    });
    return () => observer.disconnect();
  }, []);
  return open;
}
