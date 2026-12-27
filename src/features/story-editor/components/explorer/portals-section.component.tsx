import { useTranslation } from "react-i18next";
import React, { memo, useCallback, useState } from "react";
import { Box, List, ListItemButton, Typography } from "@mui/material";
import { Node, Portal, StoryComment } from "@models";
import { useStore } from "@store";
import {
  AlertDialog,
  AlertDialogProps,
  ContextMenuPosition,
  NodeKindIcon,
  PencilIcon,
  PlusIcon,
  rowMenuProps,
  TrashIcon,
  useRowMenu,
} from "@ui";
import {
  selectActivePortalId,
  selectSelectedCommentIds,
  selectSelectedNodeIds,
} from "@features/story-editor/store/selectors";
import {
  doAddPortal,
  doDeletePortal,
  doReorderPortals,
  doSetActivePortalId,
  doUpdatePortal,
} from "@features/story-editor/store/actions";
import { PortalNameDialog } from "../portal-name-dialog/portal-name-dialog.component";
import {
  CommentRow,
  EmptyRow,
  GroupToggle,
  HOVER_ROW_SX,
  NodeRow,
  RowAction,
  RowActions,
  RowDragHandleProps,
  SectionHeader,
  SortableItem,
  SortableList,
} from "./explorer-rows.component";

export interface PortalEntry {
  portal: Portal;
  rows: { node: Node; label: string }[];
  comments: StoryComment[];
}

const PortalRow = memo<{
  portal: Portal;
  expanded: boolean;
  active: boolean;
  handleProps: RowDragHandleProps;
  onToggle: (portalId: string) => void;
  onClick: (portalId: string) => void;
  onRename: (portal: Portal) => void;
  onDelete: (portal: Portal) => void;
  onMenu: (portal: Portal, position: ContextMenuPosition) => void;
}>(function PortalRow({ portal, expanded, active, handleProps, onToggle, onClick, onRename, onDelete, onMenu }) {
  const { t } = useTranslation();
  return (
    <Box
      {...handleProps}
      {...rowMenuProps((position) => onMenu(portal, position))}
      sx={{ ...HOVER_ROW_SX, pl: "10px" }}
    >
      <GroupToggle
        open={expanded}
        onToggle={() => onToggle(portal.id)}
        label={t(expanded ? "explorer.collapse" : "explorer.expand", { name: portal.name })}
      />
      <ListItemButton
        data-explorer-item={portal.id}
        onClick={() => onClick(portal.id)}
        aria-current={active ? "location" : undefined}
        sx={{
          flex: 1,
          minWidth: 0,
          height: "100%",
          px: 0,
          gap: "8px",
          "&:hover": { backgroundColor: "transparent" },
        }}
      >
        <NodeKindIcon glyph="portal" sx={{ color: "tokens.cyan" }} />
        <Typography
          noWrap
          variant="body2"
          sx={{
            flex: 1,
            fontSize: "12px",
            color: active ? "primary.light" : "text.primary",
            fontWeight: active ? 600 : 400,
          }}
        >
          {portal.name}
        </Typography>
      </ListItemButton>
      <RowActions>
        <RowAction label={t("explorer.renamePortalNamed", { name: portal.name })} onClick={() => onRename(portal)}>
          <PencilIcon />
        </RowAction>
        <RowAction label={t("explorer.deletePortalNamed", { name: portal.name })} onClick={() => onDelete(portal)}>
          <TrashIcon />
        </RowAction>
      </RowActions>
    </Box>
  );
});

export const PortalsSection: React.FC<{
  entries: PortalEntry[];
  total: number;
  filtering: boolean;
  isOpen: (key: string) => boolean;
  toggle: (key: string) => void;
  open: (key: string) => void;
  onPortalClick: (portalId: string) => void;
  onNodeClick: (e: React.MouseEvent, node: Node) => void;
  onNodeDoubleClick: (node: Node) => void;
  onNodeMenu: (node: Node, position: ContextMenuPosition) => void;
  onCommentClick: (e: React.MouseEvent, comment: StoryComment) => void;
  onCommentMenu: (comment: StoryComment, position: ContextMenuPosition) => void;
}> = ({
  entries,
  total,
  filtering,
  isOpen,
  toggle,
  open,
  onPortalClick,
  onNodeClick,
  onNodeDoubleClick,
  onNodeMenu,
  onCommentClick,
  onCommentMenu,
}) => {
  const activePortalId = useStore(selectActivePortalId);
  const { t } = useTranslation();
  const selectedNodeIds = useStore(selectSelectedNodeIds);
  const selectedCommentIds = useStore(selectSelectedCommentIds);
  const addPortal = useStore(doAddPortal);
  const updatePortal = useStore(doUpdatePortal);
  const deletePortal = useStore(doDeletePortal);
  const reorderPortals = useStore(doReorderPortals);
  const setActivePortalId = useStore(doSetActivePortalId);

  const [creating, setCreating] = useState(false);
  const [renaming, setRenaming] = useState<Portal | null>(null);
  const [dialog, setDialog] = useState<AlertDialogProps | null>(null);
  const { open: openMenu, element: menu } = useRowMenu();

  const handleCreate = useCallback(
    (name: string) => {
      const id = crypto.randomUUID();
      addPortal({ id, name });
      setActivePortalId(id);
      open("portals");
    },
    [addPortal, setActivePortalId, open],
  );

  const handleRename = useCallback(
    (name: string) => {
      if (renaming) updatePortal(renaming.id, { name }, t("undo.renamePortal"));
      setRenaming(null);
    },
    [renaming, updatePortal, t],
  );

  const confirmDelete = useCallback(
    (portal: Portal) =>
      setDialog({
        title: t("explorer.deletePortalTitle", { name: portal.name }),
        content: t("explorer.deletePortalBody"),
        confirmLabel: t("explorer.delete"),
        onConfirm: () => deletePortal(portal.id),
      }),
    [deletePortal, t],
  );

  const openPortalMenu = useCallback(
    (portal: Portal, position: ContextMenuPosition) =>
      openMenu(
        [
          { label: t("explorer.enterPortal"), action: () => setActivePortalId(portal.id) },
          { label: t("explorer.renamePortal"), action: () => setRenaming(portal) },
          { label: t("explorer.deletePortal"), action: () => confirmDelete(portal), divider: true },
        ],
        position,
      ),
    [openMenu, setActivePortalId, confirmDelete, t],
  );

  const sectionOpen = isOpen("portals");

  return (
    <Box component="section" aria-label={t("explorer.portals")} sx={{ mt: "8px" }}>
      <SectionHeader
        title={t("explorer.portals")}
        open={sectionOpen}
        onToggle={() => toggle("portals")}
        count={total}
        onMenu={(position) =>
          openMenu([{ label: t("explorer.newPortal"), action: () => setCreating(true) }], position)
        }
      >
        <RowAction label={t("explorer.newPortal")} onClick={() => setCreating(true)}>
          <PlusIcon />
        </RowAction>
      </SectionHeader>
      {sectionOpen && (
        <List dense disablePadding>
          <SortableList id="portals" onMove={reorderPortals}>
            {entries.map(({ portal, rows, comments }, index) => {
              const expanded = isOpen(portal.id);
              const active = portal.id === activePortalId;
              return (
                <SortableItem
                  key={portal.id}
                  id={portal.id}
                  index={index}
                  disabled={filtering || entries.length < 2}
                >
                  {(handleProps) => (
                    <>
                      <PortalRow
                        portal={portal}
                        expanded={expanded}
                        active={active}
                        handleProps={handleProps}
                        onToggle={toggle}
                        onClick={onPortalClick}
                        onRename={setRenaming}
                        onDelete={confirmDelete}
                        onMenu={openPortalMenu}
                      />
                      {expanded &&
                        rows.map(({ node, label }) => (
                          <NodeRow
                            key={node.id}
                            node={node}
                            label={label}
                            depth={2}
                            selected={selectedNodeIds.includes(node.id)}
                            onClick={onNodeClick}
                            onDoubleClick={onNodeDoubleClick}
                            onMenu={onNodeMenu}
                          />
                        ))}
                      {expanded &&
                        comments.map((comment) => (
                          <CommentRow
                            key={comment.id}
                            comment={comment}
                            depth={2}
                            selected={selectedCommentIds.includes(comment.id)}
                            onClick={onCommentClick}
                            onMenu={onCommentMenu}
                          />
                        ))}
                      {expanded && rows.length === 0 && comments.length === 0 && (
                        <EmptyRow depth={2}>{t("explorer.empty")}</EmptyRow>
                      )}
                    </>
                  )}
                </SortableItem>
              );
            })}
          </SortableList>
          {entries.length === 0 && (
            <EmptyRow depth={1}>{filtering ? t("ui.noMatches") : t("explorer.noPortals")}</EmptyRow>
          )}
        </List>
      )}
      <PortalNameDialog open={creating} onClose={() => setCreating(false)} onSubmit={handleCreate} />
      <PortalNameDialog
        key={renaming?.id}
        open={!!renaming}
        onClose={() => setRenaming(null)}
        onSubmit={handleRename}
        initialName={renaming?.name ?? ""}
        title={t("explorer.renamePortalTitle")}
      />
      <AlertDialog open={!!dialog} dialog={dialog} onClose={() => setDialog(null)} />
      {menu}
    </Box>
  );
};
