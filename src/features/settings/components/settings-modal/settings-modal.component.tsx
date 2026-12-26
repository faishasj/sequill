import React, { useCallback, useEffect, useId, useState } from "react";
import {
  Box,
  Button,
  Dialog,
  MenuItem,
  Tab,
  Tabs,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from "@mui/material";
import { useTranslation } from "react-i18next";
import {
  Checkbox,
  ComputerIcon,
  ContrastIcon,
  FieldLabel,
  Hint,
  ModalFooter,
  MoonIcon,
  MouseSolidIcon,
  OutlinedSelect,
  PercentField,
  Section,
  SelectCaret,
  SkipForwardSolidIcon,
  SunIcon,
  TextCursorInputGlyphIcon,
  TypewriterSpeedField,
} from "@ui";
import { LANGUAGE_SETTINGS, LanguageSetting, LOCALE_NAME, MessageKey, resolveLocale } from "@i18n";
import {
  MEANING_MODEL_LABEL,
  NEW_NODE_SIZE_LIMITS,
  NewNodeDefaults,
  NewNodePathType,
  NewStoryDefaults,
  PATH_TYPE,
} from "@models";
import {
  ColorModeSetting,
  ImagePosition,
  PathDrop,
  selectLayout,
  selectSetLayout,
  selectUserData,
  UiScale,
  UserData,
  useStore,
} from "@store";
import { ColorMode, resolveColorMode } from "../../../../color-mode";
import { ExportFormat } from "../../../../export-files";
import { getMeaningModelInfo, MEANING_MODELS } from "../../../../meaning-models";
import { TITLE_BAR_HEIGHT } from "../../../../window-chrome";
import { IS_WEB } from "../../../../platform";
import { updatesOnPlatform } from "../../../../updates";

/** Updates are available only on supported desktop platforms. */
const UPDATES_SHOWN = !IS_WEB && updatesOnPlatform(navigator.platform);

const PATH_TYPE_ICON_SX = { fontSize: "12px", color: "secondary.main" };

const PATH_TYPE_HINT: Record<NewNodePathType, MessageKey> = {
  [PATH_TYPE.TEXT]: "inspector.paths.textHint",
  [PATH_TYPE.BUTTON]: "inspector.paths.choiceHint",
  [PATH_TYPE.AUTO]: "inspector.paths.autoHint",
};

/** The body's height, the tallest tab's, so the modal keeps its size as tabs change. */
const SETTINGS_BODY_HEIGHT = "450px";

const SETTINGS_TABS = [
  { id: "general", label: "settings.general" },
  { id: "appearance", label: "settings.appearance" },
  { id: "canvas", label: "settings.canvas" },
  { id: "defaults", label: "settings.defaults" },
] as const satisfies readonly { id: string; label: MessageKey }[];

type SettingsTab = (typeof SETTINGS_TABS)[number]["id"];

const SettingPanel: React.FC<{
  id: string;
  tabId: string;
  children: React.ReactNode;
}> = ({ id, tabId, children }) => (
  <Box role="tabpanel" id={id} aria-labelledby={tabId}>
    {children}
  </Box>
);

const SettingSection: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => {
  const titleId = useId();
  return (
    <Section title={title} titleId={titleId} gutter={16} bodySx={{ p: 0, gap: 0 }}>
      {children}
    </Section>
  );
};

const SettingGroup: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <Box
    sx={{
      py: "4px",
      "&:not(:last-of-type)": { borderBottom: "1px solid", borderColor: "divider" },
      "& > div": { minHeight: "40px", py: "4px" },
      "& > div:not(:last-of-type)": { borderBottom: 0 },
      "& > div + div > div:first-of-type": { pl: "16px" },
    }}
  >
    {children}
  </Box>
);

const SettingRow: React.FC<{
  label: string;
  labelId?: string;
  htmlFor?: string;
  hint?: string;
  hintId?: string;
  /** Lines the label up with the first line of a control taller than it. */
  alignTop?: boolean;
  children: React.ReactNode;
}> = ({ label, labelId, htmlFor, hint, hintId, alignTop, children }) => (
  <Box
    sx={{
      minHeight: "48px",
      py: "8px",
      boxSizing: "border-box",
      display: "flex",
      alignItems: alignTop ? "flex-start" : "center",
      justifyContent: "space-between",
      gap: "16px",
      px: "16px",
      "&:not(:last-of-type)": { borderBottom: "1px solid", borderColor: "divider" },
    }}
  >
    <Box sx={{ minWidth: 0, display: "flex", flexDirection: "column", gap: "2px", ...(alignTop && { pt: "1px" }) }}>
      <FieldLabel id={labelId} htmlFor={htmlFor}>
        {label}
      </FieldLabel>
      {hint && <Hint id={hintId}>{hint}</Hint>}
    </Box>
    {children}
  </Box>
);

interface Choice<T> {
  value: T;
  label: string;
  icon?: React.ReactNode;
}

const ChoiceRow = <T extends string | boolean>({
  label,
  hint,
  value,
  choices,
  onChange,
}: {
  label: string;
  hint?: string;
  value: T;
  choices: Choice<T>[];
  onChange: (value: T) => void;
}) => {
  const hintId = useId();
  return (
    <SettingRow label={label} hint={hint} hintId={hintId}>
      <ToggleButtonGroup
        exclusive
        size="small"
        value={value}
        aria-describedby={hint ? hintId : undefined}
        onChange={(_event, next: T | null) => {
          if (next !== null) onChange(next);
        }}
        aria-label={label}
        sx={{ display: "inline-grid", gridAutoFlow: "column", gridAutoColumns: "1fr" }}
      >
        {choices.map((choice) => (
          <ToggleButton
            key={String(choice.value)}
            value={choice.value}
            sx={{ gap: "6px", px: "12px" }}
          >
            {choice.icon}
            {choice.label}
          </ToggleButton>
        ))}
      </ToggleButtonGroup>
    </SettingRow>
  );
};

const SelectRow = <T extends string>({
  label,
  hint,
  value,
  choices,
  onChange,
}: {
  label: string;
  hint?: string;
  value: T;
  choices: Choice<T>[];
  onChange: (value: T) => void;
}) => {
  const hintId = useId();
  const choiceContent = (choice: Choice<T> | undefined) => (
    <Box component="span" sx={{ display: "flex", alignItems: "center", gap: "8px", minWidth: 0 }}>
      {choice?.icon}
      <Box component="span" sx={{ overflow: "hidden", textOverflow: "ellipsis" }}>
        {choice?.label}
      </Box>
    </Box>
  );
  return (
    <SettingRow label={label} hint={hint} hintId={hintId}>
      <OutlinedSelect
        value={value}
        onChange={(e) => onChange(e.target.value as T)}
        inputProps={{ "aria-label": label }}
        SelectDisplayProps={{ "aria-describedby": hint ? hintId : undefined }}
        renderValue={(selected: T) => (
          <>
            {choiceContent(choices.find((choice) => choice.value === selected))}
            <SelectCaret />
          </>
        )}
        sx={{ width: "200px", flexShrink: 0, height: "30px", fontSize: "12px" }}
      >
        {choices.map((choice) => (
          <MenuItem key={choice.value} value={choice.value}>
            {choiceContent(choice)}
          </MenuItem>
        ))}
      </OutlinedSelect>
    </SettingRow>
  );
};

/** A whole number of pixels, committed on Enter or blur and kept within its limits. */
const SizeField: React.FC<{
  value: number;
  limits: { min: number; max: number };
  label: string;
  onChange: (value: number) => void;
}> = ({ value, limits, label, onChange }) => {
  const [draft, setDraft] = useState(String(value));

  useEffect(() => setDraft(String(value)), [value]);

  const commit = useCallback(() => {
    const parsed = Math.round(Number(draft));
    const next =
      Number.isFinite(parsed) && draft.trim() !== ""
        ? Math.min(limits.max, Math.max(limits.min, parsed))
        : value;
    setDraft(String(next));
    if (next !== value) onChange(next);
  }, [draft, limits, value, onChange]);

  return (
    <TextField
      value={draft}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          commit();
        }
      }}
      inputProps={{
        "aria-label": label,
        inputMode: "numeric",
        min: limits.min,
        max: limits.max,
      }}
      sx={{
        width: "64px",
        "& .MuiInputBase-root": { height: "30px", fontSize: "12px" },
        "& .MuiInputBase-input": { padding: "0 10px", textAlign: "right" },
      }}
    />
  );
};

export const SettingsModal: React.FC = () => {
  const { t } = useTranslation();
  const userData = useStore(selectUserData);
  const systemColorMode = useStore((state) =>
    resolveColorMode("system", state.layout.systemAppearance),
  );
  const setUserData = useStore((state) => state.setUserData);
  const { settingsOpen, systemLanguages } = useStore(selectLayout);
  const setLayout = useStore(selectSetLayout);
  const titleId = useId();
  const tabsId = useId();
  const [tab, setTab] = useState<SettingsTab>("general");
  const replyMatchingId = useId();
  const readerId = useId();
  const matchAtId = useId();
  const matchAtHintId = useId();

  const handleClose = useCallback(() => setLayout({ settingsOpen: false }), [setLayout]);

  const update = useCallback(
    (patch: Partial<UserData>) => {
      setUserData(patch);
      window.menuAPI.saveUserData({ ...userData, ...patch });
    },
    [userData, setUserData],
  );

  const updateNewNodes = useCallback(
    (patch: Partial<NewNodeDefaults>) => update({ newNodes: { ...userData.newNodes, ...patch } }),
    [update, userData.newNodes],
  );

  // Keys set to undefined drop out, so userData.json stores only what differs from the default.
  const updateNewStories = useCallback(
    (patch: Partial<NewStoryDefaults>) => {
      const merged: NewStoryDefaults = { ...userData.newStories, ...patch };
      const newStories = Object.fromEntries(
        Object.entries(merged).filter(([, value]) => value !== undefined),
      ) as NewStoryDefaults;
      update({ newStories });
    },
    [update, userData.newStories],
  );

  const meaningModel = getMeaningModelInfo(userData.newStories.meaningModel);

  const colorModeName: Record<ColorMode, string> = {
    light: t("settings.light"),
    dark: t("settings.dark"),
    "high-contrast": t("settings.highContrast"),
  };

  const languageName = useCallback(
    (setting: LanguageSetting) =>
      setting === "system"
        ? t("settings.systemLanguage", {
            language: LOCALE_NAME[resolveLocale("system", systemLanguages)],
          })
        : LOCALE_NAME[setting],
    [t, systemLanguages],
  );

  return (
    <Dialog
      open={settingsOpen}
      onClose={handleClose}
      maxWidth={false}
      aria-labelledby={titleId}
      PaperProps={{
        sx: {
          width: "580px",
          maxWidth: "calc(100vw - 32px)",
          backgroundColor: "background.paper",
        },
      }}
    >
      <Box
        sx={{
          height: `${TITLE_BAR_HEIGHT}px`,
          flexShrink: 0,
          display: "flex",
          alignItems: "center",
          px: "16px",
          borderBottom: "1px solid",
          borderColor: "divider",
          backgroundColor: "tokens.chrome",
        }}
      >
        <Typography id={titleId} component="h2" noWrap sx={{ fontWeight: 500, fontSize: "13px" }}>
          {t("settings.title")}
        </Typography>
      </Box>
      <Tabs value={tab} onChange={(_, value: SettingsTab) => setTab(value)} aria-label={t("settings.title")}>
        {SETTINGS_TABS.map(({ id, label }) => (
          <Tab
            key={id}
            value={id}
            label={t(label)}
            id={`${tabsId}-${id}`}
            aria-controls={`${tabsId}-${id}-panel`}
          />
        ))}
      </Tabs>
      <Box
        sx={{
          flex: "1 1 auto",
          height: SETTINGS_BODY_HEIGHT,
          minHeight: 0,
          overflowY: "auto",
          borderBottom: "1px solid",
          borderColor: "divider",
        }}
      >
        {tab === "general" && (
          <SettingPanel id={`${tabsId}-general-panel`} tabId={`${tabsId}-general`}>
            <SelectRow<LanguageSetting>
              label={t("settings.language")}
              value={userData.language}
              onChange={(language) => update({ language })}
              choices={LANGUAGE_SETTINGS.map((setting) => ({
                value: setting,
                label: languageName(setting),
              }))}
            />
            <ChoiceRow<boolean>
              label={t("settings.autosave")}
              value={userData.autosave}
              onChange={(autosave) => update({ autosave })}
              choices={[
                { value: true, label: t("settings.on") },
                { value: false, label: t("settings.off") },
              ]}
            />
            {UPDATES_SHOWN && (
              <ChoiceRow<boolean>
                label={t("settings.updates")}
                hint={t("settings.updatesHint")}
                value={userData.checkForUpdates}
                onChange={(checkForUpdates) => update({ checkForUpdates })}
                choices={[
                  { value: true, label: t("settings.on") },
                  { value: false, label: t("settings.off") },
                ]}
              />
            )}
          </SettingPanel>
        )}

        {tab === "appearance" && (
          <SettingPanel id={`${tabsId}-appearance-panel`} tabId={`${tabsId}-appearance`}>
            <SelectRow<ColorModeSetting>
              label={t("settings.colorMode")}
              value={userData.colorMode}
              onChange={(colorMode) => update({ colorMode })}
              choices={[
                {
                  value: "system",
                  label: t("settings.systemColorMode", {
                    mode: colorModeName[systemColorMode],
                  }),
                  icon: <ComputerIcon fontSize="small" />,
                },
                {
                  value: "light",
                  label: colorModeName.light,
                  icon: <SunIcon fontSize="small" />,
                },
                {
                  value: "dark",
                  label: colorModeName.dark,
                  icon: <MoonIcon fontSize="small" />,
                },
                {
                  value: "high-contrast",
                  label: colorModeName["high-contrast"],
                  icon: <ContrastIcon fontSize="small" />,
                },
              ]}
            />
            <ChoiceRow<UiScale>
              label={t("settings.textSize")}
              value={userData.uiScale}
              onChange={(uiScale) => update({ uiScale })}
              choices={[
                { value: "small", label: t("settings.small") },
                { value: "default", label: t("settings.default") },
                { value: "large", label: t("settings.large") },
              ]}
            />
          </SettingPanel>
        )}

        {tab === "canvas" && (
          <SettingPanel id={`${tabsId}-canvas-panel`} tabId={`${tabsId}-canvas`}>
            <SelectRow<ImagePosition>
              label={t("settings.images")}
              hint={t("settings.imagesHint")}
              value={userData.imagePosition}
              onChange={(imagePosition) => update({ imagePosition })}
              choices={[
                { value: "right", label: t("settings.right") },
                { value: "left", label: t("settings.left") },
                { value: "above", label: t("settings.above") },
                { value: "below", label: t("settings.below") },
              ]}
            />
            <SelectRow<PathDrop>
              label={t("settings.pathDrop")}
              hint={t("settings.pathDropHint")}
              value={userData.pathDrop}
              onChange={(pathDrop) => update({ pathDrop })}
              choices={[
                { value: "node", label: t("settings.addNode") },
                { value: "fork", label: t("settings.addFork") },
                { value: "ask", label: t("settings.askEachTime") },
              ]}
            />
          </SettingPanel>
        )}

        {tab === "defaults" && (
          <SettingPanel id={`${tabsId}-defaults-panel`} tabId={`${tabsId}-defaults`}>
            <SettingSection title={t("settings.newStories")}>
              <SettingGroup>
                <SelectRow<string>
                  label={t("storySettings.meaningModel")}
                  hint={t("storySettings.meaningModelHint")}
                  value={meaningModel.id}
                  onChange={(id) => {
                    // A minimum set for one model's scores is wrong for another's.
                    if (id !== meaningModel.id)
                      updateNewStories({
                        meaningModel: id === MEANING_MODELS[0].id ? undefined : id,
                        meaningThreshold: undefined,
                      });
                  }}
                  choices={MEANING_MODELS.map((model) => ({
                    value: model.id,
                    label: MEANING_MODEL_LABEL[model.id],
                  }))}
                />
                <SettingRow
                  label={t("storySettings.matchAt")}
                  htmlFor={matchAtId}
                  hint={t("storySettings.similarityHint")}
                  hintId={matchAtHintId}
                >
                  <PercentField
                    id={matchAtId}
                    describedBy={matchAtHintId}
                    value={userData.newStories.meaningThreshold}
                    placeholder={meaningModel.threshold}
                    onChange={(meaningThreshold) => updateNewStories({ meaningThreshold })}
                  />
                </SettingRow>
              </SettingGroup>
              <ChoiceRow<ExportFormat>
                label={t("settings.exportFormat")}
                hint={t(userData.exportFormat === "zip" ? "export.zipHint" : "export.htmlHint")}
                value={userData.exportFormat}
                onChange={(exportFormat) => update({ exportFormat })}
                choices={[
                  { value: "html", label: t("export.htmlFile") },
                  { value: "zip", label: t("export.zip") },
                ]}
              />
              <SettingRow label={t("storySettings.sections.reader")} labelId={readerId} alignTop>
                <Box
                  role="group"
                  aria-labelledby={readerId}
                  sx={{
                    display: "flex",
                    flexDirection: "column",
                    gap: "12px",
                    "& .MuiFormControlLabel-root": { mr: 0 },
                  }}
                >
                  <Box sx={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                    <Checkbox
                      label={t("storySettings.typewriter")}
                      hint={t("storySettings.typewriterHint")}
                      checked={userData.newStories.typewriter === true}
                      onChange={(checked) => updateNewStories({ typewriter: checked ? true : undefined })}
                    />
                    {userData.newStories.typewriter && (
                      <TypewriterSpeedField
                        value={userData.newStories.typewriterSpeed}
                        onChange={(typewriterSpeed) => updateNewStories({ typewriterSpeed })}
                      />
                    )}
                  </Box>
                  <Checkbox
                    label={t("storySettings.rememberProgress")}
                    hint={t("storySettings.rememberProgressHint")}
                    checked={userData.newStories.rememberProgress !== false}
                    onChange={(checked) => updateNewStories({ rememberProgress: checked ? undefined : false })}
                  />
                </Box>
              </SettingRow>
            </SettingSection>
            <SettingSection title={t("settings.newNodes")}>
              <SelectRow<NewNodePathType>
                label={t("inspector.paths.pathType")}
                hint={t(PATH_TYPE_HINT[userData.newNodes.pathType])}
                value={userData.newNodes.pathType}
                onChange={(pathType) => updateNewNodes({ pathType })}
                choices={[
                  {
                    value: PATH_TYPE.TEXT,
                    label: t("inspector.paths.text"),
                    icon: <TextCursorInputGlyphIcon sx={PATH_TYPE_ICON_SX} />,
                  },
                  {
                    value: PATH_TYPE.BUTTON,
                    label: t("inspector.paths.choice"),
                    icon: <MouseSolidIcon sx={PATH_TYPE_ICON_SX} />,
                  },
                  {
                    value: PATH_TYPE.AUTO,
                    label: t("inspector.paths.auto"),
                    icon: <SkipForwardSolidIcon sx={PATH_TYPE_ICON_SX} />,
                  },
                ]}
              />
              <SettingRow label={t("settings.size")}>
                <Box sx={{ display: "flex", alignItems: "center", gap: "8px" }}>
                  <SizeField
                    label={t("settings.width")}
                    value={userData.newNodes.width}
                    limits={NEW_NODE_SIZE_LIMITS.width}
                    onChange={(width) => updateNewNodes({ width })}
                  />
                  <Typography variant="body2" color="text.secondary" aria-hidden="true">
                    ×
                  </Typography>
                  <SizeField
                    label={t("settings.height")}
                    value={userData.newNodes.height}
                    limits={NEW_NODE_SIZE_LIMITS.height}
                    onChange={(height) => updateNewNodes({ height })}
                  />
                </Box>
              </SettingRow>
              <SettingRow label={t("settings.replyMatching")} labelId={replyMatchingId} alignTop>
                <Box
                  role="group"
                  aria-labelledby={replyMatchingId}
                  sx={{
                    display: "flex",
                    flexDirection: "column",
                    "& .MuiFormControlLabel-root": { mr: 0 },
                  }}
                >
                  <Checkbox
                    label={t("inspector.paths.ignoreCapitalization")}
                    checked={userData.newNodes.ignoreCapitalisation}
                    onChange={(ignoreCapitalisation) => updateNewNodes({ ignoreCapitalisation })}
                  />
                  <Checkbox
                    label={t("inspector.paths.ignorePunctuation")}
                    checked={userData.newNodes.ignorePunctuation}
                    onChange={(ignorePunctuation) => updateNewNodes({ ignorePunctuation })}
                  />
                </Box>
              </SettingRow>
            </SettingSection>
          </SettingPanel>
        )}
      </Box>
      <ModalFooter>
        <Button size="small" variant="contained" disableElevation onClick={handleClose}>
          {t("settings.done")}
        </Button>
      </ModalFooter>
    </Dialog>
  );
};
