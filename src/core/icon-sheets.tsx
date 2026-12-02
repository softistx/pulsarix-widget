import { InlineIconSprites } from "@softistx/material/embed";
import { createContext, type ReactNode, useContext, useState } from "react";
import { iconBase } from "./icons";

const IconsAvailable = createContext(false);

/**
 * Whether the icon sheet has a base to load from. Without one every icon would draw blank, so a
 * menu item or a choice card leaves its icon (and the slot it reserves) out instead.
 */
export function useHasIcons(): boolean {
  return useContext(IconsAvailable);
}

/** The icon sheet provider, or none (blank icons) when there is no safe base: see `iconBase`. */
export function IconSheets({
  apiBase,
  children,
}: {
  apiBase: string | null;
  children: ReactNode;
}) {
  const base = iconBase(apiBase);
  // A sheet that fails to load drops the sheet-only icons too, so none draws blank.
  const [failedBase, setFailedBase] = useState<string | null>(null);
  return (
    <IconsAvailable.Provider value={base !== null && failedBase !== base}>
      {base ? (
        <InlineIconSprites base={base} onError={() => setFailedBase(base)}>
          {children}
        </InlineIconSprites>
      ) : (
        children
      )}
    </IconsAvailable.Provider>
  );
}
