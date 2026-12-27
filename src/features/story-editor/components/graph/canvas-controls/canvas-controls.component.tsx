import { useTranslation } from "react-i18next";
import { memo, useState } from "react";
import { Menu, MenuItem, Tooltip, useTheme } from "@mui/material";
import { MiniMap, Panel, ReactFlowState, useStore as useFlowStore } from "@xyflow/react";

import { CanvasNode, isCommentNode } from "@models";
import { useStore } from "@store";
import { getCommentTone } from "@utils";
import { commandSpec } from "@features/commands/command-specs";
import { selectActiveGraphComments } from "@features/story-editor/store/selectors";
import { CommentIcon, MinusIcon, PlusIcon } from "@ui";

import { useCanvasZoom, ZOOM_PRESETS } from "../../../hooks/use-canvas-zoom";
import { useToggleComments } from "../../../hooks/use-toggle-comments";
import "./canvas-controls.component.css";

const selectZoom = (s: ReactFlowState) => s.transform[2];
const selectMinZoom = (s: ReactFlowState) => s.minZoom;
const selectMaxZoom = (s: ReactFlowState) => s.maxZoom;

const toPercent = (zoom: number) => Math.round(zoom * 100);

export const CanvasControls = memo(function CanvasControls() {
  const { t } = useTranslation();
  const { tokens } = useTheme().palette;
  const commentCount = useStore((s) => selectActiveGraphComments(s).length);
  const commentsHidden = useStore((s) => s.layout.commentsHidden);
  const toggleComments = useToggleComments();
  const zoom = useFlowStore(selectZoom);
  const minZoom = useFlowStore(selectMinZoom);
  const maxZoom = useFlowStore(selectMaxZoom);
  const [levelMenu, setLevelMenu] = useState<HTMLElement | null>(null);
  const { zoomIn, zoomOut, zoomTo, fit } = useCanvasZoom();

  const percent = toPercent(zoom);

  return (
    <>
      <Panel position="bottom-left" className="canvas-zoom">
        <Tooltip title={commandSpec("graph.zoomOut").label}>
          <span>
            <button
              type="button"
              className="canvas-zoom__button"
              aria-label={commandSpec("graph.zoomOut").label}
              disabled={zoom <= minZoom}
              onClick={zoomOut}
            >
              <MinusIcon sx={{ fontSize: 12 }} />
            </button>
          </span>
        </Tooltip>
        <button
          type="button"
          className="canvas-zoom__button canvas-zoom__level"
          aria-label={t("canvas.zoomLevelValue", { percent })}
          aria-haspopup="menu"
          aria-expanded={!!levelMenu}
          onClick={(e) => setLevelMenu(e.currentTarget)}
        >
          {percent}%
        </button>
        <Tooltip title={commandSpec("graph.zoomIn").label}>
          <span>
            <button
              type="button"
              className="canvas-zoom__button"
              aria-label={commandSpec("graph.zoomIn").label}
              disabled={zoom >= maxZoom}
              onClick={zoomIn}
            >
              <PlusIcon sx={{ fontSize: 12 }} />
            </button>
          </span>
        </Tooltip>
        <Tooltip title={commandSpec("graph.fit").label}>
          <button type="button" className="canvas-zoom__button canvas-zoom__fit" onClick={fit}>
            {t("canvas.fit")}
          </button>
        </Tooltip>
        <Tooltip title={commandSpec("comment.toggleHidden").label}>
          <button
            type="button"
            className="canvas-zoom__button canvas-zoom__comments"
            aria-label={t("canvas.hideComments")}
            aria-pressed={commentsHidden}
            onClick={toggleComments}
          >
            <CommentIcon sx={{ fontSize: 12 }} />
            <span>{commentCount}</span>
          </button>
        </Tooltip>
      </Panel>
      <Menu
        anchorEl={levelMenu}
        open={!!levelMenu}
        onClose={() => setLevelMenu(null)}
        anchorOrigin={{ vertical: "top", horizontal: "left" }}
        transformOrigin={{ vertical: "bottom", horizontal: "left" }}
        MenuListProps={{ "aria-label": t("canvas.zoomLevel") }}
      >
        {ZOOM_PRESETS.filter((level) => level >= minZoom && level <= maxZoom).map((level) => (
          <MenuItem
            key={level}
            selected={toPercent(level) === percent}
            onClick={() => {
              zoomTo(level);
              setLevelMenu(null);
            }}
          >
            {toPercent(level)}%
          </MenuItem>
        ))}
      </Menu>
      <MiniMap<CanvasNode>
        className="canvas-minimap"
        style={{ width: 150, height: 96 }}
        ariaLabel={t("canvas.minimap")}
        nodeColor={(node) =>
          isCommentNode(node)
            ? tokens[getCommentTone(node.data.comment).fill]
            : node.selected
              ? tokens.selection
              : tokens.borderStrong
        }
        nodeStrokeColor={(node) =>
          isCommentNode(node) ? tokens[getCommentTone(node.data.comment).edge] : "none"
        }
        nodeStrokeWidth={1}
        nodeBorderRadius={0}
        maskStrokeWidth={1}
        pannable
        zoomable
      />
    </>
  );
});
