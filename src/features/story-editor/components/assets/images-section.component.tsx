import { useTranslation } from "react-i18next";
import React, { memo, useCallback, useMemo, useState } from "react";
import { Box, ButtonBase, Typography } from "@mui/material";
import { StoryImage } from "@models";
import { useStore } from "@store";
import {
  AlertDialog,
  AlertDialogProps,
  ContextMenuPosition,
  PencilIcon,
  PlusIcon,
  rowMenuProps,
  TrashIcon,
  useRowMenu,
} from "@ui";
import { addImageFiles, filterByName, fromImageDraft, getImageDeletionWarning } from "@utils";
import { selectImages, selectImageUses, selectStory } from "@features/story-editor/store/selectors";
import { doAddImage, doDeleteImage, doUpdateImage } from "@features/story-editor/store/actions";
import { useImagePicker } from "../../hooks/use-image-picker";
import { EmptyRow, RowAction, SectionHeader } from "../explorer/explorer-rows.component";
import { ImageThumb } from "../image-thumb";
import { ImageEditor } from "./image-editor.component";

const ACTIONS_CLASS = "image-tile-actions";

const ImageTile = memo<{
  image: StoryImage;
  unused: boolean;
  open: boolean;
  onOpen: (image: StoryImage) => void;
  onDelete: (image: StoryImage) => void;
  onMenu: (image: StoryImage, position: ContextMenuPosition) => void;
}>(({ image, unused, open, onOpen, onDelete, onMenu }) => {
  const { t } = useTranslation();

  return (
    <Box
      {...rowMenuProps((position) => onMenu(image, position))}
      sx={{
        position: "relative",
        minWidth: 0,
        [`& .${ACTIONS_CLASS}`]: { opacity: 0 },
        [`&:hover .${ACTIONS_CLASS}, &:focus-within .${ACTIONS_CLASS}`]: { opacity: 1 },
      }}
    >
      <ButtonBase
        onClick={() => onOpen(image)}
        aria-expanded={open}
        sx={{ width: "100%", flexDirection: "column", alignItems: "stretch", textAlign: "left" }}
      >
        <ImageThumb
          data={image.data}
          sx={open && { borderWidth: "2px", borderColor: "tokens.accentText" }}
        />
        <Box sx={{ height: "20px", display: "flex", alignItems: "center", gap: "6px" }}>
          <Typography noWrap variant="body2" title={image.name} sx={{ flex: 1, minWidth: 0, fontSize: "12px" }}>
            {image.name}
          </Typography>
          {unused && (
            <Typography variant="body2" sx={{ fontSize: "11px", color: "text.secondary" }}>
              {t("images.unused")}
            </Typography>
          )}
        </Box>
      </ButtonBase>
      <Box
        className={ACTIONS_CLASS}
        sx={{
          position: "absolute",
          top: "1px",
          right: "1px",
          display: "flex",
          backgroundColor: "background.paper",
          borderLeft: "1px solid",
          borderBottom: "1px solid",
          borderColor: "divider",
        }}
      >
        <RowAction label={t("images.editNamed", { name: image.name })} onClick={() => onOpen(image)}>
          <PencilIcon />
        </RowAction>
        <RowAction label={t("images.deleteNamed", { name: image.name })} onClick={() => onDelete(image)}>
          <TrashIcon />
        </RowAction>
      </Box>
    </Box>
  );
});

export const ImagesSection: React.FC<{
  filter: string;
  isOpen: (key: string) => boolean;
  toggle: (key: string) => void;
  open: (key: string) => void;
}> = ({ filter, isOpen, toggle, open }) => {
  const { t } = useTranslation();
  const images = useStore(selectImages);
  const uses = useStore(selectImageUses);
  const addImage = useStore(doAddImage);
  const updateImage = useStore(doUpdateImage);
  const deleteImage = useStore(doDeleteImage);
  const pickImage = useImagePicker();

  const [draft, setDraft] = useState<StoryImage | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dialog, setDialog] = useState<AlertDialogProps | null>(null);
  const { open: openMenu, element: menu } = useRowMenu();

  const edit = useCallback((next: StoryImage | null) => {
    setDraft((current) => (current && current.id === next?.id ? current : next));
    setError(null);
  }, []);

  const add = useCallback(async () => {
    const file = await pickImage();
    if (!file) return;
    const { added, ids } = addImageFiles(selectImages(useStore.getState()), [file]);
    added.forEach(addImage);
    open("images");
    edit(selectImages(useStore.getState()).find(({ id }) => id === ids[0]));
  }, [pickImage, addImage, open, edit]);

  const replace = useCallback(async () => {
    const id = draft?.id;
    const file = await pickImage();
    if (!file) return;
    setDraft((current) => (current?.id === id ? { ...current, file: file.name, data: file.data } : current));
  }, [draft?.id, pickImage]);

  const save = useCallback(() => {
    if (!draft) return;
    const result = fromImageDraft(draft, images);
    if ("error" in result) {
      setError(result.error);
      return;
    }
    updateImage(draft.id, result.image);
    edit(null);
  }, [draft, images, updateImage, edit]);

  const remove = useCallback(
    (image: StoryImage) => {
      const confirm = () => {
        setDraft((current) => (current?.id === image.id ? null : current));
        deleteImage(image.id);
      };
      const warning = getImageDeletionWarning(selectStory(useStore.getState()), image.id);
      if (!warning) {
        confirm();
        return;
      }
      setDialog({
        title: t("images.deleteTitle", { name: image.name }),
        content: warning,
        confirmLabel: t("images.delete"),
        onConfirm: confirm,
      });
    },
    [deleteImage, t],
  );

  const openTileMenu = useCallback(
    (image: StoryImage, position: ContextMenuPosition) =>
      openMenu(
        [
          { label: t("images.edit"), action: () => edit(image) },
          { label: t("images.delete"), action: () => remove(image) },
        ],
        position,
      ),
    [openMenu, edit, remove, t],
  );

  const shown = useMemo(() => {
    const matching = new Set(filterByName(images, filter));
    return images.filter((image) => matching.has(image) || image.id === draft?.id);
  }, [images, filter, draft?.id]);
  const sectionOpen = isOpen("images");

  return (
    <>
      <SectionHeader
        title={t("images.images")}
        open={sectionOpen}
        onToggle={() => toggle("images")}
        count={images.length}
        onMenu={(position) => openMenu([{ label: t("images.add"), action: add }], position)}
      >
        <RowAction label={t("images.add")} onClick={add}>
          <PlusIcon />
        </RowAction>
      </SectionHeader>
      {sectionOpen &&
        (shown.length > 0 ? (
          <Box
            sx={{
              display: "grid",
              // Dense packing keeps the tiles after an open image in its row, above its full-width editor.
              gridAutoFlow: "row dense",
              gridTemplateColumns: "repeat(auto-fill, minmax(108px, 1fr))",
              gap: "6px 8px",
              p: "2px 12px 0",
            }}
          >
            {shown.map((image) => (
              <React.Fragment key={image.id}>
                <ImageTile
                  image={image}
                  unused={!uses.has(image.id)}
                  open={draft?.id === image.id}
                  onOpen={edit}
                  onDelete={remove}
                  onMenu={openTileMenu}
                />
                {draft?.id === image.id && (
                  <ImageEditor
                    draft={draft}
                    error={error}
                    usedIn={uses.get(image.id)}
                    onChange={(next) => {
                      setDraft(next);
                      setError(null);
                    }}
                    onReplace={replace}
                    onSave={save}
                    onCancel={() => edit(null)}
                  />
                )}
              </React.Fragment>
            ))}
          </Box>
        ) : (
          <EmptyRow depth={1}>{t(images.length ? "ui.noMatches" : "images.none")}</EmptyRow>
        ))}
      <AlertDialog open={!!dialog} dialog={dialog} onClose={() => setDialog(null)} />
      {menu}
    </>
  );
};
