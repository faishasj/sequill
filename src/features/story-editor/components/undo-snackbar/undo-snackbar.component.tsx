import { useCallback, useEffect } from "react";
import { selectSetLayout, useStore } from "@store";
import { AlertSnackbar } from "@ui";

const DURATION = 5000;

export const UndoSnackbar: React.FC = () => {
  const message = useStore((s) => s.layout.undoMessage);
  const setLayout = useStore(selectSetLayout);
  const close = useCallback(() => setLayout({ undoMessage: null }), [setLayout]);

  useEffect(() => {
    if (!message) return undefined;
    const timer = setTimeout(close, DURATION);
    return () => clearTimeout(timer);
  }, [message, close]);

  if (!message) return null;

  return (
    <AlertSnackbar
      open
      severity="success"
      message={message.text}
      autoHideDuration={null}
      onClose={(_, reason) => {
        // Clicking Undo or Redo again also counts as clicking away.
        if (reason !== "clickaway") close();
      }}
    />
  );
};
