import { useTranslation } from "react-i18next";
import React, { memo, useCallback, useMemo, useState } from "react";
import { Box, ButtonBase, Typography } from "@mui/material";
import { useSortable } from "@dnd-kit/sortable";
import { StoryImage } from "@models";
import { selectSetLayout, useStore } from "@store";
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
import { selectIcon, selectImages, selectImageUses, selectStory } from "@features/story-editor/store/selectors";
import { doAddImage, doDeleteImage, doReorderImages, doUpdateImage } from "@features/story-editor/store/actions";
import { useImagePicker } from "../../hooks/use-image-picker";
import { EmptyRow, RowAction, SectionHeader } from "../explorer/explorer-rows.component";
import { ImageThumb } from "../image-thumb";
import { ImageEditor } from "./image-editor.component";
import { HELD_TILE_SX, ImageGrid } from "./image-grid.component";

const ACTIONS_CLASS = "image-tile-actions";

const ImageTile = memo<{
  image: StoryImage;
  unused: boolean;
  open: boolean;
  onToggle: (image: StoryImage) => void;
  onEdit: (image: StoryImage) => void;
  onDelete: (image: StoryImage) => void;
  onMenu: (image: StoryImage, position: ContextMenuPosition) => void;
}>(({ image, unused, open, onToggle, onEdit, onDelete, onMenu }) => {
  const { t } = useTranslation();
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({
    id: image.id,
  });
  const menuProps = rowMenuProps((position) => onMenu(image, position));
  const ref = useCallback(
    (element: HTMLDivElement | null) => {
      setNodeRef(element);
      setActivatorNodeRef(element);
    },
    [setNodeRef, setActivatorNodeRef],
  );

  return (
    <Box
      ref={ref}
      {...(listeners && {
        ...listeners,
        role: "group",
        tabIndex: 0,
        "aria-label": image.name,
        "aria-describedby": attributes["aria-describedby"],
      })}
      {...menuProps}
      onKeyDown={(e) => {
        menuProps.onKeyDown(e);
        listeners?.onKeyDown(e);
      }}
      style={{
        transform: transform ? `translate(${transform.x}px, ${transform.y}px)` : undefined,
        transition,
        opacity: isDragging ? 0 : undefined,
      }}
      sx={{
        position: "relative",
        minWidth: 0,
        [`& .${ACTIONS_CLASS}`]: { opacity: 0 },
        [`&:hover .${ACTIONS_CLASS}, &:focus-within .${ACTIONS_CLASS}`]: { opacity: 1 },
      }}
    >
      <ButtonBase
        onClick={() => onToggle(image)}
        aria-expanded={open}
        sx={{
          width: "100%",
          flexDirection: "column",
          alignItems: "stretch",
          textAlign: "left",
          "&:active": open ? undefined : HELD_TILE_SX,
        }}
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
        <RowAction label={t("images.editNamed", { name: image.name })} onClick={() => onEdit(image)}>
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
  const icon = useStore(selectIcon);
  const setLayout = useStore(selectSetLayout);
  const addImage = useStore(doAddImage);
  const updateImage = useStore(doUpdateImage);
  const deleteImage = useStore(doDeleteImage);
  const reorderImages = useStore(doReorderImages);
  const pickImage = useImagePicker();

  const [draft, setDraft] = useState<StoryImage | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dialog, setDialog] = useState<AlertDialogProps | null>(null);
  const { open: openMenu, element: menu } = useRowMenu();

  const edit = useCallback((next: StoryImage | null) => {
    setDraft((current) => (current && current.id === next?.id ? current : next));
    setError(null);
  }, []);

  const toggleImage = useCallback((image: StoryImage) => {
    setDraft((current) => (current?.id === image.id ? null : image));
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

  const goToIcon = useCallback(() => {
    const go = () => setLayout({ sidebarView: "settings", settingsFocus: "icon" });
    const saved = images.find(({ id }) => id === draft?.id);
    if (!saved || (saved.name === draft.name && saved.data === draft.data)) {
      go();
      return;
    }
    setDialog({
      title: t("images.discardTitle", { name: saved.name }),
      confirmLabel: t("images.discard"),
      onConfirm: go,
    });
  }, [draft, images, setLayout, t]);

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
          <ImageGrid images={shown} disabled={!!draft || !!filter || images.length < 2} onMove={reorderImages}>
            {shown.map((image) => (
              <React.Fragment key={image.id}>
                <ImageTile
                  image={image}
                  unused={!uses.has(image.id) && image.id !== icon}
                  open={draft?.id === image.id}
                  onToggle={toggleImage}
                  onEdit={edit}
                  onDelete={remove}
                  onMenu={openTileMenu}
                />
                {draft?.id === image.id && (
                  <ImageEditor
                    draft={draft}
                    error={error}
                    usedIn={uses.get(image.id)}
                    isIcon={image.id === icon}
                    onChange={(next) => {
                      setDraft(next);
                      setError(null);
                    }}
                    onReplace={replace}
                    onGoToIcon={goToIcon}
                    onSave={save}
                    onCancel={() => edit(null)}
                  />
                )}
              </React.Fragment>
            ))}
          </ImageGrid>
        ) : (
          <EmptyRow depth={1}>{t(images.length ? "ui.noMatches" : "images.none")}</EmptyRow>
        ))}
      <AlertDialog open={!!dialog} dialog={dialog} onClose={() => setDialog(null)} />
      {menu}
    </>
  );
};
