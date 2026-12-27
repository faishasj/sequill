import { useTranslation } from "react-i18next";
import React, { useMemo, useState } from "react";
import { Box, Typography } from "@mui/material";
import {
  Announcements,
  closestCenter,
  DndContext,
  DragEndEvent,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  UniqueIdentifier,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import { rectSortingStrategy, SortableContext, sortableKeyboardCoordinates } from "@dnd-kit/sortable";
import { StoryImage } from "@models";
import { ImageThumb } from "../image-thumb";

export const HELD_TILE_SX = {
  backgroundColor: "tokens.raised",
  outline: "1px solid",
  outlineColor: "tokens.accentText",
} as const;

export const ImageGrid: React.FC<{
  images: StoryImage[];
  disabled: boolean;
  onMove: (from: number, to: number) => void;
  children: React.ReactNode;
}> = ({ images, disabled, onMove, children }) => {
  const { t } = useTranslation();
  const [draggedId, setDraggedId] = useState<UniqueIdentifier | null>(null);
  const dragged = images.find(({ id }) => id === draggedId);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const announcements = useMemo<Announcements>(() => {
    const getName = (id: UniqueIdentifier) => images.find((image) => image.id === id)?.name;
    const getPlace = (id: UniqueIdentifier) => ({
      position: images.findIndex((image) => image.id === id) + 1,
      total: images.length,
    });
    return {
      onDragStart: ({ active }) => t("images.pickedUp", { name: getName(active.id) }),
      onDragOver: ({ active, over }) =>
        over ? t("images.movedTo", { name: getName(active.id), ...getPlace(over.id) }) : undefined,
      onDragEnd: ({ active, over }) =>
        over ? t("images.droppedAt", { name: getName(active.id), ...getPlace(over.id) }) : undefined,
      onDragCancel: ({ active }) => t("images.putBack", { name: getName(active.id) }),
    };
  }, [images, t]);

  const handleDragEnd = ({ active, over }: DragEndEvent) => {
    setDraggedId(null);
    const from = images.findIndex(({ id }) => id === active.id);
    const to = images.findIndex(({ id }) => id === over?.id);
    if (from >= 0 && to >= 0 && from !== to) onMove(from, to);
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      accessibility={{ announcements, screenReaderInstructions: { draggable: t("images.reorderHelp") } }}
      onDragStart={({ active }) => setDraggedId(active.id)}
      onDragEnd={handleDragEnd}
      onDragCancel={() => setDraggedId(null)}
    >
      <SortableContext items={images} strategy={rectSortingStrategy} disabled={disabled}>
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
          {children}
        </Box>
      </SortableContext>
      <DragOverlay dropAnimation={null}>
        {dragged && (
          <Box sx={HELD_TILE_SX}>
            <ImageThumb data={dragged.data} />
            <Typography noWrap variant="body2" sx={{ height: "20px", lineHeight: "20px", fontSize: "12px" }}>
              {dragged.name}
            </Typography>
          </Box>
        )}
      </DragOverlay>
    </DndContext>
  );
};
