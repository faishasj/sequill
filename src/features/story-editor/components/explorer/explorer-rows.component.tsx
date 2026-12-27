import { useTranslation } from "react-i18next";
import React, { memo, useCallback } from "react";
import {
  Box,
  ButtonBase,
  IconButton,
  ListItemButton,
  Tooltip,
  Typography,
  useTheme,
} from "@mui/material";
import {
  DragDropContext,
  Draggable,
  DraggableProvidedDragHandleProps,
  Droppable,
  DropResult,
} from "@hello-pangea/dnd";
import { Node, StoryComment } from "@models";
import {
  CommentIcon,
  ContextMenuPosition,
  CountBadge,
  NodeKindIcon,
  rowMenuProps,
} from "@ui";
import { getCommentLabel, getCommentTone, getNodeKind } from "@utils";

export const ROW_HEIGHT = "24px";
export const SECTION_HEADER_HEIGHT = 26;

export const indent = (depth: 1 | 2) => (depth === 1 ? "28px" : "46px");

const ACTIONS_CLASS = "explorer-row-actions";

/** Collapse trailing actions without removing them from tab order; expand on hover or focus. */
export const HOVER_ROW_SX = {
  height: ROW_HEIGHT,
  display: "flex",
  alignItems: "center",
  pr: "4px",
  "&:hover": { backgroundColor: "tokens.hover" },
  [`& .${ACTIONS_CLASS}`]: { width: 0, overflow: "hidden" },
  [`&:hover .${ACTIONS_CLASS}, &:focus-within .${ACTIONS_CLASS}`]: { width: "auto" },
} as const;

export const RowActions: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <Box className={ACTIONS_CLASS} sx={{ display: "flex", flexShrink: 0 }}>
    {children}
  </Box>
);

export const RowAction: React.FC<{
  label: string;
  onClick: () => void;
  children: React.ReactNode;
}> = ({ label, onClick, children }) => (
  <Tooltip title={label}>
    <IconButton
      aria-label={label}
      onClick={onClick}
      sx={{
        width: "22px",
        height: "22px",
        color: "text.secondary",
        "&:hover": { color: "text.primary" },
        "& .MuiSvgIcon-root": { fontSize: "12px" },
      }}
    >
      {children}
    </IconButton>
  </Tooltip>
);

/** Collapsible section title. `children` are header actions, kept outside the toggle button. */
export const SectionHeader: React.FC<{
  title: string;
  open: boolean;
  onToggle: () => void;
  count?: number;
  onMenu?: (position: ContextMenuPosition) => void;
  children?: React.ReactNode;
}> = ({ title, open, onToggle, count, onMenu, children }) => (
  <Box
    {...(onMenu && rowMenuProps(onMenu))}
    sx={{
      height: `${SECTION_HEADER_HEIGHT}px`,
      flexShrink: 0,
      display: "flex",
      alignItems: "center",
      pr: children ? "4px" : 0,
      color: "text.secondary",
    }}
  >
    <ButtonBase
      onClick={onToggle}
      aria-expanded={open}
      sx={{
        flex: 1,
        minWidth: 0,
        height: "100%",
        pl: "12px",
        pr: "12px",
        gap: "6px",
        justifyContent: "flex-start",
      }}
    >
      <Typography variant="overline" component="span" sx={{ lineHeight: 1 }}>
        {open ? "▾" : "▸"}
      </Typography>
      <Typography variant="overline" component="span" noWrap sx={{ minWidth: 0, lineHeight: 1 }}>
        {title}
      </Typography>
      {count !== undefined && (
        <Typography
          variant="overline"
          component="span"
          sx={{ ml: "2px", flexShrink: 0, lineHeight: 1 }}
        >
          <CountBadge count={count} />
        </Typography>
      )}
    </ButtonBase>
    {children}
  </Box>
);

export const GroupToggle: React.FC<{
  open: boolean;
  onToggle: () => void;
  label: string;
}> = ({ open, onToggle, label }) => (
  <ButtonBase
    onClick={onToggle}
    aria-expanded={open}
    aria-label={label}
    sx={{ width: "18px", height: ROW_HEIGHT, flexShrink: 0, color: "text.secondary" }}
  >
    {open ? "▾" : "▸"}
  </ButtonBase>
);

export const NodeRow = memo<{
  node: Node;
  label: string;
  depth: 1 | 2;
  selected: boolean;
  onClick: (e: React.MouseEvent, node: Node) => void;
  onDoubleClick: (node: Node) => void;
  onMenu: (node: Node, position: ContextMenuPosition) => void;
}>(function NodeRow({ node, label, depth, selected, onClick, onDoubleClick, onMenu }) {
  const theme = useTheme();
  const kind = getNodeKind(node);
  const kindColor = theme.palette.tokens[kind.tone];

  return (
    <ListItemButton
      data-explorer-item={node.id}
      selected={selected}
      onClick={(e) => onClick(e, node)}
      onDoubleClick={() => onDoubleClick(node)}
      {...rowMenuProps((position) => onMenu(node, position))}
      sx={{ height: ROW_HEIGHT, pl: indent(depth), pr: "12px", gap: "8px" }}
    >
      <NodeKindIcon glyph={kind.glyph} sx={{ color: selected ? "inherit" : kindColor }} />
      <Typography noWrap variant="body2" sx={{ flex: 1, fontSize: "12px" }}>
        {label}
      </Typography>
      {kind.tag && (
        <Box component="span" sx={{ fontSize: "10px", color: selected ? "inherit" : kindColor }}>
          {kind.tag}
        </Box>
      )}
    </ListItemButton>
  );
});

export const CommentRow = memo<{
  comment: StoryComment;
  depth: 1 | 2;
  selected: boolean;
  onClick: (e: React.MouseEvent, comment: StoryComment) => void;
  onMenu: (comment: StoryComment, position: ContextMenuPosition) => void;
}>(function CommentRow({ comment, depth, selected, onClick, onMenu }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const label = getCommentLabel(comment);

  return (
    <ListItemButton
      data-explorer-item={comment.id}
      selected={selected}
      onClick={(e) => onClick(e, comment)}
      {...rowMenuProps((position) => onMenu(comment, position))}
      sx={{ height: ROW_HEIGHT, pl: indent(depth), pr: "12px", gap: "8px" }}
    >
      <CommentIcon
        sx={{
          fontSize: "12px",
          color: selected ? "inherit" : theme.palette.tokens[getCommentTone(comment).edge],
        }}
      />
      <Typography
        noWrap
        variant="body2"
        sx={{ flex: 1, fontSize: "12px", color: label || selected ? undefined : "text.secondary" }}
      >
        {label || t("explorer.noteToSelf")}
      </Typography>
    </ListItemButton>
  );
});

export const EmptyRow: React.FC<{ depth: 1 | 2; children: React.ReactNode }> = ({
  depth,
  children,
}) => (
  <Typography
    variant="body2"
    color="text.secondary"
    sx={{
      height: ROW_HEIGHT,
      pl: indent(depth),
      display: "flex",
      alignItems: "center",
      fontSize: "12px",
    }}
  >
    {children}
  </Typography>
);

/** A drop zone of `SortableItem`s; `onMove` receives indices into the rendered items. */
export const SortableList: React.FC<{
  id: string;
  onMove: (from: number, to: number) => void;
  children: React.ReactNode;
}> = ({ id, onMove, children }) => {
  const onDragEnd = useCallback(
    ({ source, destination }: DropResult) => {
      if (destination && source.index !== destination.index)
        onMove(source.index, destination.index);
    },
    [onMove],
  );

  return (
    <DragDropContext onDragEnd={onDragEnd}>
      <Droppable droppableId={id}>
        {(provided) => (
          <Box ref={provided.innerRef} {...provided.droppableProps}>
            {children}
            {provided.placeholder}
          </Box>
        )}
      </Droppable>
    </DragDropContext>
  );
};

export type RowDragHandleProps = DraggableProvidedDragHandleProps | null | undefined;

/** Contiguous render-order indices; put handle props on the draggable row. */
export const SortableItem: React.FC<{
  id: string;
  index: number;
  disabled: boolean;
  children: (handleProps: RowDragHandleProps) => React.ReactNode;
}> = ({ id, index, disabled, children }) => (
  <Draggable draggableId={id} index={index} isDragDisabled={disabled}>
    {(provided, snapshot) => (
      <Box
        ref={provided.innerRef}
        {...provided.draggableProps}
        sx={
          snapshot.isDragging
            ? {
                backgroundColor: "tokens.raised",
                outline: "1px solid",
                outlineColor: "tokens.accentText",
              }
            : undefined
        }
      >
        {children(provided.dragHandleProps)}
      </Box>
    )}
  </Draggable>
);
