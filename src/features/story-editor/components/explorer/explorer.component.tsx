import { useTranslation } from "react-i18next";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Box, Divider, IconButton, InputAdornment, List, Menu, MenuItem, TextField, Tooltip } from "@mui/material";
import { selectLayout, selectSetLayout, useStore } from "@store";
import { Node, Portal, StoryComment } from "@models";
import {
  ContextMenuPosition,
  ResizeHandle,
  SearchIcon,
  TagIcon,
  useRowMenu,
} from "@ui";
import {
  ExplorerBranch,
  ExplorerItemRow,
  ExplorerRow,
  getBranchesTo,
  getExplorerRows,
  getPortalPlacements,
  getRangeSelection,
  getStoryTags,
  isExplorerFilterActive,
  isMacPlatform,
  isModClick,
  parseExplorerFilter,
  toggleFilterTag,
} from "@utils";
import {
  selectActivePortalId,
  selectExplorerGroups,
  selectPortals,
  selectSelectedCommentIds,
  selectSelectedNodeIds,
} from "@features/story-editor/store/selectors";
import {
  doRenameTag,
  doSetSelection,
  doToggleCommentSelection,
  doToggleNodeSelection,
} from "@features/story-editor/store/actions";
import { useCommentMenu } from "../../hooks/use-comment-menu";
import { useNodeMenu } from "../../hooks/use-node-menu";
import { usePortalActions } from "../../hooks/use-portal-actions";
import { useEnterPortal, useRevealComment, useRevealNode } from "../../hooks/use-reveal-node";
import {
  CommentRow,
  EmptyRow,
  NodeRow,
  PortalRow,
  SectionHeader,
} from "./explorer-rows.component";
import { RenameTagDialog } from "./rename-tag-dialog.component";
import { VariablesSection } from "./variables-section.component";

const MIN_PANE = 80;

const IS_MAC = isMacPlatform(navigator.platform);

const scrollToItems = (list: HTMLElement | null, ids: string[]): boolean => {
  if (!list) return false;
  const items = Array.from(list.querySelectorAll<HTMLElement>("[data-explorer-item]")).filter(
    (item) => ids.includes(item.dataset.explorerItem ?? ""),
  );
  const { top, bottom } = list.getBoundingClientRect();
  const isShown = (item: HTMLElement) => {
    const rect = item.getBoundingClientRect();
    return rect.top >= top && rect.bottom <= bottom;
  };
  if (!items.some(isShown)) items[0]?.scrollIntoView({ block: "nearest" });
  return items.length > 0;
};

export const Explorer: React.FC = () => {
  const { t } = useTranslation();
  const groups = useStore(selectExplorerGroups);
  const portals = useStore(selectPortals);
  const selectedNodeIds = useStore(selectSelectedNodeIds);
  const selectedCommentIds = useStore(selectSelectedCommentIds);
  const activePortalId = useStore(selectActivePortalId);
  const { variablesFraction } = useStore(selectLayout);
  const setLayout = useStore(selectSetLayout);
  const setSelection = useStore(doSetSelection);
  const toggleNodeSelection = useStore(doToggleNodeSelection);
  const toggleCommentSelection = useStore(doToggleCommentSelection);
  const renameTag = useStore(doRenameTag);
  const enterPortal = useEnterPortal();
  const revealNode = useRevealNode();
  const revealComment = useRevealComment();
  const { selectForMenu, getSelectionMenu, getNodeMenu, confirmDialog } = useNodeMenu();
  const { selectCommentForMenu, getCommentMenu } = useCommentMenu();
  const { renamePortal, deletePortal, portalDialogs } = usePortalActions();
  const { open: openMenu, element: menu } = useRowMenu();
  const bodyRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const knownSelectionRef = useRef<Set<string>>(new Set());
  const pendingScrollRef = useRef<string[] | null>(null);
  /** Shift-click anchor; invalidate when the selection changes elsewhere. */
  const anchorRef = useRef<{ id: string; nodes: string[]; comments: string[] } | null>(null);

  const [filter, setFilter] = useState("");
  const [tagMenu, setTagMenu] = useState<HTMLElement | null>(null);
  const [renamingTag, setRenamingTag] = useState<string | null>(null);
  const [openState, setOpenState] = useState<Record<string, boolean>>({ builtIn: false });
  const [bodyHeight, setBodyHeight] = useState(0);

  const isOpen = useCallback(
    (key: string, defaultOpen = true) => openState[key] ?? defaultOpen,
    [openState],
  );
  const toggle = useCallback(
    (key: string, defaultOpen = true) =>
      setOpenState((prev) => ({ ...prev, [key]: !(prev[key] ?? defaultOpen) })),
    [],
  );
  const open = useCallback(
    (...keys: string[]) =>
      setOpenState((prev) => ({ ...prev, ...Object.fromEntries(keys.map((key) => [key, true])) })),
    [],
  );
  const onToggleBranch = useCallback(
    ({ id, defaultOpen }: ExplorerBranch) => toggle(id, defaultOpen),
    [toggle],
  );
  const resizeVariables = useCallback(
    (height: number) => {
      if (bodyHeight > 0) setLayout({ variablesFraction: height / bodyHeight });
    },
    [bodyHeight, setLayout],
  );

  const parsed = useMemo(() => parseExplorerFilter(filter), [filter]);
  const filtering = isExplorerFilterActive(parsed);
  const storyTags = useMemo(() => getStoryTags(groups.flatMap((g) => g.nodes)), [groups]);
  const placements = useMemo(() => getPortalPlacements(groups, portals), [groups, portals]);
  const rows = useMemo(
    () => getExplorerRows({ graphs: groups, portals, placements, filter: parsed, isOpen }),
    [groups, portals, placements, parsed, isOpen],
  );

  /**
   * Range/toggle selection is limited to the current graph; reset the range anchor after external
   * selection changes.
   */
  const onRowClick = useCallback(
    (
      e: React.MouseEvent,
      id: string,
      parentKey: string,
      membership: string | undefined,
      toggleItem: (id: string) => void,
      reveal: () => void,
    ) => {
      const inGraph = (membership ?? null) === activePortalId;
      const setAnchor = (anchorId: string) => {
        const { selectedNodeIds: nodes, selectedCommentIds: comments } = useStore.getState();
        anchorRef.current = { id: anchorId, nodes, comments };
      };
      if (inGraph && isModClick(e, IS_MAC)) {
        toggleItem(id);
        setAnchor(id);
        return;
      }
      if (inGraph && e.shiftKey) {
        const saved = anchorRef.current;
        const selected = [...selectedNodeIds, ...selectedCommentIds];
        const anchor =
          saved?.nodes === selectedNodeIds && saved.comments === selectedCommentIds
            ? saved.id
            : selected[selected.length - 1] ?? null;
        const siblings = [...rows.main, ...rows.unused].filter(
          (row): row is ExplorerRow & ExplorerItemRow =>
            "parentKey" in row && row.parentKey === parentKey,
        );
        const nodeIds = siblings.flatMap((row) => (row.kind === "node" ? [row.node.id] : []));
        const commentIds = siblings.flatMap((row) => (row.kind === "comment" ? [row.comment.id] : []));
        const range = new Set(getRangeSelection([...nodeIds, ...commentIds], anchor, id));
        setSelection(
          nodeIds.filter((n) => range.has(n)),
          commentIds.filter((c) => range.has(c)),
        );
        if (anchor) setAnchor(anchor);
        return;
      }
      reveal();
      setAnchor(id);
    },
    [activePortalId, selectedNodeIds, selectedCommentIds, rows, setSelection],
  );

  const onNodeClick = useCallback(
    (e: React.MouseEvent, node: Node, parentKey: string) =>
      onRowClick(e, node.id, parentKey, node.data.portalMembership, toggleNodeSelection, () =>
        revealNode(node),
      ),
    [onRowClick, toggleNodeSelection, revealNode],
  );

  const onCommentClick = useCallback(
    (e: React.MouseEvent, comment: StoryComment, parentKey: string) =>
      onRowClick(e, comment.id, parentKey, comment.portalMembership, toggleCommentSelection, () =>
        revealComment(comment),
      ),
    [onRowClick, toggleCommentSelection, revealComment],
  );

  const onNodeMenu = useCallback(
    (node: Node, portal: Portal | undefined, position: ContextMenuPosition) => {
      if (selectForMenu(node)) {
        openMenu(getSelectionMenu(), position);
        return;
      }
      const [first, ...rest] = getNodeMenu(node);
      openMenu(
        [
          { label: t("explorer.goTo"), action: () => revealNode(node) },
          portal
            ? { ...first, divider: true, action: () => enterPortal(portal.id) }
            : { ...first, divider: true },
          ...(portal ? [{ label: t("explorer.renamePortal"), action: () => renamePortal(portal) }] : []),
          ...rest,
          ...(portal ? [{ label: t("explorer.deletePortal"), action: () => deletePortal(portal) }] : []),
        ],
        position,
      );
    },
    [selectForMenu, getSelectionMenu, getNodeMenu, openMenu, revealNode, enterPortal, renamePortal, deletePortal, t],
  );

  const onCommentMenu = useCallback(
    (comment: StoryComment, position: ContextMenuPosition) => {
      if (selectCommentForMenu(comment)) {
        openMenu(getSelectionMenu(), position);
        return;
      }
      const [edit, ...rest] = getCommentMenu(comment);
      openMenu(
        [
          { label: t("explorer.goTo"), action: () => revealComment(comment) },
          {
            ...edit,
            divider: true,
            action: (e) => {
              revealComment(comment);
              edit.action(e);
            },
          },
          ...rest,
        ],
        position,
      );
    },
    [selectCommentForMenu, getSelectionMenu, getCommentMenu, openMenu, revealComment, t],
  );

  const onUnusedPortalMenu = useCallback(
    (portal: Portal, position: ContextMenuPosition) =>
      openMenu(
        [
          { label: t("explorer.enterPortal"), action: () => enterPortal(portal.id) },
          { label: t("explorer.renamePortal"), action: () => renamePortal(portal) },
          { label: t("explorer.deletePortal"), action: () => deletePortal(portal), divider: true },
        ],
        position,
      ),
    [openMenu, enterPortal, renamePortal, deletePortal, t],
  );

  const renderRow = (row: ExplorerRow) => {
    switch (row.kind) {
      case "node": {
        const { node, portal } = row;
        const shared = {
          node,
          depth: row.depth,
          selected: selectedNodeIds.includes(node.id),
          onClick: (e: React.MouseEvent) => onNodeClick(e, node, row.parentKey),
          onMenu: (position: ContextMenuPosition) => onNodeMenu(node, portal, position),
        };
        return portal ? (
          <PortalRow
            key={row.key}
            {...shared}
            portal={portal}
            branch={row.branch}
            active={portal.id === activePortalId}
            onToggle={onToggleBranch}
            onDoubleClick={() => enterPortal(portal.id)}
            onRename={() => renamePortal(portal)}
            onDelete={() => deletePortal(portal)}
          />
        ) : (
          <NodeRow key={row.key} {...shared} label={row.label} />
        );
      }
      case "comment":
        return (
          <CommentRow
            key={row.key}
            comment={row.comment}
            depth={row.depth}
            selected={selectedCommentIds.includes(row.comment.id)}
            onClick={(e) => onCommentClick(e, row.comment, row.parentKey)}
            onMenu={(position) => onCommentMenu(row.comment, position)}
          />
        );
      case "portal":
        return (
          <PortalRow
            key={row.key}
            portal={row.portal}
            branch={row.branch}
            depth={row.depth}
            active={row.portal.id === activePortalId}
            onToggle={onToggleBranch}
            onClick={() => enterPortal(row.portal.id)}
            onRename={() => renamePortal(row.portal)}
            onDelete={() => deletePortal(row.portal)}
            onMenu={(position) => onUnusedPortalMenu(row.portal, position)}
          />
        );
      case "empty":
        return (
          <EmptyRow key={row.key} depth={row.depth}>
            {filtering ? t("explorer.noMatches") : t("explorer.empty")}
          </EmptyRow>
        );
    }
  };

  useEffect(() => {
    const ids = pendingScrollRef.current;
    pendingScrollRef.current = null;
    if (ids) scrollToItems(listRef.current, ids);
  });

  useEffect(() => {
    const known = knownSelectionRef.current;
    const selected = [...selectedNodeIds, ...selectedCommentIds];
    knownSelectionRef.current = new Set(selected);
    const added = selected.filter((id) => !known.has(id));
    const anchor = anchorRef.current;
    const pickedHere = anchor?.nodes === selectedNodeIds && anchor.comments === selectedCommentIds;
    if (!added.length || pickedHere || scrollToItems(listRef.current, added)) return;
    const graph = groups.find(
      ({ nodes, comments }) =>
        nodes.some((n) => n.id === added[0]) || comments.some((c) => c.id === added[0]),
    );
    if (!graph) return;
    const closed = getBranchesTo(graph.portalId, placements).filter((key) => !isOpen(key));
    if (!closed.length) return;
    pendingScrollRef.current = added;
    open(...closed);
    // Only a new selection reveals its row: closing a branch over the selection must keep it closed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedNodeIds, selectedCommentIds]);

  useEffect(() => {
    const body = bodyRef.current;
    if (!body) return;
    const observer = new ResizeObserver(([entry]) => setBodyHeight(entry.contentRect.height));
    observer.observe(body);
    return () => observer.disconnect();
  }, []);

  const variablesOpen = isOpen("variables");
  const mainOpen = isOpen("main");
  const unusedOpen = isOpen("unused");

  return (
    <Box sx={{ display: "flex", flexDirection: "column", minHeight: 0, flex: 1 }}>
      <Box sx={{ p: "10px 10px 6px" }}>
        <TextField
          size="small"
          fullWidth
          placeholder={t("explorer.filter")}
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          inputProps={{ "aria-label": t("explorer.filterLabel"), style: { fontSize: "12px" } }}
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                <SearchIcon sx={{ fontSize: "12px", color: "text.secondary" }} />
              </InputAdornment>
            ),
            endAdornment: storyTags.length > 0 && (
              <InputAdornment position="end">
                <Tooltip title={t("explorer.filterByTag")}>
                  <IconButton
                    edge="end"
                    aria-label={t("explorer.filterByTag")}
                    aria-haspopup="menu"
                    aria-expanded={!!tagMenu}
                    onClick={(e) => setTagMenu(e.currentTarget)}
                    sx={{
                      width: "22px",
                      height: "22px",
                      color: parsed.tags.length ? "primary.light" : "text.secondary",
                      "&:hover": { color: "text.primary" },
                      "& .MuiSvgIcon-root": { fontSize: "12px" },
                    }}
                  >
                    <TagIcon />
                  </IconButton>
                </Tooltip>
              </InputAdornment>
            ),
          }}
        />
        <Menu
          anchorEl={tagMenu}
          open={!!tagMenu}
          onClose={() => setTagMenu(null)}
          anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
          transformOrigin={{ vertical: "top", horizontal: "right" }}
        >
          {storyTags.map((tag) => (
            <MenuItem
              key={tag}
              selected={parsed.tags.includes(tag.toLowerCase())}
              onClick={() => setFilter((value) => toggleFilterTag(value, tag))}
            >
              #{tag}
            </MenuItem>
          ))}
          <Divider />
          <MenuItem
            // Undo can take the last tag away while the menu is open.
            disabled={!storyTags.length}
            onClick={() => {
              setTagMenu(null);
              setRenamingTag(
                storyTags.find((tag) => parsed.tags.includes(tag.toLowerCase())) ?? storyTags[0] ?? null,
              );
            }}
          >
            {t("explorer.renameTag")}
          </MenuItem>
        </Menu>
        {renamingTag !== null && (
          <RenameTagDialog
            tags={storyTags}
            initialTag={renamingTag}
            onClose={() => setRenamingTag(null)}
            onRename={(from, to) => {
              renameTag(from, to);
              if (!parsed.tags.includes(from.toLowerCase())) return;
              setFilter((value) => {
                const without = toggleFilterTag(value, from);
                // Read what's left: a rename that only changes case leaves no term for the new name.
                return parseExplorerFilter(without).tags.includes(to.toLowerCase())
                  ? without
                  : toggleFilterTag(without, to);
              });
            }}
          />
        )}
      </Box>
      <Box ref={bodyRef} sx={{ flex: 1, minHeight: 0, display: "flex", flexDirection: "column" }}>
        <Box ref={listRef} sx={{ flex: 1, minHeight: `${MIN_PANE}px`, overflowY: "auto", pb: "8px" }}>
          <Box component="section" aria-label={t("explorer.mainGraph")}>
            <SectionHeader title={t("explorer.mainGraph")} open={mainOpen} onToggle={() => toggle("main")} />
            {mainOpen && (
              <List dense disablePadding>
                {rows.main.map(renderRow)}
              </List>
            )}
          </Box>
          {rows.unused.length > 0 && (
            <Box component="section" aria-label={t("explorer.unusedPortals")} sx={{ mt: "8px" }}>
              <SectionHeader
                title={t("explorer.unusedPortals")}
                open={unusedOpen}
                onToggle={() => toggle("unused")}
                count={placements.unused.length}
              />
              {unusedOpen && (
                <List dense disablePadding>
                  {rows.unused.map(renderRow)}
                </List>
              )}
            </Box>
          )}
        </Box>
        {variablesOpen && (
          <ResizeHandle
            orientation="horizontal"
            label={t("explorer.resizeVariables")}
            size={variablesFraction * bodyHeight}
            onResize={resizeVariables}
            min={MIN_PANE}
            max={Math.max(MIN_PANE, bodyHeight - MIN_PANE)}
            invert
          />
        )}
        <Box
          component="section"
          aria-label={t("explorer.variables")}
          sx={{
            flex: variablesOpen ? `0 0 ${variablesFraction * 100}%` : "0 0 auto",
            minHeight: 0,
            display: "flex",
            flexDirection: "column",
            borderTop: variablesOpen ? 0 : "1px solid",
            borderColor: "divider",
          }}
        >
          <VariablesSection isOpen={isOpen} toggle={toggle} open={open} />
        </Box>
      </Box>
      {menu}
      {confirmDialog}
      {portalDialogs}
    </Box>
  );
};
