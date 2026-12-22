import { useTranslation } from "react-i18next";
import React, { useCallback } from "react";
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
import { Node, Portal, StoryComment } from "@models";
import {
  CommentIcon,
  ContextMenuPosition,
  CountBadge,
  NodeKindIcon,
  PencilIcon,
  rowMenuProps,
  TrashIcon,
} from "@ui";
import { ExplorerBranch, getCommentLabel, getCommentTone, getNodeKind, NodeKind } from "@utils";

export const ROW_HEIGHT = "24px";

const TOGGLE_WIDTH = 18;

export const indent = (depth: number) => `${10 + depth * TOGGLE_WIDTH}px`;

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
      height: "26px",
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
    sx={{ width: `${TOGGLE_WIDTH}px`, height: ROW_HEIGHT, flexShrink: 0, color: "text.secondary" }}
  >
    {open ? "▾" : "▸"}
  </ButtonBase>
);

export const NodeRow: React.FC<{
  node: Node;
  label: string;
  depth: number;
  selected: boolean;
  onClick: (e: React.MouseEvent) => void;
  onMenu: (position: ContextMenuPosition) => void;
}> = ({ node, label, depth, selected, onClick, onMenu }) => {
  const theme = useTheme();
  const kind = getNodeKind(node);
  const kindColor = theme.palette.tokens[kind.tone];

  return (
    <ListItemButton
      data-explorer-item={node.id}
      selected={selected}
      onClick={onClick}
      {...rowMenuProps(onMenu)}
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
};

export const PortalRow: React.FC<{
  portal: Portal;
  node?: Node;
  branch?: ExplorerBranch;
  depth: number;
  selected?: boolean;
  active: boolean;
  onToggle: (branch: ExplorerBranch) => void;
  onClick: (e: React.MouseEvent) => void;
  onDoubleClick?: () => void;
  onRename: () => void;
  onDelete: () => void;
  onMenu: (position: ContextMenuPosition) => void;
}> = ({
  portal: { name },
  node,
  branch,
  depth,
  selected = false,
  active,
  onToggle,
  onClick,
  onDoubleClick,
  onRename,
  onDelete,
  onMenu,
}) => {
  const { t } = useTranslation();
  const kind: NodeKind = node ? getNodeKind(node) : { glyph: "portal", tone: "cyan" };
  const kindColor = selected ? "inherit" : `tokens.${kind.tone}`;

  return (
    <Box
      {...rowMenuProps(onMenu)}
      sx={{
        ...HOVER_ROW_SX,
        pl: indent(depth - 1),
        ...(selected && {
          "&, &:hover": { backgroundColor: "tokens.selection", color: "tokens.onSelection" },
          "& .MuiButtonBase-root, & .MuiButtonBase-root:hover": { color: "inherit" },
        }),
      }}
    >
      {branch ? (
        <GroupToggle
          open={branch.open}
          onToggle={() => onToggle(branch)}
          label={t(branch.open ? "explorer.collapse" : "explorer.expand", { name })}
        />
      ) : (
        <Box sx={{ width: `${TOGGLE_WIDTH}px`, flexShrink: 0 }} />
      )}
      <ListItemButton
        data-explorer-item={node?.id}
        selected={selected}
        onClick={onClick}
        onDoubleClick={onDoubleClick}
        aria-current={active ? "location" : undefined}
        sx={{
          flex: 1,
          minWidth: 0,
          height: "100%",
          pl: 0,
          pr: "8px",
          gap: "8px",
          "&:hover": { backgroundColor: "transparent" },
        }}
      >
        <NodeKindIcon glyph={kind.glyph} sx={{ color: kindColor }} />
        <Typography
          noWrap
          variant="body2"
          sx={{
            flex: 1,
            fontSize: "12px",
            color: active && !selected ? "primary.light" : "inherit",
            fontWeight: active ? 600 : 400,
          }}
        >
          {name}
        </Typography>
        {kind.tag && (
          <Box component="span" sx={{ fontSize: "10px", color: kindColor }}>
            {kind.tag}
          </Box>
        )}
      </ListItemButton>
      <RowActions>
        <RowAction label={t("explorer.renamePortalNamed", { name })} onClick={onRename}>
          <PencilIcon />
        </RowAction>
        <RowAction label={t("explorer.deletePortalNamed", { name })} onClick={onDelete}>
          <TrashIcon />
        </RowAction>
      </RowActions>
    </Box>
  );
};

export const CommentRow: React.FC<{
  comment: StoryComment;
  depth: number;
  selected: boolean;
  onClick: (e: React.MouseEvent) => void;
  onMenu: (position: ContextMenuPosition) => void;
}> = ({ comment, depth, selected, onClick, onMenu }) => {
  const { t } = useTranslation();
  const theme = useTheme();
  const label = getCommentLabel(comment);

  return (
    <ListItemButton
      data-explorer-item={comment.id}
      selected={selected}
      onClick={onClick}
      {...rowMenuProps(onMenu)}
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
};

export const EmptyRow: React.FC<{ depth: number; children: React.ReactNode }> = ({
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
