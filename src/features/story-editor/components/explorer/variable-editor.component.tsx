import { useTranslation } from "react-i18next";
import React, { useCallback } from "react";
import { Box, Button, InputAdornment, MenuItem, TextField, Typography } from "@mui/material";
import {
  createVariable,
  MapValueType,
  MapValueTypes,
  VARIABLE_TYPE,
  VARIABLE_TYPE_LABEL,
  VariableType,
  VariableTypes,
} from "@models";
import { messageRecord } from "@i18n";
import { Keycap, OutlinedSelect, SelectCaret, TextValueField, VariableIcon } from "@ui";
import {
  formatShortcut,
  isBoundable,
  isMacPlatform,
  matchesShortcut,
  toVariableDraft,
  VariableDraft,
  VariableDraftError,
} from "@utils";

const IS_MAC = isMacPlatform(navigator.platform);
const SAVE_SHORTCUT = "Mod+Enter";

const VALUE_PLACEHOLDER: Record<VariableType, string> = messageRecord({
  [VARIABLE_TYPE.TEXT]: "explorer.editor.placeholders.text",
  [VARIABLE_TYPE.NUMBER]: () => "0",
  [VARIABLE_TYPE.BOOLEAN]: () => "",
  [VARIABLE_TYPE.LIST]: "explorer.editor.placeholders.list",
  [VARIABLE_TYPE.MAP]: "explorer.editor.placeholders.map",
});

const BOUND_FIELDS = ["min", "max"] as const;

const fieldLabel = (label: string) => ({
  startAdornment: (
    <InputAdornment position="start" sx={{ mr: "6px", "& p": { fontSize: "11px" } }}>
      {label}
    </InputAdornment>
  ),
});

const SelectLabel: React.FC<{ children: string }> = ({ children }) => (
  <Box component="span" sx={{ mr: "6px", fontSize: "11px", color: "text.secondary" }}>
    {children}
  </Box>
);

const FieldError: React.FC<{ error: VariableDraftError | null; field: VariableDraftError["field"] }> = ({
  error,
  field,
}) =>
  error?.field === field ? (
    <Typography role="alert" sx={{ fontSize: "11px", color: "error.main" }}>
      ! {error.message}
    </Typography>
  ) : null;

export const VariableEditor: React.FC<{
  draft: VariableDraft;
  isNew: boolean;
  error: VariableDraftError | null;
  onChange: (draft: VariableDraft) => void;
  onSave: () => void;
  onCancel: () => void;
}> = ({ draft, isNew, error, onChange, onSave, onCancel }) => {
  const { t } = useTranslation();
  const changeType = useCallback(
    (type: VariableType) => {
      const { valueType, value } = toVariableDraft(createVariable(type));
      onChange({ ...draft, type, valueType, value });
    },
    [draft, onChange],
  );

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onCancel();
      } else if (e.key === "Enter" && !e.defaultPrevented && (e.target as HTMLElement).tagName === "INPUT") {
        e.preventDefault();
        onSave();
      }
    },
    [onCancel, onSave],
  );

  const handleKeyDownCapture = useCallback(
    (e: React.KeyboardEvent) => {
      // React also delivers events from portalled popovers here.
      if (!e.currentTarget.contains(e.target as Node) || !matchesShortcut(e, SAVE_SHORTCUT, IS_MAC)) return;
      e.preventDefault();
      e.stopPropagation();
      onSave();
    },
    [onSave],
  );

  return (
    <Box
      role="group"
      aria-label={isNew ? t("explorer.editor.newVariable") : t("explorer.editVariableNamed", { name: draft.name })}
      onKeyDownCapture={handleKeyDownCapture}
      onKeyDown={handleKeyDown}
      sx={{
        display: "flex",
        flexDirection: "column",
        gap: "4px",
        p: "4px 8px 6px 24px",
        backgroundColor: "tokens.raised",
        borderTop: "1px solid",
        borderBottom: "1px solid",
        borderColor: "divider",
        "& .MuiInputBase-root": { height: "24px", fontSize: "12px" },
      }}
    >
      <Box sx={{ display: "flex", alignItems: "center", gap: "4px" }}>
        <OutlinedSelect
          value={draft.type}
          onChange={(e) => changeType(e.target.value as VariableType)}
          renderValue={(type: VariableType) => (
            <>
              <VariableIcon type={type} size="small" />
              <SelectCaret />
            </>
          )}
          inputProps={{ "aria-label": t("explorer.editor.type") }}
          sx={{ flexShrink: 0, "& .MuiSelect-select": { px: "4px !important" } }}
        >
          {VariableTypes.map((type: VariableType) => (
            <MenuItem key={type} value={type} sx={{ gap: "16px", justifyContent: "space-between" }}>
              <Typography variant="body2">{VARIABLE_TYPE_LABEL[type]}</Typography>
              <VariableIcon type={type} size="small" />
            </MenuItem>
          ))}
        </OutlinedSelect>
        <TextField
          autoFocus
          size="small"
          placeholder={t("explorer.editor.namePlaceholder")}
          value={draft.name}
          onChange={(e) => onChange({ ...draft, name: e.target.value })}
          error={error?.field === "name"}
          inputProps={{ "aria-label": t("explorer.editor.name"), spellCheck: false }}
          sx={{ flex: 1, minWidth: 0 }}
        />
      </Box>
      <FieldError error={error} field="name" />
      {draft.type === VARIABLE_TYPE.BOOLEAN ? (
        <OutlinedSelect
          value={draft.value}
          onChange={(e) => onChange({ ...draft, value: e.target.value as string })}
          renderValue={(value: string) => (
            <>
              <SelectLabel>{t("explorer.editor.initial")}</SelectLabel>
              <Box component="span" sx={{ flex: 1 }}>
                {value}
              </Box>
              <SelectCaret />
            </>
          )}
          inputProps={{ "aria-label": t("explorer.editor.initialValue") }}
        >
          <MenuItem value="true">true</MenuItem>
          <MenuItem value="false">false</MenuItem>
        </OutlinedSelect>
      ) : draft.type === VARIABLE_TYPE.MAP ? (
        <Box sx={{ display: "flex", alignItems: "center", gap: "4px" }}>
          <OutlinedSelect
            value={draft.valueType ?? VARIABLE_TYPE.TEXT}
            onChange={(e) => onChange({ ...draft, valueType: e.target.value as MapValueType })}
            renderValue={(type: MapValueType) => (
              <>
                <VariableIcon type={type} size="small" />
                <SelectCaret />
              </>
            )}
            inputProps={{ "aria-label": t("explorer.editor.valueType") }}
            sx={{ flexShrink: 0, "& .MuiSelect-select": { px: "4px !important" } }}
          >
            {MapValueTypes.map((type) => (
              <MenuItem key={type} value={type} sx={{ gap: "16px", justifyContent: "space-between" }}>
                <Typography variant="body2">{t("explorer.editor.typeValues", { type: VARIABLE_TYPE_LABEL[type] })}</Typography>
                <VariableIcon type={type} size="small" />
              </MenuItem>
            ))}
          </OutlinedSelect>
          <TextField
            size="small"
            placeholder={VALUE_PLACEHOLDER[VARIABLE_TYPE.MAP]}
            value={draft.value}
            onChange={(e) => onChange({ ...draft, value: e.target.value })}
            error={error?.field === "value"}
            inputProps={{ "aria-label": t("explorer.editor.initialEntries"), spellCheck: false }}
            InputProps={fieldLabel(t("explorer.editor.initial"))}
            sx={{ flex: 1, minWidth: 0 }}
          />
        </Box>
      ) : draft.type === VARIABLE_TYPE.TEXT ? (
        <TextValueField
          value={draft.value}
          placeholder={VALUE_PLACEHOLDER[VARIABLE_TYPE.TEXT]}
          label={t("explorer.editor.initialValue")}
          onChange={(value) => onChange({ ...draft, value })}
          {...fieldLabel(t("explorer.editor.initial"))}
        />
      ) : (
        <TextField
          size="small"
          type={draft.type === VARIABLE_TYPE.NUMBER ? "number" : "text"}
          placeholder={VALUE_PLACEHOLDER[draft.type]}
          value={draft.value}
          onChange={(e) => onChange({ ...draft, value: e.target.value })}
          error={error?.field === "value"}
          inputProps={{ "aria-label": t("explorer.editor.initialValue") }}
          InputProps={fieldLabel(t("explorer.editor.initial"))}
        />
      )}
      <FieldError error={error} field="value" />
      {isBoundable(draft.type, draft.valueType) && (
        <>
          <Box sx={{ display: "flex", alignItems: "center", gap: "4px" }}>
            {BOUND_FIELDS.map((field) => (
              <TextField
                key={field}
                size="small"
                type="number"
                placeholder={t("explorer.editor.none")}
                value={draft[field]}
                onChange={(e) => onChange({ ...draft, [field]: e.target.value })}
                error={error?.field === field}
                inputProps={{ "aria-label": field === "min" ? t("explorer.editor.min") : t("explorer.editor.max") }}
                InputProps={fieldLabel(field === "min" ? t("explorer.editor.min") : t("explorer.editor.max"))}
                sx={{ flex: 1, minWidth: 0 }}
              />
            ))}
          </Box>
          <FieldError error={error} field="min" />
          <FieldError error={error} field="max" />
        </>
      )}
      <Box
        sx={{
          display: "flex",
          justifyContent: "flex-end",
          gap: "4px",
          mt: "2px",
          "& .MuiButton-root": { minWidth: 0, height: "22px", px: "6px", gap: "6px", fontSize: "11px" },
        }}
      >
        <Button variant="text" color="inherit" onClick={onCancel} aria-keyshortcuts="Escape">
          <Keycap tone="inherit">esc</Keycap>
          {t("ui.cancel")}
        </Button>
        <Button variant="contained" disableElevation onClick={onSave} aria-keyshortcuts={IS_MAC ? "Meta+Enter" : "Control+Enter"}>
          <Keycap tone="inherit">{formatShortcut(SAVE_SHORTCUT, IS_MAC)}</Keycap>
          {isNew ? t("explorer.editor.create") : t("explorer.editor.save")}
        </Button>
      </Box>
    </Box>
  );
};
