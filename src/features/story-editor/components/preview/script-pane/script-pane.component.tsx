import { useTranslation } from "react-i18next";
import { t as translate } from "@i18n";
import React, { useCallback, useEffect, useMemo, useRef } from "react";
import { Box, Typography } from "@mui/material";
import { selectLayout, selectSetLayout, useStore } from "@store";
import { selectSounds, selectVariables } from "@features/story-editor/store/selectors";
import { CodeDiagnostic, CodeEditor, CodeEditorHandle, CountBadge, SeverityIcon } from "@ui";
import { getScriptCompletions, getScriptProblems } from "@utils";
import { PROSE_MAGIC_VARIABLES } from "@models";
import { useRun } from "../run-provider/run-provider.component";
import { DocsButton } from "../docs-button";

const placeholder = () => `// ${translate("run.scriptPlaceholder")}
sequill.define("damage", (str) => str * 2 + 1);`;

export const ScriptPane: React.FC = () => {
  const { t } = useTranslation();
  const variables = useStore(selectVariables);
  const sounds = useStore(selectSounds);
  const { runPaneFocus } = useStore(selectLayout);
  const setLayout = useStore(selectSetLayout);
  const run = useRun();
  const editorRef = useRef<CodeEditorHandle>(null);

  const names = useMemo(
    () => [...variables.map((v) => v.name), ...PROSE_MAGIC_VARIABLES.map((v) => v.name)],
    [variables],
  );
  const soundNames = useMemo(() => sounds.map((s) => s.name), [sounds]);
  const getCompletions = useCallback(
    (textBefore: string) => getScriptCompletions(textBefore, names, soundNames),
    [names, soundNames],
  );
  const getDiagnostics = useCallback(
    (script: string): CodeDiagnostic[] =>
      getScriptProblems(script, soundNames).map(({ from, to, message, severity }) => ({ from, to, message, severity })),
    [soundNames],
  );

  useEffect(() => {
    if (runPaneFocus !== "script") return;
    editorRef.current?.focus();
    setLayout({ runPaneFocus: null });
  }, [runPaneFocus, setLayout]);

  return (
    <Box sx={{ flex: 1, minHeight: 0, display: "flex", flexDirection: "column" }}>
      <Box
        sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", px: "12px", pt: "8px", pb: "4px", flexShrink: 0 }}
      >
        <Typography variant="subtitle1" component="h3">
          {t("run.script")}
        </Typography>
        <DocsButton page="scriptingApi" title={t("run.scriptingReference")} />
      </Box>
      <Box sx={{ flex: 1, minHeight: 0, px: "12px", pb: "12px" }}>
        <CodeEditor
          ref={editorRef}
          language="javascript"
          value={run.draftScript}
          onChange={run.setDraftScript}
          onBlur={run.commitScript}
          getCompletions={getCompletions}
          getDiagnostics={getDiagnostics}
          placeholder={placeholder()}
          aria-label={t("run.script")}
        />
      </Box>
      {run.scriptErrors.length > 0 && (
        <Box component="section" aria-label={t("run.scriptErrors")} sx={{ flexShrink: 0, borderTop: 1, borderColor: "divider" }}>
          <Typography
            variant="subtitle1"
            component="h3"
            sx={{ display: "flex", alignItems: "center", gap: "6px", px: "12px", pt: "8px", pb: "4px" }}
          >
            {t("run.errors")}
            <CountBadge count={run.scriptErrors.length} />
          </Typography>
          <Box component="ul" sx={{ listStyle: "none", m: 0, p: "0 0 8px", maxHeight: "120px", overflowY: "auto" }}>
            {run.scriptErrors.map((message, i) => (
              <Box
                component="li"
                key={i}
                sx={{ display: "flex", alignItems: "flex-start", gap: "6px", px: "12px", py: "2px", fontSize: "12px" }}
              >
                <SeverityIcon severity="error" sx={{ mt: "2px" }} />
                <Box component="span" sx={{ wordBreak: "break-word" }}>
                  {message}
                </Box>
              </Box>
            ))}
          </Box>
        </Box>
      )}
    </Box>
  );
};
