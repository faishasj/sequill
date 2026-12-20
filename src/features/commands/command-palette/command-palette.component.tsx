import { useTranslation } from "react-i18next";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Box, InputBase, Typography, useTheme } from "@mui/material";
import { Node } from "@models";
import { selectLayout, selectSetLayout, useStore } from "@store";
import {
  formatShortcut,
  fuzzyFilter,
  getNodeKind,
  getNodeLabel,
  isMacPlatform,
  NodeGlyph,
} from "@utils";
import { Modal, ModalFooter, NodeKindIcon } from "@ui";
import {
  selectExplorerGroups,
  selectPortals,
} from "@features/story-editor/store/selectors";
import { useRevealNode } from "@features/story-editor/hooks/use-reveal-node";
import { Command } from "../use-commands";

const MAX_NODE_RESULTS = 30;

interface PaletteItem {
  key: string;
  section: "Commands" | "Nodes";
  label: string;
  /** Extra text matched by the filter but not shown as the label. */
  searchText: string;
  detail?: string;
  glyph?: { kind: NodeGlyph; color: string };
  run: () => void;
}

export const CommandPalette: React.FC<{ commands: Command[] }> = ({ commands }) => {
  const { t } = useTranslation();
  const theme = useTheme();
  const { paletteOpen } = useStore(selectLayout);
  const setLayout = useStore(selectSetLayout);
  const groups = useStore(selectExplorerGroups);
  const portals = useStore(selectPortals);
  const revealNode = useRevealNode();

  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const listRef = useRef<HTMLDivElement>(null);
  const mac = isMacPlatform(navigator.platform);

  const close = useCallback(() => setLayout({ paletteOpen: false }), [setLayout]);

  const commandItems = useMemo<PaletteItem[]>(
    () =>
      commands
        .filter((c) => c.enabled && c.id !== "palette.open")
        .map((c) => ({
          key: c.id,
          section: "Commands",
          label: c.label,
          searchText: `${c.label} ${c.group}`,
          detail: c.shortcuts?.[0] ? formatShortcut(c.shortcuts[0], mac) : undefined,
          run: c.run,
        })),
    [commands, mac],
  );

  const nodeItems = useMemo<PaletteItem[]>(
    () =>
      groups.flatMap((group) =>
        group.nodes.map((node: Node) => {
          const kind = getNodeKind(node);
          const label = getNodeLabel(node, portals);
          return {
            key: `node:${node.id}`,
            section: "Nodes" as const,
            label,
            searchText: `${label} ${group.name} ${kind.tag ?? ""}`,
            detail: group.name,
            glyph: { kind: kind.glyph, color: theme.palette.tokens[kind.tone] },
            run: () => revealNode(node),
          };
        }),
      ),
    [groups, portals, revealNode, theme.palette.tokens],
  );

  const items = useMemo(() => {
    const searchText = (item: PaletteItem) => item.searchText;
    return [
      ...fuzzyFilter(query, commandItems, searchText),
      ...fuzzyFilter(query, nodeItems, searchText).slice(0, MAX_NODE_RESULTS),
    ];
  }, [query, commandItems, nodeItems]);

  useEffect(() => {
    if (paletteOpen) {
      setQuery("");
      setActive(0);
    }
  }, [paletteOpen]);

  useEffect(() => setActive(0), [query]);

  useEffect(() => {
    listRef.current
      ?.querySelector(`[data-index="${active}"]`)
      ?.scrollIntoView({ block: "nearest" });
  }, [active]);

  const runItem = useCallback(
    (item: PaletteItem | undefined) => {
      if (!item) return;
      close();
      item.run();
    },
    [close],
  );

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const step = e.key === "ArrowDown" ? 1 : -1;
      setActive((i) => (items.length ? (i + step + items.length) % items.length : 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      runItem(items[active]);
    }
  };

  const optionId = (index: number) => `command-palette-option-${index}`;

  return (
    <Modal open={paletteOpen} onClose={close} width={560} ariaLabel={t("editor.palette.label")}>
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          gap: "8px",
          px: "12px",
          height: "40px",
          borderBottom: "1px solid",
          borderColor: "divider",
        }}
      >
        <Box component="span" aria-hidden sx={{ color: "tokens.amber" }}>
          &gt;
        </Box>
        <InputBase
          autoFocus
          fullWidth
          placeholder={t("editor.palette.placeholder")}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={handleKeyDown}
          inputProps={{
            role: "combobox",
            "aria-label": t("editor.palette.input"),
            "aria-expanded": true,
            "aria-controls": "command-palette-list",
            "aria-activedescendant": items.length ? optionId(active) : undefined,
          }}
          sx={{ fontSize: "13px" }}
        />
      </Box>
      <Box
        id="command-palette-list"
        role="listbox"
        aria-label={t("editor.palette.results")}
        ref={listRef}
        sx={{ maxHeight: "50vh", overflowY: "auto", py: "4px" }}
      >
        {items.length === 0 && (
          <Typography variant="body2" color="text.secondary" sx={{ px: "12px", py: "8px" }}>
            {t("editor.palette.noMatches")}
          </Typography>
        )}
        {items.map((item, index) => {
          const selected = index === active;
          const sectionStart = index === 0 || items[index - 1].section !== item.section;
          return (
            <React.Fragment key={item.key}>
              {sectionStart && (
                <Typography
                  variant="overline"
                  component="div"
                  aria-hidden
                  sx={{ px: "12px", pt: "4px", color: "text.secondary", lineHeight: "22px" }}
                >
                  {t(item.section === "Commands" ? "editor.palette.commands" : "editor.palette.nodes")}
                </Typography>
              )}
              <Box
                id={optionId(index)}
                role="option"
                aria-selected={selected}
                data-index={index}
                onMouseMove={() => !selected && setActive(index)}
                onClick={() => runItem(item)}
                sx={{
                  display: "flex",
                  alignItems: "center",
                  gap: "10px",
                  height: "28px",
                  px: "12px",
                  cursor: "pointer",
                  fontSize: "12px",
                  backgroundColor: selected ? "tokens.selection" : "transparent",
                  color: selected ? "tokens.onSelection" : "text.primary",
                }}
              >
                {item.glyph && (
                  <NodeKindIcon
                    glyph={item.glyph.kind}
                    sx={{ color: selected ? "inherit" : item.glyph.color }}
                  />
                )}
                <Box
                  component="span"
                  sx={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}
                >
                  {item.label}
                </Box>
                {item.detail && (
                  <Box
                    component="span"
                    sx={{ color: selected ? "inherit" : "text.secondary", flexShrink: 0 }}
                  >
                    {item.detail}
                  </Box>
                )}
              </Box>
            </React.Fragment>
          );
        })}
      </Box>
      <ModalFooter hints={[
          ["↑↓", t("editor.hints.select")],
          ["↵", t("editor.hints.go")],
          ["esc", t("editor.hints.close")],
        ]} />
    </Modal>
  );
};
