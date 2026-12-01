import { useEffect, useState } from "react";

/** A modal of the host page: `aria-modal="true"` or a modal `<dialog>` (`:modal`, so a non-modal `show()` does not count). The widget's own dialog sits in its shadow root, out of reach of this query. */
const HOST_MODAL = '[aria-modal="true"], dialog:modal';

/**
 * Whether the host document shows a modal right now (a dialog or sheet of the host's own). The
 * launcher hides meanwhile: at 360 px its edge tab would sit over the modal's edge. Followed live
 * with one observer on the document, which only looks at the attributes that matter.
 */
export function useHostModalOpen(): boolean {
  const [open, setOpen] = useState(() => !!document.querySelector(HOST_MODAL));
  useEffect(() => {
    const check = () => setOpen(!!document.querySelector(HOST_MODAL));
    check();
    const observer = new MutationObserver(check);
    observer.observe(document, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ["aria-modal", "open"],
    });
    return () => observer.disconnect();
  }, []);
  return open;
}
