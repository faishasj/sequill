import { useCallback } from "react";
import { getViewportForBounds, useReactFlow, useStoreApi } from "@xyflow/react";
import { isRunVisible, LayoutState, SidebarView, useStore } from "@store";
import { getBoundingBox, GraphChange, NodeBox, StoryChange, StoryPart } from "@utils";
import { selectSelectedNodeId } from "@features/story-editor/store/selectors";

const PADDING = 0.2;
const MIN_ZOOM = 0.1;

const SIDEBAR_VIEW: Partial<Record<StoryPart, SidebarView>> = {
  variables: "explorer",
  portals: "explorer",
  images: "assets",
  sounds: "assets",
  settings: "settings",
  theme: "settings",
};

const isPartVisible = (part: StoryPart, layout: LayoutState): boolean => {
  const runPane = isRunVisible(layout) ? layout.runPane : null;
  if (part === "script") return runPane === "script";
  if ((part === "customCss" || part === "theme") && runPane === "style") return true;
  return !layout.runPoppedOut && !!layout.sidebarView && SIDEBAR_VIEW[part] === layout.sidebarView;
};

/** Returns whether the change is in sight, after going to it if it's on a graph. */
export const useShowChange = () => {
  const reactFlow = useReactFlow();
  const flowStore = useStoreApi();

  return useCallback(
    (change: StoryChange): boolean => {
      const { activePortalId, layout, setActivePortalId, setLayout, setSelection } = useStore.getState();
      if (change.part !== "graph") return isPartVisible(change.part, layout);
      if (layout.runPoppedOut) return false;

      const graphs = new Set(change.items.map((item) => item.portalId));
      const isHere = graphs.has(activePortalId);
      if (!isHere && graphs.size > 1) return false;
      const portalId = isHere ? activePortalId : change.items[0].portalId;
      const items = change.items.filter((item) => item.portalId === portalId);

      const [first] = items;
      const tab = items.length === 1 ? first.tab : null;
      const selectedNodeId = selectSelectedNodeId(useStore.getState());
      if (isHere && tab && layout.inspectorTab === tab && selectedNodeId === first.id) return true;

      const isInView = ({ x, y, height }: NodeBox) => {
        const { width: viewWidth, height: viewHeight, transform } = flowStore.getState();
        const [left, top, zoom] = transform;
        const centreX = x * zoom + left;
        const centreY = (y + height / 2) * zoom + top;
        return centreX >= 0 && centreX <= viewWidth && centreY >= 0 && centreY <= viewHeight;
      };
      const needsMove = () => !isHere || !items.some((item) => isInView(item.box));

      setActivePortalId(portalId);
      const getIds = (list: GraphChange[]) => list.filter((item) => item.type !== "removed").map((item) => item.id);
      const nodeIds = getIds(items.filter((item) => !item.isComment));
      const commentIds = getIds(items.filter((item) => item.isComment));
      if (items.every((item) => item.isComment)) setLayout({ commentsHidden: false });
      const isSelected = nodeIds.includes(selectedNodeId) && !items.some((item) => item.type === "added");
      const isObvious = items.every((item) => item.type === "drawn" || item.type === "removed");
      if (nodeIds.length + commentIds.length > 0 && !isSelected && (!isObvious || needsMove()))
        setSelection(nodeIds, commentIds);
      if (tab) setLayout({ inspectorTab: tab });

      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          if (!needsMove()) return;
          const { width, height } = flowStore.getState();
          const { left, right, top, bottom } = getBoundingBox(items.map((item) => item.box));
          const zoom = reactFlow.getZoom();
          reactFlow.setViewport(
            getViewportForBounds(
              { x: left, y: top, width: right - left, height: bottom - top },
              width,
              height,
              Math.min(zoom, MIN_ZOOM),
              zoom,
              PADDING,
            ),
          );
        }),
      );
      return true;
    },
    [flowStore, reactFlow],
  );
};
