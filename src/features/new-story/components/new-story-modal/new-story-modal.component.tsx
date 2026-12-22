import React, { useId, useState } from "react";
import { Box, Button, TextField } from "@mui/material";
import { useTranslation } from "react-i18next";
import { Story } from "@models";
import { selectUserData, useStore } from "@store";
import { LabelledField, Modal, ModalFooter, ThemePreview, ThemeSelect } from "@ui";
import { DEFAULT_STORY_TITLE, newStory } from "../../../../store/initial";
import { DEFAULT_THEME_ID } from "../../../../themes";

interface NewStoryModalProps {
  open: boolean;
  onCreate: (story: Story) => void;
  onClose: () => void;
}

const NewStoryForm: React.FC<Omit<NewStoryModalProps, "open">> = ({ onCreate, onClose }) => {
  const { t } = useTranslation();
  const { newNodes, newStories } = useStore(selectUserData);
  const titleId = useId();
  const themeLabelId = useId();
  const [title, setTitle] = useState("");
  const [theme, setTheme] = useState(DEFAULT_THEME_ID);
  const previewTitle = title.trim() || DEFAULT_STORY_TITLE;

  const handleCreate = () => onCreate(newStory(newNodes, newStories, { title, theme }));

  return (
    <>
      <Box sx={{ display: "flex", flexDirection: "column", gap: "16px", p: "14px 12px 16px" }}>
        <LabelledField label={t("storySettings.title")} htmlFor={titleId}>
          <TextField
            id={titleId}
            autoFocus
            fullWidth
            size="small"
            value={title}
            placeholder={DEFAULT_STORY_TITLE}
            onChange={(e) => setTitle(e.target.value)}
            onKeyDown={(e) => {
              if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
              e.preventDefault();
              handleCreate();
            }}
            sx={{
              "& .MuiInputBase-root": { height: "30px", fontSize: "12px" },
              "& .MuiInputBase-input": { padding: "0 10px" },
            }}
          />
        </LabelledField>
        <LabelledField label={t("storySettings.theme")} labelId={themeLabelId}>
          <ThemeSelect value={theme} onChange={setTheme} labelId={themeLabelId} previewTitle={previewTitle} />
          <Box sx={{ border: "1px solid", borderColor: "divider" }}>
            <ThemePreview themeId={theme} title={previewTitle} />
          </Box>
        </LabelledField>
      </Box>
      <ModalFooter>
        <Button size="small" onClick={onClose}>
          {t("ui.cancel")}
        </Button>
        <Button size="small" variant="contained" disableElevation onClick={handleCreate}>
          {t("newStory.create")}
        </Button>
      </ModalFooter>
    </>
  );
};

/** Asks for a new story's title and theme; the fields start blank each time it opens. */
export const NewStoryModal: React.FC<NewStoryModalProps> = ({ open, onCreate, onClose }) => {
  const { t } = useTranslation();
  return (
    <Modal open={open} onClose={onClose} title={t("newStory.title")} width={440}>
      <NewStoryForm onCreate={onCreate} onClose={onClose} />
    </Modal>
  );
};
