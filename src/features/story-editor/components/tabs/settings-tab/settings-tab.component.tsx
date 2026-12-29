import React, { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Box, Button, MenuItem, TextField, Typography } from "@mui/material";
import { selectEditRunPane, selectLayout, selectSetLayout, SettingsField, useStore } from "@store";
import { selectLoadCount, selectStory } from "@features/story-editor/store/selectors";
import { doSetMeaningModel, doUpdateStory } from "@features/story-editor/store/actions";
import {
  BracesIcon,
  Checkbox,
  CodeIcon,
  FieldRow,
  Hint,
  LabelledField,
  OutlinedSelect,
  PercentField,
  Section,
  SelectCaret,
  TextValueField,
  ThemePreview,
  TypewriterSpeedField,
} from "@ui";
import { getCssSummary, getScriptSummary } from "@utils";
import { MEANING_MODEL_LABEL } from "@models";
import { getMeaningModelInfo, MEANING_MODELS } from "../../../../../meaning-models";
import { DEFAULT_THEME_ID, themes } from "../../../../../themes";
import { inputSx } from "../inspector-card/inspector-card.component";
import { AdvancedSettings } from "./advanced-settings.component";
import { IconField } from "./icon-field.component";
import { PageTextSettings } from "./page-text-settings.component";

type SettingsSection = "story" | "look" | "reader" | "pageText" | "replies" | "script" | "advanced";

const SECTIONS: SettingsSection[] = ["story", "look", "reader", "pageText", "replies", "script", "advanced"];

/** Each field the Export view's summary can go to: its section, and the id of what takes focus. */
const FIELDS: Record<SettingsField, { section: SettingsSection; id: string }> = {
  icon: { section: "story", id: "story-icon" },
  theme: { section: "look", id: "story-theme" },
  customCss: { section: "look", id: "story-custom-css" },
  script: { section: "script", id: "story-script" },
  typewriter: { section: "reader", id: "story-typewriter" },
  rememberProgress: { section: "reader", id: "story-remember-progress" },
  language: { section: "pageText", id: "story-language" },
  meaningModel: { section: "replies", id: "story-meaning-model" },
};

const descriptionSx = {
  "& .MuiInputBase-root": { height: "30px" },
  "& .MuiInputBase-input": { padding: "0 10px" },
};

const REPLIES_LABEL_WIDTH = 104;

const CodeButton: React.FC<{
  id: string;
  label: string;
  icon: React.ReactNode;
  summary: string;
  onClick: () => void;
}> = ({ id, label, icon, summary, onClick }) => (
  <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", columnGap: "10px", rowGap: "4px" }}>
    <Button
      id={id}
      variant="outlined"
      onClick={onClick}
      startIcon={icon}
      sx={{
        height: "30px",
        flexShrink: 0,
        fontSize: "12px",
        whiteSpace: "nowrap",
        "&, &:hover": { borderColor: "currentColor" },
      }}
    >
      {label}
    </Button>
    {summary && (
      <Typography variant="subtitle2" component="span">
        {summary}
      </Typography>
    )}
  </Box>
);

export const SettingsTab: React.FC = () => {
  const { t } = useTranslation();
  const story = useStore(selectStory);
  const loadCount = useStore(selectLoadCount);
  const updateStory = useStore(doUpdateStory);
  const setMeaningModel = useStore(doSetMeaningModel);
  const editRunPane = useStore(selectEditRunPane);
  const { settingsFocus } = useStore(selectLayout);
  const setLayout = useStore(selectSetLayout);

  const [collapsed, setCollapsed] = useState<Set<SettingsSection>>(() => new Set());

  const toggle = useCallback(
    (key: SettingsSection) =>
      setCollapsed((current) => {
        const next = new Set(current);
        if (!next.delete(key)) next.add(key);
        return next;
      }),
    [],
  );

  const handleChange = useCallback(
    (field: "title", name: string) => (e: React.ChangeEvent<HTMLInputElement>) =>
      updateStory({ [field]: e.target.value }, name),
    [updateStory],
  );

  const themeId = story.theme ?? DEFAULT_THEME_ID;
  const theme = themes.find((t) => t.id === themeId);
  const cssSummary = getCssSummary(story.customCss);
  const scriptSummary = getScriptSummary(story.script);
  const meaningModel = getMeaningModelInfo(story.meaningModel);

  // Going to a field from Export: open its section, then focus it once it has rendered.
  useEffect(() => {
    if (!settingsFocus) return;
    const { section, id } = FIELDS[settingsFocus];
    if (collapsed.has(section)) return toggle(section);
    const element = document.getElementById(id);
    element?.scrollIntoView({ block: "nearest" });
    element?.focus();
    setLayout({ settingsFocus: null });
  }, [settingsFocus, collapsed, toggle, setLayout]);

  const bodies: Record<SettingsSection, React.ReactNode> = {
    story: (
      <>
        <LabelledField label={t("storySettings.title")} htmlFor="story-title">
          <TextField
            id="story-title"
            size="small"
            fullWidth
            value={story.title ?? ""}
            onChange={handleChange("title", t("undo.updateStoryTitle"))}
            sx={inputSx}
          />
        </LabelledField>
        <LabelledField label={t("storySettings.description")} htmlFor="story-blurb">
          <TextValueField
            // A story loaded with the popover open closes it, so its draft can't land in the new story.
            key={loadCount}
            id="story-blurb"
            value={story.blurb ?? ""}
            placeholder=""
            describedBy="story-blurb-hint"
            label={t("storySettings.description")}
            onChange={(blurb) => updateStory({ blurb }, t("undo.updateStoryDescription"))}
            sx={descriptionSx}
          />
          <Hint id="story-blurb-hint">{t("storySettings.descriptionHint")}</Hint>
        </LabelledField>
        <IconField id={FIELDS.icon.id} />
      </>
    ),
    look: (
      <>
        <LabelledField label={t("storySettings.theme")} labelId="story-theme-label">
          <OutlinedSelect
            id={FIELDS.theme.id}
            value={themeId}
            onChange={(e) => updateStory({ theme: e.target.value as string }, t("undo.updateStoryTheme"))}
            renderValue={() => (
              <>
                {theme?.name ?? themeId}
                <SelectCaret />
              </>
            )}
            labelId="story-theme-label"
            sx={{ width: "100%", height: "30px", fontSize: "12px" }}
          >
            {themes.map((th) => (
              <MenuItem key={th.id} value={th.id}>
                {th.name}
              </MenuItem>
            ))}
          </OutlinedSelect>
          <Box sx={{ border: "1px solid", borderColor: "divider" }}>
            <ThemePreview themeId={themeId} />
          </Box>
        </LabelledField>
        <LabelledField label={t("storySettings.customCss")}>
          <CodeButton
            id={FIELDS.customCss.id}
            label={t("storySettings.editCustomCss")}
            icon={<CodeIcon sx={{ fontSize: "12px" }} />}
            summary={cssSummary}
            onClick={() => editRunPane("style")}
          />
          <Hint>{t("storySettings.customCssHint")}</Hint>
        </LabelledField>
      </>
    ),
    reader: (
      <>
        <Box sx={{ display: "flex", flexDirection: "column", gap: "6px" }}>
          <Checkbox
            id={FIELDS.typewriter.id}
            label={t("storySettings.typewriter")}
            hint={t("storySettings.typewriterHint")}
            checked={story.typewriter === true}
            onChange={(checked) => updateStory({ typewriter: checked ? true : undefined }, t("undo.setTypewriter"))}
          />
          {story.typewriter && (
            <TypewriterSpeedField
              value={story.typewriterSpeed}
              onChange={(typewriterSpeed) => updateStory({ typewriterSpeed }, t("undo.setTypewriterSpeed"))}
            />
          )}
        </Box>
        <Checkbox
          id={FIELDS.rememberProgress.id}
          label={t("storySettings.rememberProgress")}
          hint={t("storySettings.rememberProgressHint")}
          checked={story.rememberProgress !== false}
          onChange={(checked) =>
            updateStory({ rememberProgress: checked ? undefined : false }, t("undo.setRememberProgress"))
          }
        />
      </>
    ),
    replies: (
      <>
        <FieldRow
          label={t("storySettings.meaningModel")}
          labelId="story-meaning-model-label"
          labelWidth={REPLIES_LABEL_WIDTH}
          below={<Hint id="story-meaning-model-hint">{t("storySettings.meaningModelHint")}</Hint>}
        >
          <OutlinedSelect
            id={FIELDS.meaningModel.id}
            value={meaningModel.id}
            onChange={(e) => {
              const id = e.target.value as string;
              if (id !== meaningModel.id) setMeaningModel(id === MEANING_MODELS[0].id ? undefined : id);
            }}
            renderValue={() => (
              <>
                {MEANING_MODEL_LABEL[meaningModel.id]}
                <SelectCaret />
              </>
            )}
            labelId="story-meaning-model-label"
            inputProps={{ "aria-describedby": "story-meaning-model-hint" }}
            sx={{ width: "100%", height: "30px", fontSize: "12px" }}
          >
            {MEANING_MODELS.map((m) => (
              <MenuItem key={m.id} value={m.id}>
                {MEANING_MODEL_LABEL[m.id]}
              </MenuItem>
            ))}
          </OutlinedSelect>
        </FieldRow>
        <FieldRow
          label={t("storySettings.matchAt")}
          htmlFor="story-similarity"
          labelWidth={REPLIES_LABEL_WIDTH}
          below={<Hint id="story-similarity-hint">{t("storySettings.similarityHint")}</Hint>}
        >
          <PercentField
            id="story-similarity"
            value={story.meaningThreshold}
            placeholder={meaningModel.threshold}
            describedBy="story-similarity-hint"
            onChange={(meaningThreshold) => updateStory({ meaningThreshold }, t("undo.setMeaningThreshold"))}
          />
        </FieldRow>
      </>
    ),
    pageText: <PageTextSettings languageId={FIELDS.language.id} />,
    script: (
      <Box sx={{ display: "flex", flexDirection: "column", gap: "4px" }}>
        <CodeButton
          id={FIELDS.script.id}
          label={t("storySettings.editScript")}
          icon={<BracesIcon sx={{ fontSize: "12px" }} />}
          summary={scriptSummary}
          onClick={() => editRunPane("script")}
        />
        <Hint>{t("storySettings.scriptHint")}</Hint>
      </Box>
    ),
    advanced: <AdvancedSettings />,
  };

  return (
    <Box sx={{ display: "flex", flexDirection: "column" }}>
      {SECTIONS.map((key) => (
        <Section
          key={key}
          title={t(`storySettings.sections.${key}`)}
          titleId={`story-settings-${key}`}
          open={!collapsed.has(key)}
          onToggle={() => toggle(key)}
          bodySx={{ gap: "14px" }}
        >
          {bodies[key]}
        </Section>
      ))}
    </Box>
  );
};
