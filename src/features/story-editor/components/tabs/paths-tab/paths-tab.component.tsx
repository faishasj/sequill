import { useTranslation } from "react-i18next";
import { t as translate } from "@i18n";
import React, { useCallback, useId, useMemo, useState } from "react";
import {
  Box,
  Button,
  ButtonBase,
  IconButton,
  MenuItem,
  Select,
  TextField,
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
import {
  AlertDialog,
  AlertDialogProps,
  Checkbox,
  ChevronRightIcon,
  ContextMenuAction,
  ContextMenuPosition,
  DragIndicatorIcon,
  FieldRow,
  Hint,
  MouseSolidIcon,
  NodeKindIcon,
  Section,
  SkipForwardSolidIcon,
  TextCursorInputGlyphIcon,
  TrashIcon,
  useRowMenu,
} from "@ui";
import {
  Condition,
  NodeButton,
  ButtonResponseVariable,
  COUNTER_MAGIC_VARIABLES,
  ResponseVariable,
  PathOptions,
  Path,
  Variable,
  NodeData,
  PATH_TYPE,
} from "@models";
import {
  selectNodes,
  selectPastedIds,
  selectPortals,
  selectSelectedNode,
  selectSelectedNodePaths,
  selectVariables,
  doUpdateNode,
  doUpdatePath,
  doDeletePath,
  doReorderNodePaths,
  doBeginBatch,
  doCommitBatch,
} from "@features/story-editor/store";
import { useStore } from "@store";
import {
  getChoiceDeletionWarning,
  getContentLinks,
  getMeaningTargets,
  getNodeChoices,
  getNodeKind,
  getNodeLabel,
  getPathChances,
  getPathLabel,
  getPathTypeWarning,
  markLinkConditions,
  isContentless,
  moveItem,
} from "@utils";
import { useCopiedIds, useInspectorClipboard } from "../../../hooks/use-inspector-clipboard";
import { useRevealNode } from "../../../hooks/use-reveal-node";
import { VariableMeaningTests } from "../meaning-test/meaning-test.component";
import { MeaningRows } from "./meaning-rows.component";
import {
  CardButtons,
  CardLabel,
  ConditionList,
  InspectorCard,
  blankCondition,
  iconButtonSx,
  pastedSx,
  ruleSx,
  smallButtonSx,
} from "../inspector-card/inspector-card.component";

const REPLY_LABEL_WIDTH = 88;

const PATH_TYPE_OPTIONS = [
  {
    value: PATH_TYPE.TEXT,
    get label() {
      return translate("inspector.paths.text");
    },
    Icon: TextCursorInputGlyphIcon,
    get hint() {
      return translate("inspector.paths.textHint");
    },
  },
  {
    value: PATH_TYPE.BUTTON,
    get label() {
      return translate("inspector.paths.choice");
    },
    Icon: MouseSolidIcon,
    get hint() {
      return translate("inspector.paths.choiceHint");
    },
  },
  {
    value: PATH_TYPE.AUTO,
    get label() {
      return translate("inspector.paths.auto");
    },
    Icon: SkipForwardSolidIcon,
    get hint() {
      return translate("inspector.paths.autoHint");
    },
  },
];

export const PathsTab = () => {
  const { t } = useTranslation();
  const variables = useStore(selectVariables);
  const selectedNode = useStore(selectSelectedNode);
  const selectedNodePaths = useStore(selectSelectedNodePaths);
  const updateNode = useStore(doUpdateNode);
  const updatePath = useStore(doUpdatePath);
  const deletePath = useStore(doDeletePath);
  const reorderNodePaths = useStore(doReorderNodePaths);

  const variableList = useMemo(
    () => [
      selectedNode.data.pathType === PATH_TYPE.BUTTON
        ? ButtonResponseVariable
        : ResponseVariable,
      ...COUNTER_MAGIC_VARIABLES,
      ...variables,
    ],
    [selectedNode.data.pathType, variables],
  );

  const choices = useMemo(
    () => getNodeChoices(selectedNode.data),
    [selectedNode.data],
  );
  const links = useMemo(
    () => getContentLinks(selectedNode.data.content),
    [selectedNode.data.content],
  );

  const setConditions = useCallback(
    (
      path: Path,
      modifier: (conditions: Condition[]) => Condition[],
      name: string,
    ) =>
      updatePath(
        path.id,
        {
          data: {
            ...path.data,
            conditions: modifier(path.data.conditions || []),
          },
        },
        name,
      ),
    [updatePath],
  );

  const setPathOptions = useCallback(
    (modifier: (pathOptions: PathOptions) => PathOptions, name: string) =>
      updateNode(
        selectedNode.id,
        {
          data: {
            ...selectedNode.data,
            pathOptions: modifier(selectedNode.data.pathOptions || {}),
          },
        },
        name,
      ),
    [selectedNode, updateNode],
  );

  const onDragEnd = useCallback(
    ({ source, destination }: DropResult) => {
      if (!destination || source.index === destination.index) return;
      reorderNodePaths(
        selectedNode.id,
        moveItem(selectedNodePaths, source.index, destination.index).map(
          (p) => p.id,
        ),
      );
    },
    [selectedNode.id, selectedNodePaths, reorderNodePaths],
  );

  const { pathType, pathOptions, isForkNode, random } = selectedNode.data;

  const setRandom = useCallback(
    (checked: boolean) =>
      updateNode(
        selectedNode.id,
        { data: { ...selectedNode.data, random: checked || undefined } },
        t("undo.setRandomPath"),
      ),
    [selectedNode, updateNode, t],
  );

  const ignoreId = useId();
  const isRandom = !!isForkNode && !!random;
  /** Typed replies pick this node's paths: a portal on a graph keeps a Text path type but takes no reply. */
  const matchesReplies = pathType === PATH_TYPE.TEXT && !isContentless(selectedNode.data);
  const meaningTargets = useMemo(() => {
    const conditions = selectedNodePaths.flatMap((p) => p.data?.conditions ?? []);
    return getMeaningTargets(
      matchesReplies ? conditions.filter((c) => c.variable !== ResponseVariable.id) : conditions,
      variableList,
    );
  }, [selectedNodePaths, matchesReplies, variableList]);
  const chances = useMemo(
    () => (isRandom ? getPathChances(selectedNodePaths) : null),
    [isRandom, selectedNodePaths],
  );

  const clipboard = useInspectorClipboard();
  const [copiedIds, setCopiedIds] = useCopiedIds();
  const pastedIds = useStore(selectPastedIds);
  const { open: openMenu, element: menu } = useRowMenu();
  const canPaste = useStore(() => clipboard.canPastePaths(selectedNode));

  const copy = (paths: Path[]) => {
    clipboard.copyPaths(selectedNode, paths);
    setCopiedIds(paths.map((p) => p.id));
  };
  const paste = () => clipboard.pastePaths(selectedNode.id);

  const sectionMenu: ContextMenuAction[] = [
    ...(selectedNodePaths.length
      ? [{ label: t("inspector.paths.copyAllPaths"), action: () => copy(selectedNodePaths) }]
      : []),
    ...(canPaste ? [{ label: t("inspector.paths.pastePaths"), action: paste }] : []),
  ];

  return (
    <Box sx={{ flex: 1, display: "flex", flexDirection: "column" }}>
      {!isContentless(selectedNode.data) && <PathTypeField />}

      {matchesReplies && (
        <Section title={t("inspector.paths.replyMatching")} bodySx={{ gap: "10px" }}>
          <FieldRow label={t("inspector.paths.ignore")} labelId={ignoreId} labelWidth={REPLY_LABEL_WIDTH}>
            <Box
              role="group"
              aria-labelledby={ignoreId}
              sx={{ display: "flex", gap: "18px", "& .MuiFormControlLabel-label": { fontSize: "12px", whiteSpace: "nowrap" } }}
            >
              <Checkbox
                label={t("inspector.paths.capitalization")}
                checked={!!pathOptions?.ignoreCapitalisation}
                onChange={(checked) =>
                  setPathOptions(
                    (p) => ({ ...p, ignoreCapitalisation: checked }),
                    t("undo.updateNodePathOptions"),
                  )
                }
              />
              <Checkbox
                label={t("inspector.paths.punctuation")}
                checked={!!pathOptions?.ignorePunctuation}
                onChange={(checked) =>
                  setPathOptions(
                    (p) => ({ ...p, ignorePunctuation: checked }),
                    t("undo.updateNodePathOptions"),
                  )
                }
              />
            </Box>
          </FieldRow>
          <MeaningRows
            paths={selectedNodePaths}
            pathOptions={pathOptions}
            setPathOptions={setPathOptions}
            labelWidth={REPLY_LABEL_WIDTH}
          />
        </Section>
      )}

      {!!meaningTargets.length && (
        <Section title={t("inspector.paths.variableMatching")} bodySx={{ gap: "10px" }}>
          <VariableMeaningTests targets={meaningTargets} />
        </Section>
      )}

      {isForkNode && (
        <Section title={t("inspector.paths.forkOptions")}>
          <Box sx={{ "& .MuiFormControlLabel-label": { fontSize: "12px", whiteSpace: "nowrap" } }}>
            <Checkbox label={t("inspector.paths.randomPath")} checked={!!random} onChange={setRandom} />
          </Box>
        </Section>
      )}

      {pathType === PATH_TYPE.BUTTON && (
        <ChoicesEditor
          buttons={pathOptions?.buttons ?? []}
          outgoing={selectedNodePaths}
          setPathOptions={setPathOptions}
          pastedIds={pastedIds}
        />
      )}

      {(pathType === PATH_TYPE.TEXT || pathType === PATH_TYPE.BUTTON) && !isContentless(selectedNode.data) && (
        <LinksSection links={links} />
      )}

      <Section
        title={t("inspector.paths.paths")}
        count={selectedNodePaths.length}
        bodySx={{ gap: "8px" }}
        onMenu={sectionMenu.length ? (position) => openMenu(sectionMenu, position) : undefined}
        actions={
          <>
            {selectedNodePaths.length > 0 && (
              <Button variant="text" onClick={() => copy(selectedNodePaths)} sx={smallButtonSx}>
                {t("inspector.card.copyAll")}
              </Button>
            )}
            {canPaste && (
              <Button variant="text" onClick={paste} sx={smallButtonSx}>
                {t("inspector.card.paste")}
              </Button>
            )}
          </>
        }
      >
        <DragDropContext onDragEnd={onDragEnd}>
          <Droppable droppableId="paths">
            {(provided) => (
              <Box
                ref={provided.innerRef}
                {...provided.droppableProps}
                sx={{ display: "flex", flexDirection: "column" }}
              >
                {selectedNodePaths.map((path, index) => (
                  <Draggable key={path.id} draggableId={path.id} index={index}>
                    {(draggable, snapshot) => (
                      <Box
                        ref={draggable.innerRef}
                        {...draggable.draggableProps}
                        sx={{ paddingBottom: "8px" }}
                      >
                        <PathCard
                          path={path}
                          index={index}
                          variableList={variableList}
                          buttons={pathType === PATH_TYPE.TEXT ? undefined : choices}
                          links={pathType === PATH_TYPE.TEXT ? links : undefined}
                          chance={chances?.[index]}
                          dragHandleProps={draggable.dragHandleProps}
                          isDragging={snapshot.isDragging}
                          isPasted={pastedIds.includes(path.id)}
                          isCopied={copiedIds.includes(path.id)}
                          onCopy={() => copy([path])}
                          onDelete={() => deletePath(path.id)}
                          onMenu={(position) =>
                            openMenu(
                              [
                                { label: t("inspector.paths.copyPath"), action: () => copy([path]) },
                                ...sectionMenu,
                                {
                                  label: t("inspector.paths.deletePath"),
                                  action: () => deletePath(path.id),
                                  divider: true,
                                },
                              ],
                              position,
                            )
                          }
                          setConditions={setConditions}
                        />
                      </Box>
                    )}
                  </Draggable>
                ))}
                {provided.placeholder}
              </Box>
            )}
          </Droppable>
        </DragDropContext>
        {!selectedNodePaths.length && <Hint>{t("inspector.paths.noPaths")}</Hint>}
      </Section>
      {menu}
    </Box>
  );
};

export default PathsTab;

const PathTypeField: React.FC = () => {
  const { t } = useTranslation();
  const selectedNode = useStore(selectSelectedNode);
  const outgoing = useStore(selectSelectedNodePaths);
  const updateNode = useStore(doUpdateNode);
  const updatePath = useStore(doUpdatePath);
  const beginBatch = useStore(doBeginBatch);
  const commitBatch = useStore(doCommitBatch);
  const [dialog, setDialog] = useState<AlertDialogProps>();

  const { id, data } = selectedNode;

  const changePathType = useCallback(
    (pathType: PATH_TYPE) => {
      if (pathType === data.pathType) return;
      const label = PATH_TYPE_OPTIONS.find((o) => o.value === pathType)?.label;
      const warning = getPathTypeWarning(data, outgoing, pathType);
      const name = t("undo.updateNodePathType");
      const update = (patch: Partial<NodeData>) => {
        beginBatch(name);
        updateNode(id, { data: { ...data, pathType, ...patch } }, name);
        markLinkConditions(data, outgoing, pathType).forEach((p) => updatePath(p.id, { data: p.data }, name));
        commitBatch();
      };
      if (warning) {
        setDialog({
          title: t("inspector.paths.changeTypeTitle", { type: label }),
          content: warning,
          confirmLabel: t("inspector.paths.changeType"),
          onConfirm: () => update({ pathOptions: { ...data.pathOptions, buttons: [] } }),
        });
      } else {
        update({});
      }
    },
    [id, data, outgoing, updateNode, updatePath, beginBatch, commitBatch, t],
  );

  return (
    <Section title={t("inspector.paths.pathType")} titleId="node-path-type-label" bodySx={{ gap: "4px" }}>
      <Select
        labelId="node-path-type-label"
        aria-describedby="node-path-type-hint"
        size="small"
        value={data.pathType}
        onChange={(e) => changePathType(e.target.value as PATH_TYPE)}
        renderValue={(value) => {
          const option = PATH_TYPE_OPTIONS.find((o) => o.value === value);
          return option ? <PathTypeOption {...option} /> : null;
        }}
        sx={{
          height: "30px",
          fontSize: "12px",
          "& .MuiSelect-select": { display: "flex", alignItems: "center" },
        }}
      >
        {PATH_TYPE_OPTIONS.map((option) => (
          <MenuItem key={option.value} value={option.value}>
            <PathTypeOption {...option} />
          </MenuItem>
        ))}
      </Select>
      <Hint id="node-path-type-hint">{PATH_TYPE_OPTIONS.find((o) => o.value === data.pathType)?.hint}</Hint>
      <AlertDialog open={!!dialog} dialog={dialog} onClose={() => setDialog(undefined)} />
    </Section>
  );
};

const PathTypeOption: React.FC<(typeof PATH_TYPE_OPTIONS)[number]> = ({ label, Icon }) => (
  <Box component="span" sx={{ display: "flex", alignItems: "center", gap: "8px" }}>
    <Icon sx={{ fontSize: "12px", color: "secondary.main" }} />
    {label}
  </Box>
);

const PathCard: React.FC<{
  path: Path;
  index: number;
  variableList: Variable[];
  buttons?: NodeButton[];
  links?: NodeButton[];
  /** On a random fork: the path's percentage when every path matches; shows the Weight row. */
  chance?: number;
  dragHandleProps?: DraggableProvidedDragHandleProps | null;
  isDragging: boolean;
  isPasted: boolean;
  isCopied: boolean;
  onCopy: () => void;
  onDelete: () => void;
  onMenu: (position: ContextMenuPosition) => void;
  setConditions: (
    path: Path,
    modifier: (conditions: Condition[]) => Condition[],
    name: string,
  ) => void;
}> = ({
  path,
  index,
  variableList,
  buttons,
  links,
  chance,
  dragHandleProps,
  isDragging,
  isPasted,
  isCopied,
  onCopy,
  onDelete,
  onMenu,
  setConditions,
}) => {
  const { t } = useTranslation();
  const nodes = useStore(selectNodes);
  const portals = useStore(selectPortals);
  const variables = useStore(selectVariables);
  const selectedNode = useStore(selectSelectedNode);
  const updatePath = useStore(doUpdatePath);
  const theme = useTheme();
  const revealNode = useRevealNode();

  const conditions = path.data?.conditions ?? [];
  const target = nodes.find((n) => n.id === path.target);
  const targetLabel = target ? getNodeLabel(target, portals) : "";
  const kind = target ? getNodeKind(target) : null;

  const addCondition = useCallback(
    () =>
      setConditions(path, (cs) => [...cs, blankCondition()], t("undo.addCondition")),
    [path, setConditions, t],
  );

  const updateCondition = useCallback(
    (i: number, data: Partial<Condition>) =>
      setConditions(
        path,
        (cs) => cs.map((c, j) => (j === i ? { ...c, ...data } : c)),
        t("undo.updatePathConditions"),
      ),
    [path, setConditions, t],
  );

  const deleteCondition = useCallback(
    (i: number) =>
      setConditions(
        path,
        (cs) => cs.filter((_, j) => j !== i),
        t("undo.deleteCondition"),
      ),
    [path, setConditions, t],
  );

  const setWeight = useCallback(
    (text: string) => {
      const weight = Math.round(parseFloat(text));
      updatePath(
        path.id,
        { data: { ...path.data, weight: weight >= 1 ? weight : undefined } },
        t("undo.setPathWeight"),
      );
    },
    [path, updatePath, t],
  );

  const addConditionButton = (
    <Button variant="text" onClick={addCondition} sx={smallButtonSx}>
      {t("inspector.paths.addCondition")}
    </Button>
  );

  // Fallback labels read "<glyph> <word>"; the card shows the word alone.
  const fallback = getPathLabel(
    path,
    selectedNode.data,
    variables,
    index === 0,
  );
  const fallbackText = fallback.parts[0].text;

  return (
    <InspectorCard
      dragLabel={t("inspector.paths.reorderPath", { number: index + 1 })}
      dragHandleProps={dragHandleProps}
      isDragging={isDragging}
      isPasted={isPasted}
      onMenu={onMenu}
      header={
        <>
          <Typography
            component="span"
            sx={{ fontSize: "11px", color: "text.secondary" }}
          >
            {index + 1}
          </Typography>
          <Typography
            variant="subtitle1"
            component="span"
            sx={{ color: "text.primary" }}
          >
            {t("inspector.paths.goTo")}
          </Typography>
          {target && kind && (
            <ButtonBase
              aria-label={t("inspector.paths.goToNode", { node: targetLabel })}
              onClick={() => revealNode(target)}
              sx={{
                flex: 1,
                minWidth: 0,
                height: "22px",
                display: "flex",
                alignItems: "center",
                gap: "6px",
                padding: "0 4px 0 8px",
                boxSizing: "border-box",
                border: "1px solid",
                borderColor: "tokens.borderStrong",
                backgroundColor: "tokens.input",
                color: "text.primary",
                fontSize: "12px",
                fontWeight: 500,
                "& .path-target-label": {
                  minWidth: 0,
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                },
                "& .path-target-chevron": { color: "text.secondary" },
                "&:hover, &.Mui-focusVisible": {
                  borderColor: "tokens.accentText",
                  backgroundColor: "tokens.hover",
                  "& .path-target-label": { textDecoration: "underline" },
                  "& .path-target-chevron": { color: "tokens.accentText" },
                },
                "&:active": { backgroundColor: "tokens.raised" },
              }}
            >
              <NodeKindIcon
                glyph={kind.glyph}
                sx={{ color: theme.palette.tokens[kind.tone] }}
              />
              <Box component="span" className="path-target-label">
                {targetLabel}
              </Box>
              <Box component="span" sx={{ flex: 1 }} />
              <ChevronRightIcon
                className="path-target-chevron"
                sx={{ fontSize: "12px" }}
              />
            </ButtonBase>
          )}
          <CardButtons
            copyLabel={t("inspector.paths.copyPath")}
            isCopied={isCopied}
            onCopy={onCopy}
            deleteLabel={t("inspector.paths.deletePath")}
            onDelete={onDelete}
          />
        </>
      }
    >
      {conditions.length ? (
        <Box
          sx={{
            display: "flex",
            flexDirection: "column",
            gap: "6px",
            padding: "8px",
          }}
        >
          <ConditionList
            conditions={conditions}
            variableList={variableList}
            buttons={buttons}
            links={links}
            onUpdate={updateCondition}
            onDelete={deleteCondition}
          />
          <Box sx={{ alignSelf: "flex-start" }}>{addConditionButton}</Box>
        </Box>
      ) : (
        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            gap: "6px",
            padding: "6px 8px",
          }}
        >
          <CardLabel>
            {fallbackText.slice(fallbackText.indexOf(" ") + 1)}
          </CardLabel>
          <Box component="span" sx={ruleSx} />
          {addConditionButton}
        </Box>
      )}
      {chance !== undefined && (
        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            gap: "8px",
            padding: "6px 8px",
            borderTop: "1px solid",
            borderColor: "divider",
          }}
        >
          <CardLabel>
            <label htmlFor={`path-weight-${path.id}`}>{t("inspector.paths.weight")}</label>
          </CardLabel>
          <TextField
            id={`path-weight-${path.id}`}
            type="number"
            size="small"
            value={path.data?.weight ?? ""}
            placeholder="1"
            onChange={(e) => setWeight(e.target.value)}
            inputProps={{ min: 1, step: 1 }}
            sx={{
              width: "64px",
              "& .MuiInputBase-root": { height: "26px", fontSize: "12px" },
              "& .MuiInputBase-input": { padding: "0 8px" },
            }}
          />
          <Typography component="span" sx={{ fontSize: "12px", color: "text.secondary" }}>
            {chance}%
          </Typography>
        </Box>
      )}
    </InspectorCard>
  );
};

const ChoicesEditor: React.FC<{
  buttons: NodeButton[];
  outgoing: Path[];
  setPathOptions: (
    modifier: (pathOptions: PathOptions) => PathOptions,
    name: string,
  ) => void;
  pastedIds: string[];
}> = ({ buttons, outgoing, setPathOptions, pastedIds }) => {
  const { t } = useTranslation();
  const [addedId, setAddedId] = useState<string>();
  const [dialog, setDialog] = useState<AlertDialogProps | null>(null);

  const addButton = useCallback(() => {
    const id = crypto.randomUUID();
    setAddedId(id);
    setPathOptions(
      (p) => ({
        ...p,
        buttons: [
          ...(p.buttons ?? []),
          { id, label: t("inspector.paths.newChoice", { number: buttons.length + 1 }) },
        ],
      }),
      t("undo.addChoice"),
    );
  }, [buttons.length, setPathOptions, t]);

  const renameButton = useCallback(
    (id: string, label: string) =>
      setPathOptions(
        (p) => ({
          ...p,
          buttons: p.buttons?.map((b) => (b.id === id ? { ...b, label } : b)),
        }),
        t("undo.renameChoice"),
      ),
    [setPathOptions, t],
  );

  const deleteButton = useCallback(
    (id: string) => {
      const remove = () =>
        setPathOptions(
          (p) => ({ ...p, buttons: p.buttons?.filter((b) => b.id !== id) }),
          t("undo.deleteChoice"),
        );
      const warning = getChoiceDeletionWarning(id, outgoing);
      if (!warning) {
        remove();
        return;
      }
      setDialog({
        title: t("inspector.paths.deleteChoiceTitle", { label: buttons.find((b) => b.id === id)?.label }),
        content: warning,
        confirmLabel: t("inspector.paths.deleteChoice"),
        onConfirm: remove,
      });
    },
    [buttons, outgoing, setPathOptions, t],
  );

  const onDragEnd = useCallback(
    ({ source, destination }: DropResult) => {
      if (!destination || source.index === destination.index) return;
      setPathOptions(
        (p) => ({
          ...p,
          buttons: moveItem(p.buttons ?? [], source.index, destination.index),
        }),
        t("undo.reorderChoices"),
      );
    },
    [setPathOptions, t],
  );

  return (
    <Section
      title={t("inspector.paths.choices")}
      count={buttons.length}
      bodySx={{ gap: 0 }}
      actions={
        <Button variant="text" onClick={addButton} sx={smallButtonSx}>
          {t("inspector.paths.addChoice")}
        </Button>
      }
    >
      <DragDropContext onDragEnd={onDragEnd}>
        <Droppable droppableId="choices">
          {(provided) => (
            <Box
              ref={provided.innerRef}
              {...provided.droppableProps}
              sx={{ display: "flex", flexDirection: "column" }}
            >
              {buttons.map((button, index) => (
                <Draggable
                  key={button.id}
                  draggableId={button.id}
                  index={index}
                >
                  {(draggable) => (
                    <Box
                      ref={draggable.innerRef}
                      {...draggable.draggableProps}
                      sx={{ paddingBottom: "6px" }}
                    >
                      <ChoiceRow
                        button={button}
                        index={index}
                        autoFocus={button.id === addedId}
                        isPasted={pastedIds.includes(button.id)}
                        dragHandleProps={draggable.dragHandleProps}
                        onRename={renameButton}
                        onDelete={deleteButton}
                      />
                    </Box>
                  )}
                </Draggable>
              ))}
              {provided.placeholder}
            </Box>
          )}
        </Droppable>
      </DragDropContext>
      {!buttons.length && <Hint>{t("inspector.paths.noChoices")}</Hint>}
      <AlertDialog open={!!dialog} dialog={dialog} onClose={() => setDialog(null)} />
    </Section>
  );
};

const LinksSection: React.FC<{ links: NodeButton[] }> = ({ links }) => (
  <Section title={translate("inspector.paths.links")} count={links.length}>
    {links.length ? (
      <Box sx={{ display: "flex", flexDirection: "column", gap: "6px" }}>
        {links.map((link) => (
          <Box
            key={link.id}
            sx={{
              height: "30px",
              display: "flex",
              alignItems: "center",
              padding: "0 10px",
              boxSizing: "border-box",
              border: 1,
              borderColor: "divider",
              fontSize: "12px",
              overflow: "hidden",
              whiteSpace: "nowrap",
              textOverflow: "ellipsis",
            }}
          >
            <span className="sq-link">{link.label}</span>
          </Box>
        ))}
      </Box>
    ) : (
      <Hint>{translate("inspector.paths.noLinks")}</Hint>
    )}
  </Section>
);

const ChoiceRow: React.FC<{
  button: NodeButton;
  index: number;
  autoFocus: boolean;
  isPasted: boolean;
  dragHandleProps?: DraggableProvidedDragHandleProps | null;
  onRename: (id: string, label: string) => void;
  onDelete: (id: string) => void;
}> = ({ button, index, autoFocus, isPasted, dragHandleProps, onRename, onDelete }) => (
  <Box
    sx={{
      display: "flex",
      alignItems: "center",
      gap: "4px",
      backgroundColor: "background.paper",
    }}
  >
    <Box
      {...dragHandleProps}
      aria-label={translate("inspector.paths.reorderChoice", { number: index + 1 })}
      sx={{ display: "flex", color: "text.secondary", cursor: "grab" }}
    >
      <DragIndicatorIcon sx={{ fontSize: "12px" }} />
    </Box>
    <TextField
      // Remounts on an external change (undo) so the uncontrolled draft resets.
      key={button.label}
      size="small"
      fullWidth
      defaultValue={button.label}
      autoFocus={autoFocus}
      inputProps={{
        "aria-label": translate("inspector.paths.choiceLabel"),
        onFocus: autoFocus ? (e) => e.currentTarget.select() : undefined,
      }}
      onBlur={(e) => {
        const label = e.target.value.trim();
        if (!label) e.target.value = button.label;
        else if (label !== button.label) onRename(button.id, label);
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter") (e.target as HTMLInputElement).blur();
      }}
      sx={{
        "& .MuiInputBase-root": { height: "30px", fontSize: "12px", ...(isPasted && pastedSx) },
        "& .MuiInputBase-input": { padding: "0 10px" },
      }}
    />
    <IconButton
      aria-label={translate("inspector.paths.deleteChoice")}
      onClick={() => onDelete(button.id)}
      sx={{ ...iconButtonSx, height: "30px" }}
    >
      <TrashIcon sx={{ fontSize: "12px" }} />
    </IconButton>
  </Box>
);
