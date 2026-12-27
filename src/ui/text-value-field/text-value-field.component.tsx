import { useTranslation } from "react-i18next";
import { MessageKey } from "@i18n";

import { Box, MenuList, Popover, SxProps, TextField, Theme, Typography } from "@mui/material";
import { Variable } from "@models";
import { getVariableLabel, toOneLine } from "@utils";
import { useCallback, useEffect, useRef, useState } from "react";
import { KeyHintSpec } from "../key-hint";
import { ModalFooter } from "../modal/modal.component";
import { VariableIcon } from "../variable-icon/variable-icon.component";
import { VariableMenuItem } from "../variable-menu-item/variable-menu-item.component";

const MIN_POPOVER_WIDTH = 280;

const HINTS: [string, MessageKey][] = [
  ["↵", "ui.textValue.done"],
  ["⇧↵", "ui.textValue.newLine"],
  ["esc", "ui.textValue.cancel"],
];

export interface TextValueFieldProps {
  /** Literal text, or `{{id}}` for a variable. */
  value: string;
  variables?: Variable[];
  placeholder?: string;
  disabled?: boolean;
  id?: string;
  describedBy?: string;
  /** Accessible name of the field and its multiline box; the box is `Text value` by default. */
  label?: string;
  startAdornment?: React.ReactNode;
  sx?: SxProps<Theme>;
  onChange: (value: string) => void;
}

/**
 * Use a multiline popover because single-line inputs strip newlines. Enter or outside click commits,
 * Shift+Enter inserts a line, Escape cancels.
 */
export const TextValueField: React.FC<TextValueFieldProps> = ({
  value,
  variables,
  placeholder: placeholderProp,
  disabled,
  id,
  describedBy,
  label,
  startAdornment,
  sx,
  onChange,
}) => {
  const { t } = useTranslation();
  const placeholder = placeholderProp ?? t("ui.textValue.placeholder");
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const [draft, setDraft] = useState("");
  const fieldRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const variableId = value.match(/^\{\{(.*?)\}\}$/)?.[1];
  const variable = variableId !== undefined ? variables?.find((v) => v.id === variableId) : undefined;
  const initialDraft = variable ? "" : value;

  const open = useCallback(
    (typed = "") => {
      if (disabled || !fieldRef.current) return;
      setDraft(initialDraft + typed);
      setAnchor(fieldRef.current);
    },
    [disabled, initialDraft],
  );

  const close = useCallback(() => setAnchor(null), []);

  const commit = useCallback(() => {
    if (draft !== initialDraft) onChange(draft);
    close();
  }, [close, draft, initialDraft, onChange]);

  const pick = useCallback(
    (picked: Variable) => {
      onChange(`{{${picked.id}}}`);
      close();
    },
    [close, onChange],
  );

  const handleFieldKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      const opens = e.key === "Enter" || e.key === " ";
      const isTyping =
        e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey && !e.nativeEvent.isComposing;
      if (!opens && !isTyping) return;
      // Keeps the key from reaching the box once it opens.
      e.preventDefault();
      open(opens ? "" : e.key);
    },
    [open],
  );

  const handleBoxKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) return;
      // Closing returns focus to the field, and the Enter keypress that follows would reopen it.
      e.preventDefault();
      commit();
    },
    [commit],
  );

  // Shows the start of the value: a focused input scrolls to its caret, which a commit leaves at the end.
  const showStart = useCallback(() => {
    inputRef.current?.setSelectionRange(0, 0);
    if (inputRef.current) inputRef.current.scrollLeft = 0;
  }, []);

  const shown = variable ? getVariableLabel(variable) : toOneLine(value);
  const width = Math.max(anchor?.offsetWidth ?? 0, MIN_POPOVER_WIDTH);

  useEffect(() => {
    if (document.activeElement === inputRef.current) showStart();
  }, [shown, showStart]);

  return (
    <>
      <TextField
        ref={fieldRef}
        id={id}
        size="small"
        fullWidth
        disabled={disabled}
        value={shown}
        placeholder={disabled ? t("ui.valueSelect.selectOperator") : placeholder}
        onClick={() => open()}
        onKeyDown={handleFieldKeyDown}
        title={variable ? undefined : value || undefined}
        sx={[
          {
            "& .MuiInputBase-root, & .MuiInputBase-input": { cursor: disabled ? "default" : "text" },
            "& .MuiInputBase-input": {
              fontSize: "12px",
              fontStyle: variable?.isMagic ? "italic" : "normal",
              textOverflow: "ellipsis",
            },
          },
          ...(Array.isArray(sx) ? sx : [sx]),
        ]}
        InputProps={{
          readOnly: true,
          startAdornment,
          endAdornment: variable ? <VariableIcon size="small" type={variable.type} /> : undefined,
        }}
        inputRef={inputRef}
        onFocus={showStart}
        inputProps={{
          "aria-label": label,
          "aria-haspopup": "dialog",
          "aria-expanded": !!anchor,
          "aria-describedby": describedBy,
        }}
      />
      <Popover
        open={!!anchor}
        anchorEl={anchor}
        onClose={(_, reason) => (reason === "escapeKeyDown" ? close() : commit())}
        anchorOrigin={{ vertical: "top", horizontal: "left" }}
        transformOrigin={{ vertical: "top", horizontal: "left" }}
        slotProps={{ paper: { sx: { width: `${width}px`, maxWidth: "calc(100vw - 32px)" } } }}
      >
        <Box sx={{ padding: "8px" }}>
          <TextField
            multiline
            autoFocus
            fullWidth
            minRows={3}
            maxRows={8}
            value={draft}
            placeholder={placeholder}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={handleBoxKeyDown}
            onFocus={(e) => {
              const end = e.target.value.length;
              e.target.setSelectionRange(end, end);
            }}
            inputProps={{ "aria-label": label ?? t("ui.textValue.label") }}
            sx={{
              // Adjust MUI's multiline padding to balance vertical and horizontal spacing.
              "& .MuiInputBase-root": { padding: "10px 14px" },
              "& .MuiInputBase-input": { fontSize: "12px" },
            }}
          />
        </Box>
        {!!variables?.length && (
          <>
            <Typography variant="subtitle1" component="div" sx={{ px: "12px", pb: "2px" }}>
              {t("ui.textValue.orVariable")}
            </Typography>
            <MenuList aria-label={t("ui.textValue.orVariable")} sx={{ maxHeight: "168px", overflowY: "auto", pt: 0 }}>
              {variables.map((v) => (
                <VariableMenuItem key={v.id} variable={v} selected={v.id === variable?.id} onClick={() => pick(v)} />
              ))}
            </MenuList>
          </>
        )}
        <ModalFooter hints={HINTS.map(([keys, action]): KeyHintSpec => [keys, t(action)])} />
      </Popover>
    </>
  );
};
