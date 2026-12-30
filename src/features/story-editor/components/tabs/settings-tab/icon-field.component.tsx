import { useTranslation } from "react-i18next";
import React, { useCallback, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Box, ButtonBase, Typography } from "@mui/material";
import { useStore } from "@store";
import { selectImages, selectStory } from "@features/story-editor/store/selectors";
import { doUpdateStory } from "@features/story-editor/store/actions";
import { CloseIcon, Hint, LabelledField, SelectCaret } from "@ui";
import { addImageFiles, DEFAULT_ICON, getStoryIcon } from "@utils";
import { useImagePicker } from "../../../hooks/use-image-picker";
import { RowAction } from "../../explorer/explorer-rows.component";
import { IconWarnings } from "../../icon-warnings";
import { ImagePicker } from "../../image-picker";

export const IconField: React.FC<{ id: string }> = ({ id }) => {
  const { t } = useTranslation();
  const { icon, images } = useStore(selectStory);
  const updateStory = useStore(doUpdateStory);
  const pickImage = useImagePicker();
  const ref = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);

  const image = useMemo(() => getStoryIcon({ icon, images }), [icon, images]);
  const hasImages = !!images?.length;

  const close = () => {
    // The open picker would take the focus back.
    flushSync(() => setOpen(false));
    ref.current?.focus();
  };

  const pick = (imageId: string) => {
    if (imageId !== icon) updateStory({ icon: imageId }, t("undo.setStoryIcon"));
    close();
  };

  const add = useCallback(async () => {
    const file = await pickImage();
    if (!file) return;
    const { addImage, beginBatch, commitBatch } = useStore.getState();
    const { added, ids } = addImageFiles(selectImages(useStore.getState()), [file]);
    beginBatch(t("undo.setStoryIcon"));
    added.forEach(addImage);
    updateStory({ icon: ids[0] }, t("undo.setStoryIcon"));
    commitBatch();
  }, [pickImage, updateStory, t]);

  const remove = () => {
    updateStory({ icon: undefined }, t("undo.removeStoryIcon"));
    ref.current?.focus();
  };

  return (
    <LabelledField label={t("storySettings.icon")} labelId={`${id}-label`}>
      <Box sx={{ display: "flex", alignItems: "center", gap: "4px" }}>
        <ButtonBase
          ref={ref}
          id={id}
          onClick={() => (hasImages ? setOpen(true) : void add())}
          aria-labelledby={`${id}-label ${id}-name`}
          aria-describedby={`${id}-hint`}
          aria-haspopup={hasImages ? "dialog" : undefined}
          aria-expanded={hasImages ? open : undefined}
          sx={{
            flex: 1,
            minWidth: 0,
            height: "30px",
            justifyContent: "flex-start",
            gap: "8px",
            px: "10px",
            fontSize: "12px",
            border: "1px solid",
            borderColor: "divider",
            backgroundColor: "tokens.input",
            "&:hover, &.Mui-focusVisible": { borderColor: "text.primary" },
          }}
        >
          <img
            src={image.data}
            alt=""
            draggable={false}
            style={{ width: 16, height: 16, flexShrink: 0, objectFit: "contain" }}
          />
          <Typography id={`${id}-name`} noWrap sx={{ flex: 1, minWidth: 0, fontSize: "12px", textAlign: "left" }}>
            {image.name}
          </Typography>
          <SelectCaret />
        </ButtonBase>
        {image !== DEFAULT_ICON && (
          <RowAction label={t("storySettings.removeIcon")} onClick={remove}>
            <CloseIcon />
          </RowAction>
        )}
      </Box>
      <Hint id={`${id}-hint`}>{t("storySettings.iconHint")}</Hint>
      <IconWarnings />
      {open && (
        <ImagePicker
          anchorEl={ref.current}
          label={t("storySettings.chooseIcon")}
          onClose={close}
          onPick={pick}
          onAdd={() => {
            close();
            void add();
          }}
        />
      )}
    </LabelledField>
  );
};
