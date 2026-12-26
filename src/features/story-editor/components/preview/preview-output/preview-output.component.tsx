import React, { useCallback, useLayoutEffect } from "react";
import { useTranslation } from "react-i18next";
import { Box } from "@mui/material";
import { useRun } from "../run-provider/run-provider.component";
import { IS_WEB, RUN_ORIGIN } from "../../../../../platform";

/**
 * Sandboxed opaque-origin Run frame. Web loads a separate origin with a CSP allowing story scripts;
 * desktop uses srcdoc. Communicate by message only.
 */
export const PreviewOutput: React.FC = () => {
  const { t } = useTranslation();
  const { frame, drawnFrame, attachFrame, clearDrawnFrame } = useRun();
  const ref = useCallback(
    (iframe: HTMLIFrameElement | null) => attachFrame(iframe?.contentWindow ?? null),
    [attachFrame],
  );

  useLayoutEffect(() => clearDrawnFrame, [clearDrawnFrame]);

  const frames = drawnFrame && drawnFrame !== frame ? [drawnFrame, frame] : [frame];

  return (
    <Box sx={{ position: "relative", flex: 1, minWidth: 0 }}>
      {frames.map((f) => (
        <iframe
          key={f.key}
          ref={f === frame ? ref : undefined}
          {...(IS_WEB ? { src: `${RUN_ORIGIN}/` } : { srcDoc: f.srcdoc })}
          sandbox="allow-scripts"
          allow="autoplay"
          aria-hidden={f !== frame || undefined}
          title={f === frame ? t("run.output") : undefined}
          style={{
            position: "absolute",
            inset: 0,
            width: "100%",
            height: "100%",
            border: "none",
            // White behind the page rather than on it, so a page with no theme looks as it does exported.
            background: "#fff",
            opacity: f === drawnFrame ? 1 : 0,
          }}
        />
      ))}
    </Box>
  );
};
