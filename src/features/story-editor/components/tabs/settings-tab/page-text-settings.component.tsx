import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Autocomplete, Box, createFilterOptions, TextField } from "@mui/material";
import { getIntlLocale } from "@i18n";
import { selectLocale, useStore } from "@store";
import { selectStory } from "@features/story-editor/store/selectors";
import { doUpdateStory } from "@features/story-editor/store/actions";
import { Hint, LabelledField, SelectCaret } from "@ui";
import {
  DEFAULT_STORY_LANGUAGE,
  formatErrorMessages,
  getLanguageOptions,
  LanguageOption,
  parseErrorMessages,
} from "@utils";
import { DEFAULT_ERROR_MESSAGES } from "../../../../../lib/engine";
import { DEFAULT_MUTE_LABEL, DEFAULT_RESTART_LABEL } from "../../../../../lib/story-view";
import { inputSx } from "../inspector-card/inspector-card.component";

const filterLanguages = createFilterOptions<LanguageOption>({
  stringify: (option) => `${option.name} ${option.nativeName ?? ""} ${option.tag}`,
});

const sameMessages = (a: string[] | undefined, b: string[] | undefined) =>
  (a ?? []).length === (b ?? []).length && (a ?? []).every((message, i) => message === b?.[i]);

export const PageTextSettings: React.FC<{ languageId: string }> = ({ languageId }) => {
  const { t } = useTranslation();
  const story = useStore(selectStory);
  const updateStory = useStore(doUpdateStory);
  const locale = useStore(selectLocale);

  const [errorDraft, setErrorDraft] = useState(() => formatErrorMessages(story.errorMessages));

  const changeErrorMessages = useCallback(
    (text: string) => {
      setErrorDraft(text);
      const errorMessages = parseErrorMessages(text);
      if (!sameMessages(errorMessages, story.errorMessages))
        updateStory({ errorMessages }, t("undo.updateErrorMessages"));
    },
    [story.errorMessages, updateStory, t],
  );

  const options = useMemo(
    () => getLanguageOptions(getIntlLocale(), story.language),
    // The names follow the editor's language.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [locale, story.language],
  );
  const language = story.language || DEFAULT_STORY_LANGUAGE;
  const value = options.find((option) => option.tag === language) ?? { tag: language, name: language };

  // Follow the story when undo or a load changes its messages; a draft that reads as them stays as typed.
  useEffect(() => {
    setErrorDraft((draft) =>
      sameMessages(parseErrorMessages(draft), story.errorMessages) ? draft : formatErrorMessages(story.errorMessages),
    );
  }, [story.errorMessages]);

  return (
    <>
      <LabelledField label={t("storySettings.language")} htmlFor={languageId}>
        <Autocomplete
          id={languageId}
          size="small"
          options={options}
          value={value}
          disableClearable
          openOnFocus
          autoHighlight
          filterOptions={filterLanguages}
          getOptionLabel={(option) => option.name}
          isOptionEqualToValue={(option, selected) => option.tag === selected.tag}
          onChange={(_e, option) => {
            const tag = option.tag === DEFAULT_STORY_LANGUAGE ? undefined : option.tag;
            if (tag !== story.language) updateStory({ language: tag }, t("undo.setStoryLanguage"));
          }}
          renderOption={(params, option) => {
            const { key, ...props } = params as React.HTMLAttributes<HTMLLIElement> & { key: string };
            return (
              <Box component="li" key={key} {...props} sx={{ gap: "12px" }}>
                <Box component="span" sx={{ flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {option.name}
                </Box>
                {option.nativeName && (
                  <Box component="span" lang={option.tag} sx={{ color: "text.secondary", whiteSpace: "nowrap", '[aria-selected="true"] &': { color: "inherit" } }}>
                    {option.nativeName}
                  </Box>
                )}
              </Box>
            );
          }}
          renderInput={(params) => (
            <TextField
              {...params}
              inputProps={{ ...params.inputProps, "aria-describedby": "story-language-hint" }}
              InputProps={{ ...params.InputProps, endAdornment: <SelectCaret /> }}
            />
          )}
          sx={{
            "& .MuiAutocomplete-inputRoot": { height: "30px", padding: "0 10px !important", fontSize: "12px" },
            "& .MuiAutocomplete-inputRoot .MuiAutocomplete-input": { padding: "0 !important" },
          }}
        />
        <Hint id="story-language-hint">{t("storySettings.languageHint")}</Hint>
      </LabelledField>
      <LabelledField label={t("storySettings.restartButton")} htmlFor="story-restart-label">
        <TextField
          id="story-restart-label"
          size="small"
          fullWidth
          value={story.restartLabel ?? ""}
          placeholder={DEFAULT_RESTART_LABEL}
          inputProps={{ dir: "auto" }}
          onChange={(e) =>
            updateStory({ restartLabel: e.target.value.trim() ? e.target.value : undefined }, t("undo.setRestartLabel"))
          }
          sx={inputSx}
        />
      </LabelledField>
      {!!story.sounds?.length && (
        <LabelledField label={t("storySettings.muteButton")} htmlFor="story-mute-label">
          <TextField
            id="story-mute-label"
            size="small"
            fullWidth
            value={story.muteLabel ?? ""}
            placeholder={DEFAULT_MUTE_LABEL}
            inputProps={{ dir: "auto" }}
            onChange={(e) =>
              updateStory({ muteLabel: e.target.value.trim() ? e.target.value : undefined }, t("undo.setMuteLabel"))
            }
            sx={inputSx}
          />
        </LabelledField>
      )}
      <LabelledField label={t("storySettings.errorMessages")} htmlFor="story-error-messages">
        <TextField
          id="story-error-messages"
          size="small"
          fullWidth
          multiline
          minRows={2}
          value={errorDraft}
          placeholder={DEFAULT_ERROR_MESSAGES[0]}
          onChange={(e) => changeErrorMessages(e.target.value)}
          inputProps={{ dir: "auto", "aria-describedby": "story-error-messages-hint" }}
          sx={{
            "& .MuiInputBase-root": { padding: "6px 10px", fontSize: "12px", lineHeight: "18px" },
          }}
        />
        <Hint id="story-error-messages-hint">{t("storySettings.errorMessagesHint")}</Hint>
      </LabelledField>
    </>
  );
};
