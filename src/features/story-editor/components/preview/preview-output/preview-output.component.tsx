import React, { useCallback } from "react";
import { useTranslation } from "react-i18next";
import { useRun } from "../run-provider/run-provider.component";
import { IS_WEB, RUN_ORIGIN } from "../../../../../platform";

/**
 * Sandboxed opaque-origin Run frame. Web loads a separate origin with a CSP allowing story scripts;
 * desktop uses srcdoc. Communicate by message only.
 */
export const PreviewOutput: React.FC = () => {
  const { t } = useTranslation();
  const { frame, attachFrame } = useRun();
  const ref = useCallback(
    (iframe: HTMLIFrameElement | null) => attachFrame(iframe?.contentWindow ?? null),
    [attachFrame],
  );

  return (
    <iframe
      key={frame.key}
      ref={ref}
      {...(IS_WEB ? { src: `${RUN_ORIGIN}/` } : { srcDoc: frame.srcdoc })}
      sandbox="allow-scripts"
      allow="autoplay"
      // A story script can post any value: unlike `background`, `backgroundColor` can't load a URL.
      style={{ flex: 1, border: "none", width: "100%", display: "block", backgroundColor: frame.background }}
      title={t("run.output")}
    />
  );
};
