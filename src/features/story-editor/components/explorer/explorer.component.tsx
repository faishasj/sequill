import { useTranslation } from "react-i18next";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Box, Divider, IconButton, InputAdornment, List, Menu, MenuItem, TextField, Tooltip } from "@mui/material";
import { selectLayout, selectSetLayout, useStore } from "@store";
import { Node, StoryComment } from "@models";
import {
  ContextMenuPosition,
  ResizeHandle,
  SearchIcon,
  TagIcon,
  useRowMenu,
} from "@ui";
import {
  getExplorerPanes,
  getNodeLabel,
  getRangeSelection,
  getStoryTags,
  isExplorerFilterActive,
  isMacPlatform,
  isModClick,
  matchesCommentFilter,
  matchesFilterTags,
  matchesFilterText,
  parseExplorerFilter,
  toggleFilterTag,
} from "@utils";
import {
  selectActivePortalId,
  selectExplorerGroups,
  selectLoadCount,
  selectPortals,
  selectSelectedCommentIds,
  selectSelectedNodeIds,
  selectSounds,
} from "@features/story-editor/store/selectors";
import {
  doRenameTag,
  doSetActivePortalId,
  doSetSelection,
  doToggleCommentSelection,
  doToggleNodeSelection,
} from "@features/story-editor/store/actions";
import { useCommentMenu } from "../../hooks/use-comment-menu";
import { useNodeMenu } from "../../hooks/use-node-menu";
import { useEnterPortal, useRevealComment, useRevealNode } from "../../hooks/use-reveal-node";
import {
  CommentRow,
  EmptyRow,
  NodeRow,
  SECTION_HEADER_HEIGHT,
  SectionHeader,
} from "./explorer-rows.component";
import { PortalEntry, PortalsSection } from "./portals-section.component";
import { RenameTagDialog } from "./rename-tag-dialog.component";
import { SoundsSection } from "./sounds-section.component";
import { VariablesSection } from "./variables-section.component";

const MIN_PANE = 80;

const getPaneSx = (open: boolean, fraction: number) => ({
  flex: open ? `0 1 ${fraction * 100}%` : "0 0 auto",
  minHeight: 0,
  display: "flex",
  flexDirection: "column",
  borderTop: open ? 0 : "1px solid",
  borderColor: "divider",
});

const IS_MAC = isMacPlatform(navigator.platform);

const findItems = (list: HTMLElement, ids: string[]) =>
  Array.from(list.querySelectorAll<HTMLElement>("[data-explorer-item]")).filter((item) =>
    ids.includes(item.dataset.explorerItem ?? ""),
  );

const scrollIntoList = (list: HTMLElement, ids: string[]): boolean => {
  const items = findItems(list, ids);
  const { top, bottom } = list.getBoundingClientRect();
  const isShown = (item: HTMLElement) => {
    const rect = item.getBoundingClientRect();
    return rect.top >= top && rect.bottom <= bottom;
  };
  if (!items.some(isShown)) items[0]?.scrollIntoView({ block: "nearest" });
  return items.length > 0;
};

const scrollToTop = (list: HTMLElement, id: string): boolean => {
  const [item] = findItems(list, [id]);
  if (!item) return false;
  list.scrollTop += item.getBoundingClientRect().top - list.getBoundingClientRect().top;
  return true;
};

export const Explorer: React.FC = () => <StoryExplorer key={useStore(selectLoadCount)} />;

const StoryExplorer: React.FC = () => {
  const { t } = useTranslation();
  const groups = useStore(selectExplorerGroups);
  const portals = useStore(selectPortals);
  const selectedNodeIds = useStore(selectSelectedNodeIds);
  const selectedCommentIds = useStore(selectSelectedCommentIds);
  const activePortalId = useStore(selectActivePortalId);
  const hasSounds = useStore(selectSounds).length > 0;
  const { variablesFraction, soundsFraction, explorerFocus } = useStore(selectLayout);
  const setLayout = useStore(selectSetLayout);
  const setSelection = useStore(doSetSelection);
  const toggleNodeSelection = useStore(doToggleNodeSelection);
  const toggleCommentSelection = useStore(doToggleCommentSelection);
  const renameTag = useStore(doRenameTag);
  const setActivePortalId = useStore(doSetActivePortalId);
  const enterPortal = useEnterPortal();
  const revealNode = useRevealNode();
  const revealComment = useRevealComment();
  const { selectForMenu, getSelectionMenu, getNodeMenu, confirmDialog } = useNodeMenu();
  const { selectCommentForMenu, getCommentMenu } = useCommentMenu();
  const { open: openMenu, element: menu } = useRowMenu();
  const bodyRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const shownRef = useRef<{ selected: string[]; portalId: string | null }>({
    selected: [],
    portalId: null,
  });
  const clickedPortalRef = useRef<string | null>(null);
  const pendingScrollRef = useRef<(() => void) | null>(null);
  /** Shift-click anchor; invalidate when the selection changes elsewhere. */
  const anchorRef = useRef<{ id: string; nodes: string[]; comments: string[] } | null>(null);

  const [filter, setFilter] = useState("");
  const [tagMenu, setTagMenu] = useState<HTMLElement | null>(null);
  const [renamingTag, setRenamingTag] = useState<string | null>(null);
  const [collapsed, setCollapsed] = useState<Set<string>>(
    () => new Set(hasSounds ? ["builtIn"] : ["builtIn", "sounds"]),
  );
  const [bodyHeight, setBodyHeight] = useState(0);

  const isOpen = useCallback((key: string) => !collapsed.has(key), [collapsed]);
  const toggle = useCallback((key: string) => {
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }, []);
  const open = useCallback((key: string) => {
    setCollapsed((prev) => {
      if (!prev.has(key)) return prev;
      const next = new Set(prev);
      next.delete(key);
      return next;
    });
  }, []);
  useEffect(() => {
    if (hasSounds) open("sounds");
  }, [hasSounds, open]);
  useEffect(() => {
    if (!explorerFocus) return;
    open(explorerFocus);
    setLayout({ explorerFocus: null });
  }, [explorerFocus, open, setLayout]);
  const variablesOpen = isOpen("variables");
  const soundsOpen = isOpen("sounds");
  const panes = getExplorerPanes({
    bodyHeight,
    minPane: MIN_PANE,
    headerHeight: SECTION_HEADER_HEIGHT,
    variables: variablesOpen ? variablesFraction : null,
    sounds: soundsOpen ? soundsFraction : null,
  });
  const resizeVariables = (height: number) => {
    if (bodyHeight <= 0) return;
    setLayout({
      variablesFraction: height / bodyHeight,
      ...(soundsOpen && { soundsFraction: panes.sounds.height / bodyHeight }),
    });
  };
  const resizeSounds = (height: number) => {
    if (bodyHeight <= 0) return;
    setLayout({
      soundsFraction: height / bodyHeight,
      ...(variablesOpen && {
        variablesFraction: (panes.variables.height + panes.sounds.height - height) / bodyHeight,
      }),
    });
  };

  const parsed = useMemo(() => parseExplorerFilter(filter), [filter]);
  const filtering = isExplorerFilterActive(parsed);
  const storyTags = useMemo(() => getStoryTags(groups.flatMap((g) => g.nodes)), [groups]);
  const { mainRows, mainComments, portalEntries } = useMemo(() => {
    const [main, ...portalGroups] = groups.map((group) => ({
      group,
      rows: group.nodes
        .filter((node) => matchesFilterTags(node, parsed))
        .map((node) => ({ node, label: getNodeLabel(node, portals) })),
    }));
    const entries: PortalEntry[] = [];
    portalGroups.forEach(({ group, rows }) => {
      const portal = portals.find((p) => p.id === group.portalId);
      if (!portal) return;
      // A portal whose name matches the text keeps all its nodes that match the tags, and
      // its comments unless the filter has tags.
      const nameMatches = !!parsed.text && matchesFilterText(portal.name, parsed);
      const shown = nameMatches ? rows : rows.filter((r) => matchesFilterText(r.label, parsed));
      const comments = group.comments.filter((c) =>
        nameMatches ? !parsed.tags.length : matchesCommentFilter(c, parsed),
      );
      if (
        !filtering ||
        shown.length > 0 ||
        comments.length > 0 ||
        (nameMatches && !parsed.tags.length)
      ) {
        entries.push({ portal, rows: shown, comments });
      }
    });
    return {
      mainRows: main.rows.filter((r) => matchesFilterText(r.label, parsed)),
      mainComments: main.group.comments.filter((c) => matchesCommentFilter(c, parsed)),
      portalEntries: entries,
    };
  }, [groups, portals, parsed, filtering]);

  /**
   * Range/toggle selection is limited to the current graph; reset the range anchor after external
   * selection changes.
   */
  const onRowClick = useCallback(
    (
      e: React.MouseEvent,
      id: string,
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
        const entry = membership
          ? portalEntries.find((p) => p.portal.id === membership)
          : undefined;
        const nodeIds = (membership ? entry?.rows ?? [] : mainRows).map((r) => r.node.id);
        const commentIds = (membership ? entry?.comments ?? [] : mainComments).map((c) => c.id);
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
    [activePortalId, selectedNodeIds, selectedCommentIds, mainRows, mainComments, portalEntries, setSelection],
  );

  const onNodeClick = useCallback(
    (e: React.MouseEvent, node: Node) =>
      onRowClick(e, node.id, node.data.portalMembership, toggleNodeSelection, () =>
        revealNode(node),
      ),
    [onRowClick, toggleNodeSelection, revealNode],
  );

  const onNodeDoubleClick = useCallback(
    ({ data: { isPortalRef, portalId } }: Node) => {
      if (isPortalRef && portalId && portals.some((p) => p.id === portalId)) enterPortal(portalId);
    },
    [portals, enterPortal],
  );

  const onPortalClick = useCallback(
    (portalId: string) => {
      clickedPortalRef.current = portalId;
      setActivePortalId(portalId);
    },
    [setActivePortalId],
  );

  const onCommentClick = useCallback(
    (e: React.MouseEvent, comment: StoryComment) =>
      onRowClick(e, comment.id, comment.portalMembership, toggleCommentSelection, () =>
        revealComment(comment),
      ),
    [onRowClick, toggleCommentSelection, revealComment],
  );

  const onNodeMenu = useCallback(
    (node: Node, position: ContextMenuPosition) => {
      if (selectForMenu(node)) {
        openMenu(getSelectionMenu(), position);
        return;
      }
      const [first, ...rest] = getNodeMenu(node);
      openMenu(
        [{ label: t("explorer.goTo"), action: () => revealNode(node) }, { ...first, divider: true }, ...rest],
        position,
      );
    },
    [selectForMenu, getSelectionMenu, getNodeMenu, openMenu, revealNode, t],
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

  useEffect(() => {
    const scroll = pendingScrollRef.current;
    pendingScrollRef.current = null;
    scroll?.();
  });

  useEffect(() => {
    const list = listRef.current;
    const shown = shownRef.current;
    const clickedPortal = clickedPortalRef.current;
    const selected = [...selectedNodeIds, ...selectedCommentIds];
    shownRef.current = { selected, portalId: activePortalId };
    clickedPortalRef.current = null;

    const added = selected.filter((id) => !shown.selected.includes(id));
    const entered =
      activePortalId && activePortalId !== shown.portalId ? activePortalId : null;
    const anchor = anchorRef.current;
    const clickedHere = added.length
      ? anchor?.nodes === selectedNodeIds && anchor.comments === selectedCommentIds
      : entered === clickedPortal;
    if (!list || clickedHere || (!added.length && !entered)) return;
    const scroll = () =>
      entered && !added.length ? scrollToTop(list, entered) : scrollIntoList(list, added);
    if (scroll()) return;

    const sections = !activePortalId
      ? ["main"]
      : added.length
        ? ["portals", activePortalId]
        : ["portals"];
    if (sections.every(isOpen)) return;
    pendingScrollRef.current = scroll;
    sections.forEach(open);
    // Only a new selection or portal scrolls: collapsing a section over it must keep it collapsed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedNodeIds, selectedCommentIds, activePortalId]);

  useEffect(() => {
    const body = bodyRef.current;
    if (!body) return;
    const observer = new ResizeObserver(([entry]) => setBodyHeight(entry.contentRect.height));
    observer.observe(body);
    return () => observer.disconnect();
  }, []);

  const mainOpen = isOpen("main");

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
                {mainRows.map(({ node, label }) => (
                  <NodeRow
                    key={node.id}
                    node={node}
                    label={label}
                    depth={1}
                    selected={selectedNodeIds.includes(node.id)}
                    onClick={(e) => onNodeClick(e, node)}
                    onDoubleClick={() => onNodeDoubleClick(node)}
                    onMenu={(position) => onNodeMenu(node, position)}
                  />
                ))}
                {mainComments.map((comment) => (
                  <CommentRow
                    key={comment.id}
                    comment={comment}
                    depth={1}
                    selected={selectedCommentIds.includes(comment.id)}
                    onClick={(e) => onCommentClick(e, comment)}
                    onMenu={(position) => onCommentMenu(comment, position)}
                  />
                ))}
                {mainRows.length === 0 && mainComments.length === 0 && (
                  <EmptyRow depth={1}>{filtering ? t("explorer.noMatches") : t("explorer.empty")}</EmptyRow>
                )}
              </List>
            )}
          </Box>
          <PortalsSection
            entries={portalEntries}
            total={portals.length}
            filtering={filtering}
            isOpen={isOpen}
            toggle={toggle}
            open={open}
            onPortalClick={onPortalClick}
            onNodeClick={onNodeClick}
            onNodeDoubleClick={onNodeDoubleClick}
            onNodeMenu={onNodeMenu}
            onCommentClick={onCommentClick}
            onCommentMenu={onCommentMenu}
          />
        </Box>
        {variablesOpen && (
          <ResizeHandle
            orientation="horizontal"
            label={t("explorer.resizeVariables")}
            size={panes.variables.height}
            onResize={resizeVariables}
            min={MIN_PANE}
            max={panes.variables.max}
            invert
          />
        )}
        <Box
          component="section"
          aria-label={t("explorer.variables")}
          sx={getPaneSx(variablesOpen, variablesFraction)}
        >
          <VariablesSection isOpen={isOpen} toggle={toggle} open={open} />
        </Box>
        {soundsOpen && (
          <ResizeHandle
            orientation="horizontal"
            label={t("sounds.resize")}
            size={panes.sounds.height}
            onResize={resizeSounds}
            min={MIN_PANE}
            max={panes.sounds.max}
            invert
          />
        )}
        <Box component="section" aria-label={t("sounds.sounds")} sx={getPaneSx(soundsOpen, soundsFraction)}>
          <SoundsSection isOpen={isOpen} toggle={toggle} open={open} />
        </Box>
      </Box>
      {menu}
      {confirmDialog}
    </Box>
  );
};
