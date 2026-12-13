import { useCallback, useRef } from "react";

type AutoFocusHandler = (event: Event) => void;

/**
 * Radix only restores focus to a `Trigger`. Our dialogs/sheets are mostly opened
 * from controlled state, so remember whichever element had focus when the
 * overlay opened and hand focus back to it when it closes.
 */
export function useRestoreFocus(
  onOpenAutoFocus?: AutoFocusHandler,
  onCloseAutoFocus?: AutoFocusHandler,
): { onOpenAutoFocus: AutoFocusHandler; onCloseAutoFocus: AutoFocusHandler } {
  const openerRef = useRef<HTMLElement | null>(null);

  const handleOpen = useCallback<AutoFocusHandler>(
    (event) => {
      const active = document.activeElement;
      openerRef.current =
        active instanceof HTMLElement && active !== document.body
          ? active
          : null;
      onOpenAutoFocus?.(event);
    },
    [onOpenAutoFocus],
  );

  const handleClose = useCallback<AutoFocusHandler>(
    (event) => {
      onCloseAutoFocus?.(event);
      const opener = openerRef.current;
      openerRef.current = null;
      if (!event.defaultPrevented && opener && opener.isConnected) {
        event.preventDefault();
        opener.focus();
      }
    },
    [onCloseAutoFocus],
  );

  return { onOpenAutoFocus: handleOpen, onCloseAutoFocus: handleClose };
}
