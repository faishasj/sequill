import { useTranslation } from "react-i18next";
import React, { useCallback, useEffect, useMemo, useRef } from "react";
import { Box, Button, IconButton, Typography } from "@mui/material";
import {
  DragDropContext,
  Draggable,
  DraggableProvidedDragHandleProps,
  Droppable,
  DropResult,
} from "@hello-pangea/dnd";
import {
  selectPastedIds,
  selectScriptFunctionNames,
  selectSelectedNode,
  selectSounds,
  selectVariables,
  doAddSound,
  doBeginBatch,
  doCommitBatch,
  doUpdateNode,
} from "@features/story-editor/store";
import { useStore } from "@store";
import {
  ACTION,
  Action,
  ActionGroup,
  Condition,
  isSoundAction,
  newSoundAction,
  NodeButton,
  PATH_TYPE,
  Variable,
  VARIABLE_TYPE,
} from "@models";
import {
  ActionSelect,
  ContextMenuAction,
  ContextMenuPosition,
  FunctionSelect,
  Hint,
  Section,
  SoundSelect,
  TrashIcon,
  useRowMenu,
  ValueSelect,
  VariableSelect,
} from "@ui";
import {
  ActionContext,
  getActionRightHandType,
  getActionVariables,
  getContentLinks,
  getMeaningTargets,
  getNewSoundName,
  getNodeChoices,
  isPathless,
  isSameVariableType,
} from "@utils";
import { useCopiedIds, useInspectorClipboard } from "../../../hooks/use-inspector-clipboard";
import { ConditionMeaningTests } from "../meaning-test/meaning-test.component";
import { useSoundPicker } from "../../../hooks/use-sound-picker";
import {
  CardButtons,
  ConditionList,
  Field,
  InspectorCard,
  KeyField,
  keyFor,
  withoutSelfReference,
  blankCondition,
  fieldRowSx,
  iconButtonSx,
  smallButtonSx,
} from "../inspector-card/inspector-card.component";

type SetGroups = (modifier: (groups: ActionGroup[]) => ActionGroup[], name: string) => void;

const getGroupId = (group: ActionGroup, index: number) => group.id ?? String(index);

const blankAction = (): Action => ({ variable: "", action: "" as ACTION, value: "" });

export const ActionsTab = () => {
  const { t } = useTranslation();
  const selectedNode = useStore(selectSelectedNode);
  const variables = useStore(selectVariables);
  const updateNode = useStore(doUpdateNode);

  const setGroups = useCallback(
    (context: ActionContext, modifier: (groups: ActionGroup[]) => ActionGroup[], name: string) =>
      updateNode(
        selectedNode.id,
        {
          data: { ...selectedNode.data, [context]: modifier(selectedNode.data[context] || []) },
        },
        name,
      ),
    [selectedNode, updateNode],
  );

  const onDragEnd = useCallback(
    ({ source, destination }: DropResult) => {
      if (!destination || source.index === destination.index) return;
      setGroups(
        source.droppableId as ActionContext,
        (groups) => {
          const reordered = [...groups];
          const [moved] = reordered.splice(source.index, 1);
          reordered.splice(destination.index, 0, moved);
          return reordered;
        },
        t("undo.reorderActions"),
      );
    },
    [setGroups, t],
  );

  const exitVariables = useMemo(
    () => getActionVariables("exit", selectedNode.data.pathType, variables),
    [selectedNode.data.pathType, variables],
  );

  const enterVariables = useMemo(
    () => getActionVariables("enter", selectedNode.data.pathType, variables),
    [selectedNode.data.pathType, variables],
  );

  return (
    <DragDropContext onDragEnd={onDragEnd}>
      <Box sx={{ flex: 1, display: "flex", flexDirection: "column" }}>
        <ActionSection
          context="onEnter"
          label={t("inspector.actions.onEnter")}
          hint={t("inspector.actions.onEnterHint")}
          groups={selectedNode.data.onEnter ?? []}
          variableList={enterVariables}
          setGroups={(modifier, name) => setGroups("onEnter", modifier, name)}
        />
        {!isPathless(selectedNode.data) && (
        <ActionSection
          context="onExit"
          label={t("inspector.actions.onExit")}
          hint={t("inspector.actions.onExitHint")}
          groups={selectedNode.data.onExit ?? []}
          variableList={exitVariables}
          buttons={getNodeChoices(selectedNode.data)}
          links={
            selectedNode.data.pathType === PATH_TYPE.TEXT ? getContentLinks(selectedNode.data.content) : undefined
          }
          setGroups={(modifier, name) => setGroups("onExit", modifier, name)}
        />
        )}
      </Box>
    </DragDropContext>
  );
};

export default ActionsTab;

const ActionSection: React.FC<{
  context: ActionContext;
  label: string;
  hint: string;
  groups: ActionGroup[];
  variableList: Variable[];
  buttons?: NodeButton[];
  /** A Text node's links, for the link row of On exit conditions. */
  links?: NodeButton[];
  setGroups: SetGroups;
}> = ({ context, label, hint, groups, variableList, buttons, links, setGroups }) => {
  const { t } = useTranslation();
  const selectedNode = useStore(selectSelectedNode);
  const pastedIds = useStore(selectPastedIds);
  const clipboard = useInspectorClipboard();
  const canPaste = useStore(() => clipboard.canPasteActions(selectedNode, context));
  const [copiedIds, setCopiedIds] = useCopiedIds();
  const { open: openMenu, element: menu } = useRowMenu();

  const copy = (copied: ActionGroup[]) => {
    clipboard.copyActions(selectedNode, context, copied);
    setCopiedIds(copied.map((group) => getGroupId(group, groups.indexOf(group))));
  };
  const paste = () => clipboard.pasteActions(selectedNode.id, context);
  const deleteGroup = (index: number) =>
    setGroups((gs) => gs.filter((_, i) => i !== index), t("undo.deleteAction"));

  const sectionMenu: ContextMenuAction[] = [
    ...(groups.length
      ? [
          {
            label: context === "onEnter" ? t("inspector.actions.copyOnEnter") : t("inspector.actions.copyOnExit"),
            action: () => copy(groups),
          },
        ]
      : []),
    ...(canPaste ? [{ label: t("inspector.actions.pasteActions"), action: paste }] : []),
  ];

  return (
    <Section
      title={label}
      bodySx={{ gap: "8px" }}
      onMenu={sectionMenu.length ? (position) => openMenu(sectionMenu, position) : undefined}
      actions={
        <>
          {groups.length > 0 && (
            <Button variant="text" onClick={() => copy(groups)} sx={smallButtonSx}>
              {t("inspector.card.copyAll")}
            </Button>
          )}
          {canPaste && (
            <Button variant="text" onClick={paste} sx={smallButtonSx}>
              {t("inspector.card.paste")}
            </Button>
          )}
          <Button
            variant="text"
            onClick={() =>
              setGroups((gs) => [...gs, { id: crypto.randomUUID(), actions: [blankAction()] }], t("undo.addAction"))
            }
            sx={smallButtonSx}
          >
            {t("inspector.actions.addAction")}
          </Button>
        </>
      }
    >
      {!groups.length && <Hint>{hint}</Hint>}
      {/* A distinct type per section keeps a card from being dropped into the other. */}
      <Droppable droppableId={context} type={context}>
        {(provided) => (
          <Box
            ref={provided.innerRef}
            {...provided.droppableProps}
            sx={{ display: "flex", flexDirection: "column" }}
          >
            {groups.map((group, index) => (
              <Draggable
                key={getGroupId(group, index)}
                draggableId={`${context}-${getGroupId(group, index)}`}
                index={index}
              >
                {(draggable, snapshot) => (
                  <Box
                    ref={draggable.innerRef}
                    {...draggable.draggableProps}
                    sx={{ paddingBottom: "8px" }}
                  >
                    <ActionCard
                      group={group}
                      index={index}
                      variableList={variableList}
                      buttons={buttons}
                      links={links}
                      dragHandleProps={draggable.dragHandleProps}
                      isDragging={snapshot.isDragging}
                      setGroup={(modifier, name) =>
                        setGroups(
                          (gs) => gs.map((g, i) => (i === index ? modifier(g) : g)),
                          name,
                        )
                      }
                      isPasted={pastedIds.includes(group.id)}
                      isCopied={copiedIds.includes(getGroupId(group, index))}
                      onCopy={() => copy([group])}
                      onDelete={() => deleteGroup(index)}
                      onMenu={(position) =>
                        openMenu(
                          [
                            { label: t("inspector.actions.copyAction"), action: () => copy([group]) },
                            ...sectionMenu,
                            {
                              label: t("inspector.actions.deleteAction"),
                              action: () => deleteGroup(index),
                              divider: true,
                            },
                          ],
                          position,
                        )
                      }
                    />
                  </Box>
                )}
              </Draggable>
            ))}
            {provided.placeholder}
          </Box>
        )}
      </Droppable>
      {menu}
    </Section>
  );
};

const ActionCard: React.FC<{
  group: ActionGroup;
  index: number;
  variableList: Variable[];
  buttons?: NodeButton[];
  links?: NodeButton[];
  dragHandleProps?: DraggableProvidedDragHandleProps | null;
  isDragging: boolean;
  setGroup: (modifier: (group: ActionGroup) => ActionGroup, name: string) => void;
  isPasted: boolean;
  isCopied: boolean;
  onCopy: () => void;
  onDelete: () => void;
  onMenu: (position: ContextMenuPosition) => void;
}> = ({
  group,
  index,
  variableList,
  buttons,
  links,
  dragHandleProps,
  isDragging,
  setGroup,
  isPasted,
  isCopied,
  onCopy,
  onDelete,
  onMenu,
}) => {
  const { t } = useTranslation();
  const variables = useStore(selectVariables);
  const functions = useStore(selectScriptFunctionNames);
  const sounds = useStore(selectSounds);
  const addSound = useStore(doAddSound);
  const beginBatch = useStore(doBeginBatch);
  const commitBatch = useStore(doCommitBatch);
  const { pick: pickSound, reading } = useSoundPicker<Action>();
  const conditions = group.conditions ?? [];
  const meaningTargets = useMemo(
    () => getMeaningTargets(group.conditions ?? [], variableList),
    [group.conditions, variableList],
  );

  const updateAction = useCallback(
    (i: number, data: Partial<Action>) =>
      setGroup(
        (g) => ({ ...g, actions: g.actions.map((a, j) => (j === i ? { ...a, ...data } : a)) }),
        t("undo.updateAction"),
      ),
    [setGroup, t],
  );

  const latest = useRef({ group, updateAction });
  latest.current = { group, updateAction };
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const addSoundTo = useCallback(
    async (i: number, action: Action) => {
      const picked = await pickSound(action);
      if (!picked) return;
      const id = crypto.randomUUID();
      beginBatch(t("undo.addSound"));
      addSound({ id, name: getNewSoundName(picked.file, useStore.getState().story.sounds ?? []), ...picked });
      if (mounted.current && latest.current.group.actions[i] === action) latest.current.updateAction(i, { sound: id });
      commitBatch();
    },
    [pickSound, beginBatch, commitBatch, addSound, t],
  );

  const deleteAction = useCallback(
    (i: number) =>
      setGroup((g) => ({ ...g, actions: g.actions.filter((_, j) => j !== i) }), t("undo.updateAction")),
    [setGroup, t],
  );

  const setConditions = useCallback(
    (modifier: (conditions: Condition[]) => Condition[], name: string) =>
      setGroup((g) => ({ ...g, conditions: modifier(g.conditions ?? []) }), name),
    [setGroup],
  );

  return (
    <InspectorCard
      dragLabel={t("inspector.actions.reorderAction", { number: index + 1 })}
      dragHandleProps={dragHandleProps}
      isDragging={isDragging}
      isPasted={isPasted}
      onMenu={onMenu}
      header={
        <>
          <Typography variant="subtitle1" component="span" sx={{ color: "text.primary" }}>
            {index === 0 ? t("inspector.actions.do") : t("inspector.actions.then")}
          </Typography>
          <CardButtons
            copyLabel={t("inspector.actions.copyAction")}
            isCopied={isCopied}
            onCopy={onCopy}
            deleteLabel={t("inspector.actions.deleteAction")}
            onDelete={onDelete}
          />
        </>
      }
    >
      <Box sx={{ display: "flex", flexDirection: "column", gap: "6px", padding: "8px" }}>
        {group.actions.map((a, i) => {
          const variable = variables.find((v) => v.id === a.variable);
          const rightHandType = getActionRightHandType(variable?.type, a.action, variable?.valueType);
          const valueVariables = variableList.filter(
            (v) => v.id !== a.variable && (v.isMagic || v.type === rightHandType),
          );
          const isBlank = !a.variable && !a.action;
          const hasUpperEnd = a.action === ACTION.RANDOM && rightHandType === VARIABLE_TYPE.NUMBER;
          return (
            <Box key={i} sx={fieldRowSx}>
              <Field grow={1.3}>
                <VariableSelect
                  variables={variables}
                  value={a.variable}
                  onChange={(id) => {
                    const isSameType = isSameVariableType(variable, variables.find((v) => v.id === id));
                    updateAction(i, {
                      variable: id,
                      key: keyFor(id, variables),
                      action: isSameType ? a.action : ("" as ACTION),
                      value: isSameType ? withoutSelfReference(id, a.value) : "",
                      to: isSameType ? withoutSelfReference(id, a.to) : undefined,
                      sound: undefined,
                    });
                  }}
                  onPickSoundAction={(action) =>
                    updateAction(i, { key: undefined, to: undefined, sound: undefined, ...newSoundAction(action, a.sound) })
                  }
                  soundAction={isSoundAction(a) ? a.action : undefined}
                />
              </Field>
              {variable?.type === VARIABLE_TYPE.MAP && (
                <KeyField
                  value={a.key}
                  variables={variableList.filter((v) => v.id !== a.variable)}
                  onChange={(key) => updateAction(i, { key })}
                />
              )}
              {isSoundAction(a) && (
                <Field grow={1.3}>
                  <SoundSelect
                    sounds={sounds}
                    value={a.sound ?? ""}
                    onChange={(sound) => updateAction(i, { sound })}
                    onAdd={
                      a.action === ACTION.PLAY_MUSIC || a.action === ACTION.PLAY_SOUND ? () => addSoundTo(i, a) : undefined
                    }
                    adding={reading?.target === a ? reading.file : undefined}
                    onPickAll={
                      a.action === ACTION.STOP_MUSIC ? () => updateAction(i, { sound: undefined }) : undefined
                    }
                    isAll={a.action === ACTION.STOP_MUSIC && a.sound === undefined}
                  />
                </Field>
              )}
              {!isSoundAction(a) && !isBlank && (
                <Field>
                  <ActionSelect
                    value={a.action}
                    onChange={(action) =>
                      updateAction(i, {
                        action,
                        to: undefined,
                        // A function name and a value don't carry over into each other.
                        ...((action === ACTION.CALL) !== (a.action === ACTION.CALL) && { value: "" }),
                      })
                    }
                    leftHandType={variable?.type}
                    valueType={variable?.valueType}
                  />
                </Field>
              )}
              {rightHandType === "FUNCTION" ? (
                <Field>
                  <FunctionSelect
                    functions={functions}
                    value={String(a.value ?? "")}
                    onChange={(value) => updateAction(i, { value })}
                  />
                </Field>
              ) : (rightHandType || !a.action) && !isBlank && (
                <Field>
                  <ValueSelect
                    value={a.value}
                    disabled={!a.action}
                    variables={valueVariables}
                    type={rightHandType}
                    placeholder={
                      hasUpperEnd
                        ? t("inspector.actions.from")
                        : a.action === ACTION.SET_MUSIC_VOLUME
                          ? "0–200"
                          : undefined
                    }
                    multiline
                    functions={functions}
                    onChange={(value) => updateAction(i, { value })}
                  />
                </Field>
              )}
              {hasUpperEnd && (
                <>
                  <Typography variant="body2" sx={{ fontSize: "12px", flexShrink: 0 }}>
                    {t("inspector.actions.to")}
                  </Typography>
                  <Field>
                    <ValueSelect
                      value={a.to ?? ""}
                      variables={valueVariables}
                      type={VARIABLE_TYPE.NUMBER}
                      placeholder={t("inspector.actions.toPlaceholder")}
                      functions={functions}
                      onChange={(to) => updateAction(i, { to })}
                    />
                  </Field>
                </>
              )}
              {group.actions.length > 1 && (
                <IconButton
                  aria-label={t("inspector.actions.deleteRow")}
                  onClick={() => deleteAction(i)}
                  sx={iconButtonSx}
                >
                  <TrashIcon sx={{ fontSize: "12px" }} />
                </IconButton>
              )}
            </Box>
          );
        })}
        <ConditionList
          conditions={conditions}
          variableList={variableList}
          buttons={buttons}
          links={links}
          onUpdate={(i, data) =>
            setConditions(
              (cs) => cs.map((c, j) => (j === i ? { ...c, ...data } : c)),
              t("undo.updateActionConditions"),
            )
          }
          onDelete={(i) =>
            setConditions((cs) => cs.filter((_, j) => j !== i), t("undo.deleteCondition"))
          }
        />
        <Button
          variant="text"
          onClick={() => setConditions((cs) => [...cs, blankCondition()], t("undo.addCondition"))}
          sx={{ ...smallButtonSx, alignSelf: "flex-start" }}
        >
          {t("inspector.actions.addCondition")}
        </Button>
        <ConditionMeaningTests targets={meaningTargets} />
      </Box>
    </InspectorCard>
  );
};
