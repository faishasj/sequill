export interface ExplorerPane {
  height: number;
  max: number;
}

interface ExplorerPanesOptions {
  bodyHeight: number;
  /** The smallest height the node list and each open pane can be resized to. */
  minPane: number;
  headerHeight: number;
  /** Shares of the body height, 0–1; `null` for a collapsed pane. */
  variables: number | null;
  sounds: number | null;
}

/** Heights and limits of the stacked Variables and Sounds panes: Sounds grows into an open Variables first. */
export const getExplorerPanes = ({
  bodyHeight,
  minPane,
  headerHeight,
  variables,
  sounds,
}: ExplorerPanesOptions): { variables: ExplorerPane; sounds: ExplorerPane } => {
  const headers = [variables, sounds].filter((share) => share === null).length * headerHeight;
  const room = Math.max(0, bodyHeight - minPane - headers);
  const wanted = ((variables ?? 0) + (sounds ?? 0)) * bodyHeight;
  const scale = wanted > room ? room / wanted : 1;
  const variablesHeight = (variables ?? 0) * bodyHeight * scale;
  const soundsHeight = (sounds ?? 0) * bodyHeight * scale;
  return {
    variables: { height: variablesHeight, max: Math.max(minPane, room - soundsHeight) },
    sounds: {
      height: soundsHeight,
      max: Math.max(minPane, variables === null ? room : variablesHeight + soundsHeight - minPane),
    },
  };
};
