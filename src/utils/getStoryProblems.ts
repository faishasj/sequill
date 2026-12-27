import {
  Action,
  ActionGroup,
  COMPARATOR,
  ACTION,
  Condition,
  CONNECTIVE,
  COUNTER_MAGIC_VARIABLES,
  CustomElement,
  CustomText,
  LastNodeVariable,
  NextNodeVariable,
  Node,
  Path,
  PATH_TYPE,
  ResponseVariable,
  Story,
  VARIABLE_TYPE,
  VisitsVariable,
  isFunctionCondition,
  isSoundAction,
  LARGE_SOUND_BYTES,
  LARGE_SOUNDS_BYTES,
} from "@models";
import { getSoundBytes } from "../sound-files";
import { getExpressionError } from "../lib/runtime";
import { getPathLabel, getTargetType, isRandomFork } from "./getPathLabel";
import { getContentLinks } from "./getNodeChoices";
import { getConditionals, getTextBlocks, isBranch } from "./withConditionals";
import { getProseResolver } from "./highlightVariables";
import { isContentless, isPathless } from "./nodeRoles";
import { t } from "@i18n";
import { getCssHookProblems } from "./getCssHooks";
import { getScriptFunctions } from "./getScriptFunctions";
import { getScriptProblems } from "./getScriptProblems";
import { getScriptStrings } from "./getScriptStrings";
import { formatFileSize } from "./sounds";
import { groupPathsBySource } from "./routePath";

export type ProblemSeverity = "error" | "warning";

export type ProblemSubject =
  | { kind: "story" }
  | { kind: "css" }
  | { kind: "script" }
  | { kind: "node"; nodeId: string }
  | { kind: "portal"; portalId: string }
  | { kind: "variable"; variableId: string }
  | { kind: "sound"; soundId: string };

export interface Problem {
  severity: ProblemSeverity;
  message: string;
  tab?: "content" | "paths" | "actions";
}

export interface ProblemGroup {
  /** Unique across groups. */
  key: string;
  subject: ProblemSubject;
  /** Errors first. */
  problems: Problem[];
}

export interface ProblemCounts {
  errors: number;
  warnings: number;
}

type CheckedStory = Pick<Story, "nodes" | "paths" | "variables" | "startNodeId" | "portals" | "customCss" | "script" | "sounds">;

const MAGIC_IDS = new Set([
  ResponseVariable.id,
  LastNodeVariable.id,
  NextNodeVariable.id,
  ...COUNTER_MAGIC_VARIABLES.map((v) => v.id),
]);
const NODE_VARIABLE_IDS = new Set<string | undefined>([LastNodeVariable.id, NextNodeVariable.id]);
const PLACEHOLDER = /\{\{(.*?)\}\}/g;

const plainText = (node: CustomElement | CustomText): string =>
  "text" in node ? node.text : node.children.map(plainText).join("");

/** `{{…}}` names in prose; a placeholder never spans blocks. */
const proseNames = (content?: CustomElement): string[] =>
  getTextBlocks(content?.children ?? []).flatMap((block) =>
    Array.from(plainText(block).matchAll(PLACEHOLDER), (m) => m[1]),
  );

/** An action's Number operands: its value, and the upper end of `set to random`. */
/** An action's Number expressions; set by function holds a function name instead. */
const actionValues = (a: Action): unknown[] =>
  a.action === ACTION.CALL ? [] : a.to === undefined ? [a.value] : [a.value, a.to];

const placeholders = (value: unknown): string[] =>
  typeof value === "string" ? Array.from(value.matchAll(PLACEHOLDER), (m) => m[1]) : [];

/** `and` binds tighter than `or`, as in the runtime's `meets`. */
const orGroups = (conditions: Condition[]): Condition[][] =>
  conditions.reduce<Condition[][]>((groups, c, i) => {
    if (i === 0 || c.connective === CONNECTIVE.OR) groups.push([c]);
    else groups[groups.length - 1].push(c);
    return groups;
  }, []);

/** False only when every way the path can match requires a different button. */
const couldSelectButton = (path: Path, buttonId: string): boolean => {
  const conditions = path.data?.conditions ?? [];
  if (conditions.length === 0) return true;
  return orGroups(conditions).some(
    (group) =>
      !group.some(
        (c) =>
          c.variable === ResponseVariable.id &&
          c.comparator === COMPARATOR.EQUAL_TO &&
          c.value !== buttonId,
      ),
  );
};

/** A Text node link can match only `choice` conditions on response. */
const couldSelectLink = (path: Path, linkId: string): boolean => {
  const conditions = path.data?.conditions ?? [];
  if (conditions.length === 0) return true;
  return orGroups(conditions).some(
    (group) =>
      !group.some(
        (c) =>
          c.variable === ResponseVariable.id &&
          (!c.choice || (c.comparator === COMPARATOR.EQUAL_TO && c.value !== linkId)),
      ),
  );
};

const NEGATION: Partial<Record<COMPARATOR, COMPARATOR>> = {
  [COMPARATOR.EQUAL_TO]: COMPARATOR.NOT_EQUAL_TO,
  [COMPARATOR.NOT_EQUAL_TO]: COMPARATOR.EQUAL_TO,
  [COMPARATOR.CONTAINS]: COMPARATOR.NOT_CONTAINS,
  [COMPARATOR.NOT_CONTAINS]: COMPARATOR.CONTAINS,
  [COMPARATOR.CONTAINS_WORD]: COMPARATOR.NOT_CONTAINS_WORD,
  [COMPARATOR.NOT_CONTAINS_WORD]: COMPARATOR.CONTAINS_WORD,
  [COMPARATOR.LESS_THAN]: COMPARATOR.GEQ_TO,
  [COMPARATOR.GEQ_TO]: COMPARATOR.LESS_THAN,
  [COMPARATOR.GREATER_THAN]: COMPARATOR.LEQ_TO,
  [COMPARATOR.LEQ_TO]: COMPARATOR.GREATER_THAN,
};

const isComplement = (a: Condition, b: Condition): boolean =>
  a.variable === b.variable &&
  ((NEGATION[a.comparator] === b.comparator && JSON.stringify(a.value) === JSON.stringify(b.value)) ||
    (a.comparator === COMPARATOR.EQUAL_TO &&
      b.comparator === COMPARATOR.EQUAL_TO &&
      typeof a.value === "boolean" &&
      typeof b.value === "boolean" &&
      a.value !== b.value));

/** Some path always matches: an unconditional one, or two single-condition paths that negate each other. */
const coversEveryCase = (paths: Path[]): boolean => {
  const conditions = paths.map((p) => p.data?.conditions ?? []);
  if (conditions.some((c) => c.length === 0)) return true;
  const single = conditions.filter((c) => c.length === 1).map(([c]) => c);
  return single.some((a, i) => single.slice(i + 1).some((b) => isComplement(a, b)));
};

/** Whether a reader is sure to see a link: one outside conditionals, or in every branch a conditional can show. */
const alwaysShowsLink = (nodes: (CustomElement | CustomText)[]): boolean =>
  nodes.some((n) => {
    if ("text" in n) return false;
    if (n.type === "link") return getContentLinks({ children: [n] }).length > 0;
    if (n.type !== "conditional") return alwaysShowsLink(n.children);
    const branches = n.children.filter(isBranch);
    const fallback = branches.findIndex((b) => !b.conditions?.length);
    return fallback >= 0 && branches.slice(0, fallback + 1).every((b) => alwaysShowsLink(b.children));
  });

const reachableFrom =(rootId: string, successors: Map<string, string[]>): Set<string> => {
  const seen = new Set([rootId]);
  const queue = [rootId];
  while (queue.length > 0) {
    for (const next of successors.get(queue.shift()) ?? []) {
      if (!seen.has(next)) {
        seen.add(next);
        queue.push(next);
      }
    }
  }
  return seen;
};

type Where = "path" | "content" | "onEnter" | "onExit";

const severityOrder = (p: Problem) => (p.severity === "error" ? 0 : 1);

/** Ids of the nodes using each variable or sound, by its id. */
export type NodeUses = Map<string, Set<string>>;

/** Whether the script writes a sound's name as a string, as `sequill.play` takes it. */
export const getSoundNameCheck = (script: string | undefined): ((name: string) => boolean) => {
  const strings = getScriptStrings(script);
  if (strings) return (name) => strings.some((s) => s.value === name);
  return (name) => ['"', "'", "`"].some((quote) => script?.includes(quote + name + quote));
};

const analyseStory = ({
  nodes,
  paths,
  variables,
  startNodeId,
  portals = [],
  customCss,
  script,
  sounds = [],
}: CheckedStory): { groups: ProblemGroup[]; uses: NodeUses; soundUses: NodeUses } => {
  const functionNames = Array.from(new Set(getScriptFunctions(script).map((f) => f.name)));
  const nodeById = new Map(nodes.map((n) => [n.id, n]));
  const outgoing = groupPathsBySource(paths);
  const outgoingOf = (id: string) => outgoing.get(id) ?? [];

  const successors = new Map(
    nodes.map((n) => [
      n.id,
      isPathless(n.data) ? [] : outgoingOf(n.id).map((p) => p.target),
    ]),
  );
  const variableIds = new Set(variables.map((v) => v.id));
  const resolve = getProseResolver(variables);
  const uses: NodeUses = new Map();
  const soundIds = new Set(sounds.map((s) => s.id));
  const soundUses: NodeUses = new Map();
  const playedSounds = new Set<string>();
  let checking: string;
  const addUse = (to: NodeUses, id: string) => to.set(id, (to.get(id) ?? new Set()).add(checking));
  const use = (id: string) => addUse(uses, id);
  /** Marks what a `{{…}}` names as used: an id (as the inspector stores it) or a prose reference. */
  const useReference = (ref: string): boolean => {
    if (variableIds.has(ref)) {
      use(ref);
      return true;
    }
    const resolved = resolve(ref);
    if (!resolved) return false;
    use(resolved.variable.id);
    if (resolved.keyVariable) use(resolved.keyVariable.id);
    return true;
  };
  const readable = new Map([...variables, ...COUNTER_MAGIC_VARIABLES].map((v) => [v.id, v]));
  const isMap = (id: string) => readable.get(id)?.type === VARIABLE_TYPE.MAP;
  const isNumberTarget = (id: string) => getTargetType(readable.get(id)) === VARIABLE_TYPE.NUMBER;
  const invalidExpression = (id: string, values: unknown[]): string | undefined => {
    if (!isNumberTarget(id)) return undefined;
    const bad = values.find((v) => typeof v === "string" && getExpressionError(v, functionNames) !== null);
    return bad === undefined ? undefined : String(bad);
  };
  /** A `visits` key that is a literal id naming no node. */
  const countsDeletedNode = (item: { variable?: string; key?: string }) =>
    item.variable === VisitsVariable.id && !!item.key && !item.key.includes("{{") && !nodeById.has(item.key);
  /** A condition on `last node` / `next node` whose value is a literal id naming no node. */
  const namesDeletedNode = (c: Condition) =>
    NODE_VARIABLE_IDS.has(c.variable) &&
    typeof c.value === "string" &&
    !!c.value &&
    !c.value.includes("{{") &&
    !nodeById.has(c.value);

  const portalIds = new Set(portals.map((p) => p.id));
  const membersOf = (portalId: string | null) =>
    nodes.filter((n) => (n.data.portalMembership ?? null) === portalId);
  const refsTo = (portalId: string) =>
    nodes.filter((n) => n.data.isPortalRef && n.data.portalId === portalId);
  const hasExit = (portalId: string) =>
    membersOf(portalId).some((n) => n.data.isPortalExit);

  const unreachable = new Set<string>();
  const markUnreachable = (members: Node[], rootId: string) => {
    const reached = reachableFrom(rootId, successors);
    members.forEach((n) => !reached.has(n.id) && unreachable.add(n.id));
  };
  const startNode = nodeById.get(startNodeId);
  if (startNode && !startNode.data.portalMembership) markUnreachable(membersOf(null), startNodeId);
  portals.forEach((portal) => {
    const members = membersOf(portal.id);
    const entry = members.find((n) => n.data.isPortalEntry);
    if (entry) markUnreachable(members, entry.id);
  });

  const locations: Record<Where, { where: string }> = {
    path: { where: t("problems.where.path") },
    content: { where: t("problems.where.content") },
    onEnter: { where: t("problems.where.onEnter") },
    onExit: { where: t("problems.where.onExit") },
  };
  const checkConditions = (
    conditions: Condition[] | undefined,
    where: Where,
    tab: Problem["tab"],
    add: (p: Problem) => void,
    onChoice = false,
  ) =>
    (conditions ?? []).forEach((c) => {
      const at = locations[where];
      if (c.comparator === COMPARATOR.MEANS) {
        const type = getTargetType(readable.get(c.variable)) ?? VARIABLE_TYPE.TEXT;
        const picksChoice = c.choice || (onChoice && c.variable === ResponseVariable.id);
        if (picksChoice || type !== VARIABLE_TYPE.TEXT || NODE_VARIABLE_IDS.has(c.variable))
          add({ severity: "warning", message: t("problems.conditionMeaningNeverHolds", at), tab });
        else if (!c.value?.toString().trim())
          add({ severity: "warning", message: t("problems.conditionNoPhrase", at), tab });
      }
      if (isFunctionCondition(c)) {
        if (!c.function) add({ severity: "warning", message: t("problems.conditionNoFunction", at), tab });
        else if (!functionNames.includes(c.function))
          add({
            severity: "warning",
            message: t("problems.conditionUndefinedFunction", { ...at, name: c.function }),
            tab,
          });
        return;
      }
      [...placeholders(c.value), ...placeholders(c.key)].forEach(useReference);
      if (!c.variable) add({ severity: "warning", message: t("problems.conditionNoVariable", at), tab });
      else if (!MAGIC_IDS.has(c.variable) && !variableIds.has(c.variable))
        add({ severity: "error", message: t("problems.conditionDeletedVariable", at), tab });
      else use(c.variable);
      if (isMap(c.variable) && !c.key?.trim())
        add({ severity: "warning", message: t("problems.conditionNoKey", at), tab });
      if (countsDeletedNode(c))
        add({ severity: "warning", message: t("problems.conditionDeletedVisitsNode", at), tab });
      if (namesDeletedNode(c))
        add({ severity: "warning", message: t("problems.conditionDeletedNode", at), tab });
      const invalid = invalidExpression(c.variable, [c.value]);
      if (invalid !== undefined)
        add({ severity: "warning", message: t("problems.conditionInvalidExpression", { ...at, value: invalid }), tab });
    });

  const checkActionGroups = (
    groups: ActionGroup[] | undefined,
    where: Where,
    add: (p: Problem) => void,
    onChoice = false,
  ) =>
    (groups ?? []).forEach((group) => {
      checkConditions(group.conditions, where, "actions", add, onChoice);
      const at = locations[where];
      group.actions.forEach((a) => {
        if (isSoundAction(a)) {
          if (a.action === ACTION.STOP_MUSIC && a.sound === undefined) return;
          if (a.action === ACTION.SET_MUSIC_VOLUME) {
            placeholders(a.value).forEach(useReference);
            if (a.value === "") add({ severity: "warning", message: t("problems.actionNoVolume", at), tab: "actions" });
            else if (getExpressionError(String(a.value), functionNames) !== null)
              add({
                severity: "warning",
                message: t("problems.actionInvalidVolume", { ...at, value: String(a.value) }),
                tab: "actions",
              });
          }
          if (!a.sound) add({ severity: "warning", message: t("problems.actionNoSound", at), tab: "actions" });
          else if (!soundIds.has(a.sound))
            add({ severity: "error", message: t("problems.actionDeletedSound", at), tab: "actions" });
          else {
            addUse(soundUses, a.sound);
            if (a.action === ACTION.PLAY_MUSIC || a.action === ACTION.PLAY_SOUND) playedSounds.add(a.sound);
            if (a.action === ACTION.PLAY_SOUND && where === "onEnter" && checking === startNodeId)
              add({ severity: "warning", message: t("problems.startNodeSound"), tab: "actions" });
          }
          return;
        }
        [...placeholders(a.value), ...placeholders(a.key), ...placeholders(a.to)].forEach(useReference);
        if (!a.variable) add({ severity: "warning", message: t("problems.actionNoVariable", at), tab: "actions" });
        else if (!MAGIC_IDS.has(a.variable) && !variableIds.has(a.variable))
          add({ severity: "error", message: t("problems.actionDeletedVariable", at), tab: "actions" });
        else use(a.variable);
        if (isMap(a.variable) && !a.key?.trim())
          add({ severity: "warning", message: t("problems.actionNoKey", at), tab: "actions" });
        if (a.action === ACTION.CALL && !a.value)
          add({ severity: "warning", message: t("problems.actionNoFunction", at), tab: "actions" });
        else if (a.action === ACTION.CALL && !functionNames.includes(String(a.value)))
          add({
            severity: "warning",
            message: t("problems.actionUndefinedFunction", { ...at, name: String(a.value) }),
            tab: "actions",
          });
        const invalid = invalidExpression(a.variable, actionValues(a));
        if (invalid !== undefined)
          add({
            severity: "warning",
            message: t("problems.actionInvalidExpression", { ...at, value: invalid }),
            tab: "actions",
          });
      });
    });

  const checkPaths = (node: Node, add: (p: Problem) => void) => {
    const { data } = node;
    const out = outgoingOf(node.id);
    const isChoice = data.pathType === PATH_TYPE.BUTTON && !data.isForkNode && !data.isPortalRef;
    const isText = data.pathType === PATH_TYPE.TEXT && !isContentless(data) && !isPathless(data);
    const buttons = isChoice ? data.pathOptions?.buttons ?? [] : [];
    const links = isChoice || isText ? getContentLinks(data.content) : [];

    if (isChoice && buttons.length + links.length === 0)
      add({ severity: "error", message: t("problems.noChoices"), tab: "paths" });
    else if (isChoice && buttons.length === 0 && !alwaysShowsLink(data.content?.children ?? []))
      add({
        severity: "warning",
        message: t("problems.linksHidden"),
        tab: "content",
      });

    if (out.length === 0) {
      add({
        severity: "error",
        message: data.isPortalRef ? t("problems.deadEndOnReturn") : t("problems.deadEnd"),
        tab: "paths",
      });
      return;
    }

    const fallback = isRandomFork(data) ? -1 : out.findIndex((p) => (p.data?.conditions ?? []).length === 0);
    if (fallback >= 0 && fallback < out.length - 1) {
      const label = getPathLabel(out[fallback], data, variables, fallback === 0).parts[0].text;
      const skipped = out.length - 1 - fallback;
      add({
        severity: "warning",
        message: t("problems.pathsNeverTaken", { count: skipped, label: label.slice(label.indexOf(" ") + 1) }),
        tab: "paths",
      });
    }
    const movesOnItsOwn = data.isForkNode || data.isPortalRef || data.pathType === PATH_TYPE.AUTO;
    if (movesOnItsOwn && !coversEveryCase(out))
      add({
        severity: "warning",
        message: t("problems.noOtherwise"),
        tab: "paths",
      });

    const unselected = (b: { id: string }) => !out.some((p) => couldSelectButton(p, b.id));
    buttons
      .filter(unselected)
      .forEach((b) => add({ severity: "warning", message: t("problems.choiceNoPath", { label: b.label }), tab: "paths" }));
    links
      .filter(isText ? (l) => !out.some((p) => couldSelectLink(p, l.id)) : unselected)
      .forEach((l) => add({ severity: "warning", message: t("problems.linkNoPath", { label: l.label }), tab: "paths" }));
    if (isChoice || isText) {
      const buttonIds = new Set([...buttons, ...links].map((b) => b.id));
      const selectsDeleted = out.some((p) =>
        (p.data?.conditions ?? []).some(
          (c) =>
            c.variable === ResponseVariable.id &&
            (isChoice || c.choice) &&
            typeof c.value === "string" &&
            !buttonIds.has(c.value),
        ),
      );
      if (selectsDeleted) add({ severity: "warning", message: t("problems.selectsDeletedChoice"), tab: "paths" });
    }
  };

  const checkNode = (node: Node): Problem[] => {
    const problems: Problem[] = [];
    const add = (p: Problem) => {
      if (!problems.some((q) => q.message === p.message)) problems.push(p);
    };
    const { data } = node;
    checking = node.id;

    if (unreachable.has(node.id))
      add({
        severity: "warning",
        message: data.portalMembership ? t("problems.unreachableFromEntry") : t("problems.unreachableFromStart"),
      });

    if (!isContentless(data))
      proseNames(data.content).forEach((name) => {
        if (!useReference(name))
          add({
            severity: "warning",
            message: t("problems.unknownPlaceholder", { placeholder: `{{${name}}}` }),
            tab: "content",
          });
      });

    if (!isContentless(data))
      getConditionals(data.content).forEach((conditional) => {
        const branches = conditional.children.filter(isBranch);
        branches.forEach((b) => checkConditions(b.conditions, "content", "content", add));
        const fallback = conditional.random ? -1 : branches.findIndex((b) => !b.conditions?.length);
        const hidden = fallback >= 0 ? branches.length - 1 - fallback : 0;
        if (hidden > 0)
          add({
            severity: "warning",
            message: t("problems.branchesNeverShow", {
              count: hidden,
              label: fallback === 0 ? t("paths.always") : t("paths.otherwise"),
            }),
            tab: "content",
          });
      });

    if (
      !isContentless(data) &&
      (data.pathType === PATH_TYPE.AUTO || isPathless(data)) &&
      getContentLinks(data.content).length > 0
    )
      add({
        severity: "warning",
        message: data.isEndNode
          ? t("problems.linksOnEndNode")
          : data.isPortalExit
            ? t("problems.linksOnPortalExit")
            : t("problems.linksOnAuto"),
        tab: isPathless(data) ? "content" : "paths",
      });

    if (data.isPortalRef && !portalIds.has(data.portalId ?? "")) {
      add({ severity: "error", message: t("problems.deletedPortal") });
    } else if (!isPathless(data) && !(data.isPortalRef && !hasExit(data.portalId ?? ""))) {
      checkPaths(node, add);
    }
    const onChoice = data.pathType === PATH_TYPE.BUTTON && !isContentless(data);
    outgoingOf(node.id).forEach((p) => checkConditions(p.data?.conditions, "path", "paths", add, onChoice));

    checkActionGroups(data.onEnter, "onEnter", add);
    if (!isPathless(data)) checkActionGroups(data.onExit, "onExit", add, onChoice);

    return problems;
  };

  const nodeGroups = (members: Node[]): ProblemGroup[] =>
    members.map((n) => ({
      key: `node:${n.id}`,
      subject: { kind: "node", nodeId: n.id },
      problems: checkNode(n),
    }));

  const portalGroup = (portalId: string): ProblemGroup => {
    const members = membersOf(portalId);
    const refs = refsTo(portalId);
    const problems: Problem[] = [];
    if (!members.some((n) => n.data.isPortalEntry))
      problems.push({ severity: "error", message: t("problems.noPortalEntry") });
    else if (!hasExit(portalId) && refs.some((r) => outgoingOf(r.id).length > 0))
      problems.push({ severity: "warning", message: t("problems.noPortalExit") });
    if (refs.length === 0) problems.push({ severity: "warning", message: t("problems.portalNeverUsed") });
    return { key: `portal:${portalId}`, subject: { kind: "portal", portalId }, problems };
  };

  const soundBytes = sounds.reduce((total, sound) => total + getSoundBytes(sound.data), 0);
  const groups: ProblemGroup[] = [
    {
      key: "story",
      subject: { kind: "story" },
      problems: [
        ...(startNode ? [] : [{ severity: "error" as const, message: t("problems.noStartNode") }]),
        ...(soundBytes > LARGE_SOUNDS_BYTES
          ? [{ severity: "warning" as const, message: t("problems.soundsLarge", { size: formatFileSize(soundBytes) }) }]
          : []),
      ],
    },
    {
      key: "css",
      subject: { kind: "css" },
      problems: getCssHookProblems(customCss, { nodes, variables }).map((p) => ({
        severity: "warning",
        message: t("problems.atLine", { line: p.line, message: p.message }),
      })),
    },
    {
      key: "script",
      subject: { kind: "script" },
      problems: getScriptProblems(script, sounds.map((s) => s.name)).map((p) => ({
        severity: p.severity,
        message: t("problems.atLine", { line: p.line, message: p.message }),
      })),
    },
    ...nodeGroups(membersOf(null)),
    ...portals.flatMap((portal) => [portalGroup(portal.id), ...nodeGroups(membersOf(portal.id))]),
  ];

  // Usage is collected while checking nodes, so variables and sounds come last.
  variables.forEach((v) => {
    if (v.isMagic || uses.has(v.id)) return;
    groups.push({
      key: `variable:${v.id}`,
      subject: { kind: "variable", variableId: v.id },
      problems: [{ severity: "warning", message: t("problems.variableNeverUsed") }],
    });
  });

  const scriptNames = getSoundNameCheck(script);
  sounds.forEach((sound) => {
    const bytes = getSoundBytes(sound.data);
    const problems: Problem[] = [];
    if (!playedSounds.has(sound.id) && !scriptNames(sound.name))
      problems.push({ severity: "warning", message: t("problems.soundNeverUsed") });
    if (bytes > LARGE_SOUND_BYTES)
      problems.push({ severity: "warning", message: t("problems.soundLarge", { size: formatFileSize(bytes) }) });
    groups.push({ key: `sound:${sound.id}`, subject: { kind: "sound", soundId: sound.id }, problems });
  });

  return {
    groups: groups
      .filter((g) => g.problems.length > 0)
      .map((g) => ({ ...g, problems: [...g.problems].sort((a, b) => severityOrder(a) - severityOrder(b)) })),
    uses,
    soundUses,
  };
};

/** Problems grouped by story, CSS, graph, portal, variables, then sounds. Ignore nodes of deleted portals. */
export const getStoryProblems = (story: CheckedStory): ProblemGroup[] => analyseStory(story).groups;

/** Variable usage for the Never used warning; ignore nodes of deleted portals. */
export const getVariableUses = (story: CheckedStory): NodeUses => analyseStory(story).uses;

export const getSoundUses = (story: CheckedStory): NodeUses => analyseStory(story).soundUses;

export const countProblems = (groups: ProblemGroup[]): ProblemCounts =>
  groups.reduce(
    (counts, g) => {
      g.problems.forEach((p) => (p.severity === "error" ? counts.errors++ : counts.warnings++));
      return counts;
    },
    { errors: 0, warnings: 0 },
  );
