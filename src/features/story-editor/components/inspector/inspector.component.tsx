import { useTranslation } from "react-i18next";
import React, { useEffect } from "react";
import { Box, IconButton, Tab, Tabs, Tooltip } from "@mui/material";
import { CloseIcon, CountBadge, MnemonicLabel } from "@ui";
import { getNodeLabel, hasProperties, isContentless, isPathless } from "@utils";
import { InspectorTab, selectLayout, selectSetLayout, useStore } from "@store";
import {
  selectPortals,
  selectSelectedNode,
  selectSelectedNodePaths,
} from "@features/story-editor/store/selectors";
import { doClearSelectedNode } from "@features/story-editor/store/actions";
import { ContentTab } from "../tabs/content-tab/content-tab.component";
import { PathsTab } from "../tabs/paths-tab/paths-tab.component";
import { ActionsTab } from "../tabs/actions-tab/actions-tab.component";
import { PropertiesTab } from "../tabs/properties-tab/properties-tab.component";
import { PanelHeader } from "../panel-header/panel-header.component";
import { mnemonicOf } from "@features/commands/command-specs";
import { useClearPastedIds } from "../../hooks/use-inspector-clipboard";

export const Inspector: React.FC<{ width: number }> = ({ width }) => {
  const { t } = useTranslation();
  const selectedNode = useStore(selectSelectedNode);
  const selectedNodePaths = useStore(selectSelectedNodePaths);
  const portals = useStore(selectPortals);
  const clearSelectedNode = useStore(doClearSelectedNode);
  const { inspectorTab: tab } = useStore(selectLayout);
  const setLayout = useStore(selectSetLayout);
  useClearPastedIds();

  const data = selectedNode?.data;
  const contentless = !!data && isContentless(data);
  const pathless = !!data && isPathless(data);
  const propertyless = !!data && !hasProperties(data, portals);

  useEffect(() => {
    const available = (
      [
        ["content", !contentless],
        ["paths", !pathless],
        ["actions", true],
        ["properties", !propertyless],
      ] as const
    ).filter(([, ok]) => ok);
    if (available.length && !available.some(([name]) => name === tab))
      setLayout({ inspectorTab: available[0][0] });
  }, [selectedNode?.id, contentless, pathless, propertyless, tab, setLayout]);

  if (!selectedNode) return null;

  return (
    <Box
      component="aside"
      aria-label={t("editor.inspector")}
      data-inspector
      sx={{
        width: `${width}px`,
        flexShrink: 0,
        display: "flex",
        flexDirection: "column",
        minHeight: 0,
        backgroundColor: "background.paper",
      }}
    >
      <PanelHeader title={getNodeLabel(selectedNode, portals)} active caps={false}>
        <Tooltip title={t("editor.closeInspector")}>
          <IconButton
            size="small"
            aria-label={t("editor.closeInspector")}
            onClick={clearSelectedNode}
            sx={{ color: "inherit" }}
          >
            <CloseIcon sx={{ fontSize: "12px" }} />
          </IconButton>
        </Tooltip>
      </PanelHeader>
      <Tabs
        value={tab}
        onChange={(_, value: InspectorTab) => setLayout({ inspectorTab: value })}
      >
        <Tab
          label={<MnemonicLabel label={t("editor.tabs.content")} letter={mnemonicOf("inspector.content")} />}
          value="content"
          disabled={contentless}
        />
        <Tab
          label={
            <TabLabel
              label={t("editor.tabs.paths")}
              letter={mnemonicOf("inspector.paths")}
              count={pathless ? undefined : selectedNodePaths.length}
            />
          }
          value="paths"
          disabled={pathless}
        />
        <Tab
          label={
            <TabLabel
              label={t("editor.tabs.actions")}
              letter={mnemonicOf("inspector.actions")}
              count={
                (selectedNode.data.onEnter?.length ?? 0) + (pathless ? 0 : (selectedNode.data.onExit?.length ?? 0))
              }
            />
          }
          value="actions"
        />
        <Tab
          label={
            <MnemonicLabel label={t("editor.tabs.properties")} letter={mnemonicOf("inspector.properties")} />
          }
          value="properties"
          disabled={propertyless}
        />
      </Tabs>
      <Box
        key={selectedNode.id}
        sx={{
          display: "flex",
          flexDirection: "column",
          flex: 1,
          minHeight: 0,
          overflowY: "auto",
        }}
      >
        {tab === "content" ? (
          <ContentTab />
        ) : tab === "paths" ? (
          <PathsTab />
        ) : tab === "actions" ? (
          <ActionsTab />
        ) : (
          <PropertiesTab />
        )}
      </Box>
    </Box>
  );
};

const TabLabel: React.FC<{ label: string; letter?: string; count?: number }> = ({
  label,
  letter,
  count,
}) => (
  <span>
    <MnemonicLabel label={label} letter={letter} />
    {count !== undefined && (
      <Box component="span" sx={{ ml: "8px" }}>
        <CountBadge count={count} />
      </Box>
    )}
  </span>
);
