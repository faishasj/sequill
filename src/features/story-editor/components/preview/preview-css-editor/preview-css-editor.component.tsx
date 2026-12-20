import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { flushSync } from "react-dom";
import { Box, MenuItem, Typography } from "@mui/material";
import { selectLayout, selectSetLayout, useStore } from "@store";
import { selectNodes, selectVariables } from "@features/story-editor/store/selectors";
import { CodeEditor, CodeEditorHandle, OutlinedSelect, SelectCaret, StripToggle } from "@ui";
import { getCssHookProblems, getHookCompletions, getStoryHooks } from "@utils";
import { DEFAULT_THEME_ID, themes } from "../../../../../themes";
import { HookList } from "../hook-list";
import { DocsButton } from "../docs-button";

interface PreviewCssEditorProps {
  value: string;
  onChange: (value: string) => void;
  onBlur: () => void;
  themeId: string;
  onThemeChange: (themeId: string) => void;
}

export const PreviewCssEditor: React.FC<PreviewCssEditorProps> = ({
  value,
  onChange,
  onBlur,
  themeId,
  onThemeChange,
}) => {
  const { t } = useTranslation();
  const nodes = useStore(selectNodes);
  const variables = useStore(selectVariables);
  const { runPaneFocus } = useStore(selectLayout);
  const setLayout = useStore(selectSetLayout);

  const [showHooks, setShowHooks] = useState(false);
  const editorRef = useRef<CodeEditorHandle>(null);

  const insertHook = useCallback((selector: string) => {
    flushSync(() => setShowHooks(false));
    editorRef.current?.insert(selector);
  }, []);

  // Anchors, tags and variables only: the Hooks list words them when it renders.
  const hooks = useMemo(() => getStoryHooks({ nodes, variables }), [nodes, variables]);
  const getCompletions = useCallback((textBefore: string) => getHookCompletions(textBefore, hooks), [hooks]);
  const getDiagnostics = useCallback(
    (css: string) => getCssHookProblems(css, { nodes, variables }),
    [nodes, variables],
  );

  useEffect(() => {
    if (runPaneFocus !== "style") return;
    // A hidden editor can't take focus: show it, and focus on the next pass.
    if (showHooks) return setShowHooks(false);
    editorRef.current?.focus();
    setLayout({ runPaneFocus: null });
  }, [runPaneFocus, showHooks, setLayout]);

  return (
    <Box sx={{ flex: 1, minHeight: 0, display: "flex", flexDirection: "column" }}>
      <Box sx={{ display: "flex", alignItems: "center", gap: "8px", p: "8px 12px", flexShrink: 0 }}>
        <Typography variant="subtitle1" component="label" htmlFor="run-theme" sx={{ width: "64px", flexShrink: 0 }}>
          {t("run.theme")}
        </Typography>
        <OutlinedSelect
          id="run-theme"
          value={themeId ?? DEFAULT_THEME_ID}
          onChange={(e) => onThemeChange(e.target.value as string)}
          renderValue={(id: string) => (
            <>
              {themes.find((theme) => theme.id === id)?.name ?? id}
              <SelectCaret />
            </>
          )}
          sx={{ flex: 1, height: "26px", fontSize: "12px" }}
        >
          {themes.map((theme) => (
            <MenuItem key={theme.id} value={theme.id}>
              {theme.name}
            </MenuItem>
          ))}
        </OutlinedSelect>
      </Box>
      <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", px: "12px", pb: "4px", flexShrink: 0 }}>
        <Typography variant="subtitle1" component="h3">
          {t("run.customCss")}
        </Typography>
        <Box sx={{ display: "flex", alignItems: "center", gap: "4px" }}>
          <StripToggle
            pressed={showHooks}
            title={showHooks ? t("run.backToCss") : t("run.whatCssSelects")}
            onClick={() => setShowHooks((open) => !open)}
          >
            {t("run.hooks")}
          </StripToggle>
          <DocsButton page="styleHooks" title={t("run.styleHooksReference")} />
        </Box>
      </Box>
      {showHooks && <HookList hooks={hooks} onPick={insertHook} />}
      {/* Hidden, not unmounted, so the cursor a picked hook goes to survives. */}
      <Box sx={{ display: showHooks ? "none" : "block", flex: 1, minHeight: 0, px: "12px", pb: "12px" }}>
        <CodeEditor
          ref={editorRef}
          language="css"
          value={value}
          onChange={onChange}
          onBlur={onBlur}
          getCompletions={getCompletions}
          getDiagnostics={getDiagnostics}
          placeholder={`/* ${t("run.cssPlaceholder")} */`}
          aria-label={t("run.customCss")}
        />
      </Box>
    </Box>
  );
};
