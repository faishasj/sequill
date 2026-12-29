import { useTranslation } from "react-i18next";
import React, { memo, useEffect, useId, useMemo, useRef, useState } from "react";
import { Box, ButtonBase, Popover, Typography } from "@mui/material";
import { StoryImage } from "@models";
import { useStore } from "@store";
import { FilterField, PlusIcon } from "@ui";
import { filterByName, getGridIndex } from "@utils";
import { selectImages } from "@features/story-editor/store/selectors";
import { ImageThumb } from "../image-thumb";

const COLUMNS = 3;

const ImageOption = memo<{
  id: string;
  image: StoryImage;
  index: number;
  selected: boolean;
  onHover: (index: number) => void;
  onPick: (imageId: string) => void;
}>(({ id, image, index, selected, onHover, onPick }) => (
  <Box
    id={id}
    role="option"
    aria-selected={selected}
    title={image.name}
    onMouseMove={() => !selected && onHover(index)}
    onClick={() => onPick(image.id)}
    sx={{ minWidth: 0, cursor: "pointer" }}
  >
    <ImageThumb data={image.data} sx={selected && { borderWidth: "2px", borderColor: "tokens.selection" }} />
    <Typography
      noWrap
      variant="body2"
      sx={{
        height: "20px",
        lineHeight: "20px",
        px: selected ? "4px" : 0,
        fontSize: "12px",
        ...(selected && { backgroundColor: "tokens.selection", color: "tokens.onSelection" }),
      }}
    >
      {image.name}
    </Typography>
  </Box>
));

export const ImagePicker: React.FC<{
  anchorEl: HTMLElement;
  label: string;
  onClose: () => void;
  onPick: (imageId: string) => void;
  onAdd: () => void;
}> = ({ anchorEl, label, onClose, onPick, onAdd }) => {
  const { t } = useTranslation();
  const listId = useId();
  const images = useStore(selectImages);
  const listRef = useRef<HTMLDivElement>(null);
  const [filter, setFilter] = useState("");
  const [active, setActive] = useState(0);

  const shown = useMemo(() => filterByName(images, filter), [images, filter]);
  const optionId = (index: number) => `${listId}-${index}`;

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.nativeEvent.isComposing) return;
    if (e.key === "Enter") {
      e.preventDefault();
      if (shown[active]) onPick(shown[active].id);
      return;
    }
    if (e.shiftKey || e.altKey || e.ctrlKey || e.metaKey) return;
    const next = getGridIndex(e.key, active, shown.length, COLUMNS);
    if (next === null) return;
    e.preventDefault();
    setActive(next);
  };

  useEffect(() => {
    listRef.current?.children[active]?.scrollIntoView({ block: "nearest" });
  }, [active]);

  return (
    <Popover
      open
      anchorEl={anchorEl}
      onClose={onClose}
      disableRestoreFocus
      anchorOrigin={{ vertical: "bottom", horizontal: "left" }}
      slotProps={{
        paper: {
          role: "dialog",
          "aria-label": label,
          sx: { width: "330px", maxWidth: "calc(100vw - 32px)", display: "flex", flexDirection: "column" },
        },
      }}
    >
      <Box sx={{ p: "8px 8px 6px" }}>
        <FilterField
          autoFocus
          label={t("images.filter")}
          value={filter}
          onChange={(value) => {
            setFilter(value);
            setActive(0);
          }}
          onKeyDown={handleKeyDown}
          inputProps={{
            role: "combobox",
            "aria-expanded": true,
            "aria-controls": listId,
            "aria-activedescendant": shown.length ? optionId(active) : undefined,
          }}
        />
      </Box>
      <Box
        id={listId}
        ref={listRef}
        role="listbox"
        aria-label={t("images.images")}
        sx={{
          maxHeight: "300px",
          overflowY: "auto",
          display: "grid",
          gridTemplateColumns: `repeat(${COLUMNS}, minmax(0, 1fr))`,
          gap: "6px 8px",
          p: "2px 8px 6px",
        }}
      >
        {shown.map((image, index) => (
          <ImageOption
            key={image.id}
            id={optionId(index)}
            image={image}
            index={index}
            selected={index === active}
            onHover={setActive}
            onPick={onPick}
          />
        ))}
      </Box>
      {shown.length === 0 && (
        <Typography variant="body2" sx={{ px: "8px", pb: "8px", fontSize: "12px", color: "text.secondary" }}>
          {t("ui.noMatches")}
        </Typography>
      )}
      <ButtonBase
        onClick={onAdd}
        sx={{
          height: "28px",
          flexShrink: 0,
          justifyContent: "flex-start",
          gap: "8px",
          px: "12px",
          fontSize: "12px",
          borderTop: "1px solid",
          borderColor: "divider",
          "&:hover, &.Mui-focusVisible": { backgroundColor: "tokens.hover" },
        }}
      >
        <PlusIcon sx={{ fontSize: "12px" }} />
        {t("images.add")}
      </ButtonBase>
    </Popover>
  );
};
