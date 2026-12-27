import {
  PROSE_MAGIC_VARIABLES,
  ActionGroup,
  COMPARATOR,
  Condition,
  CustomElement,
  CustomText,
  getListFormat,
  getMapFormat,
  getNumberFormat,
  getSoundVolume,
  getTypewriterSpeed,
  NodeButton,
  PathOptions,
  Story,
  Variable,
  VARIABLE_TYPE,
} from "@models";
import {
  RuntimeBounds,
  RuntimeCondition,
  RuntimeContent,
  RuntimeDisplay,
  RuntimeVariableMap,
  createRuntimeScope,
} from "./runtime";
import { serializeSlateToHTML } from "../utils/serializeSlateToHTML";
import { getContentLinks } from "../utils/getNodeChoices";
import { getImageReference, getUsedImages } from "../utils/images";
import { getProseResolver } from "../utils/highlightVariables";
import { isBranch, isConditional } from "../utils/withConditionals";
import { getPageVariables } from "../utils/pageHooks";
import { groupPathsBySource } from "../utils/routePath";
import { getMeaningModelInfo } from "../meaning-models";
import { isSoundData } from "../sound-files";

// Compiled story

export interface RunNode {
  id: string;
  anchor?: string;
  tags?: string[];
  pathType: string;
  /** HTML and conditionals with `{{…}}` naming variable ids; empty for forks and portal refs. */
  content: RuntimeContent;
  /** `weight` is set on random forks only, when it isn't 1. */
  transitions: { to: string; requires: Condition[]; weight?: number }[];
  isEndNode?: boolean;
  isForkNode?: boolean;
  /** A fork that follows a random matching path. */
  random?: boolean;
  isPortalRef?: boolean;
  portalEntryId?: string;
  isPortalExit?: boolean;
  pathOptions?: PathOptions;
  /** Choices written in the content, labels with `{{…}}` naming variable ids; clickable on Choice and Text nodes. */
  links?: NodeButton[];
  onEnter?: ActionGroup[];
  onExit?: ActionGroup[];
  delay?: number;
}

export interface RunSound {
  id: string;
  name: string;
  /** In percent. */
  volume: number;
}

/** JSON-only compiled story, shared by Run and exports. */
export interface RunStory {
  nodes: Record<string, RunNode>;
  startNodeId: string;
  variables: RuntimeVariableMap;
  /** Story variables written to `<body>` as `data-var-<name>`: not magic, not maps, names that are CSS identifiers. */
  pageVariables: { id: string; name: string }[];
  bounds: RuntimeBounds;
  /** Story and prose magic variables by the name scripts use; magic ones are read-only. */
  variableNames: Record<string, { id: string; magic?: boolean }>;
  replaceNode: boolean;
  typewriter: boolean;
  typewriterSpeed: number;
  /** How values read in prose and link labels: the story's list, number and map formats with their defaults filled in. */
  display: RuntimeDisplay;
  /** How similar in meaning, in percent, text must be to a `means` phrase (the story's, else its model's), unless a Text node's `pathOptions` says for its replies. */
  meaningThreshold: number;
  errorMessages: string[];
  /** Image addresses by the reference content holds them under: `<img src="sequill-picture:<reference>">`. */
  images: Record<string, string>;
  /** Without their data, which the page gets separately. */
  sounds: RunSound[];
}

export const DEFAULT_ERROR_MESSAGES = ["Sorry, I didn't get that."];

/** How values read where the reader sees them: the story's list, number and map formats with their defaults filled in. */
export const getRunDisplay = (story: Pick<Story, "listFormat" | "numberFormat" | "mapFormat">): RuntimeDisplay => ({
  list: getListFormat(story.listFormat),
  number: getNumberFormat(story.numberFormat),
  map: getMapFormat(story.mapFormat),
});

export const getVariableIdWriter = (variables: Variable[]) => {
  const resolve = getProseResolver(variables);
  return (text: string): string =>
    text.replace(/{{(.*?)}}/g, (match, p1) => {
      const ref = resolve(p1);
      if (!ref) return match;
      const { id } = ref.variable;
      if (ref.key !== undefined) return `{{${id}.${ref.key}}}`;
      return ref.keyVariable ? `{{${id}[${ref.keyVariable.id}]}}` : `{{${id}}}`;
    });
};

export const getInitialVariables = (storyVariables: Variable[]): RuntimeVariableMap => {
  const variables: Variable[] = [...PROSE_MAGIC_VARIABLES, ...storyVariables];
  return variables.reduce<RuntimeVariableMap>((acc, variable) => {
    acc[variable.id] = {
      id: variable.id,
      type: variable.type,
      valueType: variable.valueType,
      value: variable.initialValue,
    };
    return acc;
  }, {});
};

export const buildRunStory = (story: Story): RunStory => {
  const images = getUsedImages(story.nodes, story.images);
  const portalEntries: Record<string, string> = {};
  story.nodes.forEach((node) => {
    if (node.data.isPortalEntry && node.data.portalMembership) {
      portalEntries[node.data.portalMembership] = node.id;
    }
  });

  const variables: Variable[] = [...PROSE_MAGIC_VARIABLES, ...story.variables];
  const toVariableIds = getVariableIdWriter(story.variables);
  const idsIn = <V,>(value: V): V => (typeof value === "string" ? (toVariableIds(value) as V) : value);
  /** Names typed in a key, value or upper end, rewritten to ids. */
  const withVariableIds = <T extends { key?: string; value?: unknown; to?: unknown }>(item: T): T => ({
    ...item,
    ...(item.value !== undefined && { value: idsIn(item.value) }),
    ...(item.key !== undefined && { key: toVariableIds(item.key) }),
    ...(item.to !== undefined && { to: idsIn(item.to) }),
  });
  const meaningThreshold = story.meaningThreshold ?? getMeaningModelInfo(story.meaningModel).threshold;
  const toRunCondition = (condition: Condition): Condition & { threshold?: number } => ({
    ...withVariableIds(condition),
    ...(condition.comparator === COMPARATOR.MEANS && { threshold: meaningThreshold }),
  });
  const actionGroupIds = (groups?: ActionGroup[]) =>
    groups?.map((g) => ({
      ...g,
      actions: g.actions.map(withVariableIds),
      conditions: g.conditions?.map(toRunCondition),
    }));
  const imageUrls = new Map(images.map((image) => [image.id, `sequill-picture:${getImageReference(image)}`]));
  const getImageUrl = (id: string) => imageUrls.get(id);
  /** Adjacent blocks join into one HTML run; a conditional becomes its branches. */
  const toContent = (blocks: (CustomElement | CustomText)[]): RuntimeContent =>
    blocks.reduce<RuntimeContent>((content, block) => {
      if (isConditional(block)) {
        content.push({
          branches: block.children.filter(isBranch).map((b) => ({
            requires: (b.conditions ?? []).map(toRunCondition),
            content: toContent(b.children),
          })),
          ...(block.random && { random: true }),
        });
        return content;
      }
      const html = toVariableIds(serializeSlateToHTML(block, { getImageUrl }));
      const last = content.length - 1;
      if (typeof content[last] === "string") content[last] += html;
      else content.push(html);
      return content;
    }, []);

  const outgoing = groupPathsBySource(story.paths);
  const nodes: Record<string, RunNode> = {};
  story.nodes.forEach((node) => {
    const { data } = node;
    const links =
      data.isForkNode || data.isPortalRef
        ? []
        : getContentLinks(data.content).map((l) => ({ id: l.id, label: toVariableIds(l.label) }));
    nodes[node.id] = {
      id: node.id,
      anchor: data.anchor,
      tags: data.tags?.length ? data.tags : undefined,
      pathType: data.pathType,
      content: data.isForkNode || data.isPortalRef || !data.content ? [] : toContent(data.content.children),
      links: links.length ? links : undefined,
      isEndNode: data.isEndNode,
      isForkNode: data.isForkNode,
      random: data.isForkNode && data.random ? true : undefined,
      isPortalRef: data.isPortalRef,
      portalEntryId: data.isPortalRef && data.portalId ? portalEntries[data.portalId] : undefined,
      isPortalExit: data.isPortalExit,
      pathOptions: data.pathOptions,
      onEnter: actionGroupIds(data.onEnter),
      onExit: actionGroupIds(data.onExit),
      delay: data.delay,
      transitions:
        data.isEndNode || data.isPortalExit
          ? []
          : (outgoing.get(node.id) ?? []).map((p) => ({
              to: p.target,
              requires: (p.data?.conditions ?? []).map(toRunCondition),
              ...(data.isForkNode && data.random && p.data?.weight !== undefined && { weight: p.data.weight }),
            })),
    };
  });

  return {
    nodes,
    startNodeId: story.startNodeId,
    variables: getInitialVariables(story.variables),
    pageVariables: getPageVariables(story.variables).map((v) => ({ id: v.id, name: v.name })),
    bounds: story.variables.reduce<RuntimeBounds>((acc, v) => {
      const isNumber = v.type === VARIABLE_TYPE.NUMBER || v.valueType === VARIABLE_TYPE.NUMBER;
      if (isNumber && (v.min !== undefined || v.max !== undefined)) acc[v.id] = { min: v.min, max: v.max };
      return acc;
    }, {}),
    variableNames: variables.reduce<RunStory["variableNames"]>((acc, v) => {
      acc[v.name] = v.isMagic ? { id: v.id, magic: true } : { id: v.id };
      return acc;
    }, {}),
    replaceNode: story.replaceNode ?? false,
    typewriter: story.typewriter === true,
    typewriterSpeed: getTypewriterSpeed(story.typewriterSpeed),
    display: getRunDisplay(story),
    meaningThreshold,
    errorMessages: story.errorMessages?.length ? story.errorMessages : DEFAULT_ERROR_MESSAGES,
    images: Object.fromEntries(images.map((image) => [getImageReference(image), image.data])),
    sounds: (story.sounds ?? [])
      .filter((sound) => isSoundData(sound.data))
      .map((sound) => ({ id: sound.id, name: sound.name, volume: getSoundVolume(sound) })),
  };
};

// Run state

/** `auto` waits for the shell to call `advance`; `pending` waits `pending.delay` ms for `reveal`. */
export type InputMode = "text" | "button" | "auto" | "pending" | "ended";

export interface OutputEntry {
  type: "node-content" | "user-response" | "error";
  /** HTML for node content and errors; the reader's raw text for a user response. */
  content: string;
  nodeId?: string;
}

export interface RunState {
  currentNodeId: string;
  variables: RuntimeVariableMap;
  /** Entries keep their identity from state to state; a new array that drops them means the output was cleared. */
  outputLog: OutputEntry[];
  inputMode: InputMode;
  buttons: NodeButton[];
  /** Portal refs awaiting return, innermost last. */
  callStack: string[];
  pending?: {
    content: string;
    nodeId: string;
    delay: number;
    then: Exclude<InputMode, "pending">;
    buttons: NodeButton[];
    cues?: string[];
    musicChanges?: MusicChange[];
  };
  music?: MusicTrack[];
  /** Ids of the one-off sounds this step played, each once. */
  cues?: string[];
}

/** `volume` is the percentage it was set to while playing, in place of the sound's own. */
export type MusicTrack = { id: string; volume?: number };

/** `sound` is an id; `STOP_MUSIC` without one stops all music. */
export type MusicChange = {
  action: "PLAY_MUSIC" | "STOP_MUSIC" | "SET_MUSIC_VOLUME";
  sound?: string;
  volume?: number;
};

type SoundChanges = { cues?: string[]; musicChanges?: MusicChange[] };

export type Engine = ReturnType<typeof createEngine>;

// Engine

/**
 * Embedded via `.toString()`; no external references or syntax lowered to module-level ES6 helpers
 * (object rest, async, generators). Every public function returns a new state.
 */
export const createEngine = (rt: ReturnType<typeof createRuntimeScope>) => {
  const MAX_HOPS = 1000;
  let hops = 0;

  const clone = (state: RunState): RunState => {
    const variables: RuntimeVariableMap = {};
    Object.keys(state.variables).forEach((key) => {
      const v = state.variables[key];
      variables[key] = {
        id: v.id,
        type: v.type,
        valueType: v.valueType,
        value: Array.isArray(v.value) ? v.value.slice() : v.value,
      };
    });
    return {
      currentNodeId: state.currentNodeId,
      variables,
      outputLog: state.outputLog.slice(),
      inputMode: state.inputMode,
      buttons: state.buttons,
      callStack: state.callStack.slice(),
      pending: state.pending,
      music: state.music,
    };
  };

  const transformResponse = (response: string, pathOptions?: PathOptions): string => {
    let result = response;
    if (pathOptions && pathOptions.ignoreCapitalisation) result = result.toLowerCase();
    if (pathOptions && pathOptions.ignorePunctuation)
      result = result.replace(/['!"#$%&\\()*+,\-./:;<=>?@[\]^_`{|}~]/g, "");
    return result.replace(/\s+/g, " ").trim();
  };

  const hasSound = (story: RunStory, id?: string) => story.sounds.some((sound) => sound.id === id);

  /** The tracks after `change`: the same array when it changes nothing. */
  const withMusic = (music: MusicTrack[], change: MusicChange): MusicTrack[] => {
    const track = music.filter((m) => m.id === change.sound)[0];
    if (change.action === "PLAY_MUSIC") return track ? music : music.concat({ id: change.sound });
    if (change.action === "STOP_MUSIC") {
      if (change.sound === undefined) return music.length ? [] : music;
      return track ? music.filter((m) => m !== track) : music;
    }
    if (!track || !isFinite(change.volume)) return music;
    const volume = Math.min(200, Math.max(0, change.volume));
    return track.volume === volume ? music : music.map((m) => (m === track ? { id: m.id, volume } : m));
  };

  const runActions = (story: RunStory, groups: ActionGroup[] | undefined, s: RunState): SoundChanges => {
    const cues: string[] = [];
    const musicChanges: MusicChange[] = [];
    (groups || []).forEach((group) =>
      rt.executeActionGroup(group, s.variables, story.bounds, (a) => {
        if (a.action === "PLAY_SOUND") {
          if (hasSound(story, a.sound)) cues.push(a.sound);
          return;
        }
        if (a.action === "PLAY_MUSIC" && !hasSound(story, a.sound)) return;
        const change: MusicChange = { action: a.action as MusicChange["action"], sound: a.sound };
        if (a.action === "SET_MUSIC_VOLUME") {
          if (a.value === "") return;
          change.volume = rt.trueValue(a.value, "NUMBER", s.variables);
          if (!isFinite(change.volume)) return;
        }
        musicChanges.push(change);
      }),
    );
    return { cues, musicChanges };
  };

  const applySounds = (s: RunState, changes: SoundChanges) => {
    (changes.cues || []).forEach((id) => {
      if ((s.cues || []).indexOf(id) < 0) s.cues = (s.cues || []).concat(id);
    });
    (changes.musicChanges || []).forEach((change) => {
      s.music = withMusic(s.music || [], change);
    });
  };

  /** The distinct phrases of `node`'s `means` conditions on `response`, filled in, in path order. */
  const nodePhrases = (node: RunNode, s: RunState): string[] => {
    const means: Condition[] = [];
    node.transitions.forEach((t) =>
      t.requires.forEach((c) => {
        if (c.variable === "response" && c.comparator === "MEANS" && !c.choice) means.push(c);
      }),
    );
    return rt.getPhrases(means, s.variables);
  };

  /** The `means` phrase a typed reply matches, by the node's threshold or else the story's. */
  const closestPhrase = (story: RunStory, node: RunNode, s: RunState, typed: string): string | null => {
    const options = node.pathOptions;
    const threshold =
      options && typeof options.meaningThreshold === "number" ? options.meaningThreshold : story.meaningThreshold;
    return rt.closestPhrase(typed, nodePhrases(node, s), threshold, (text) => transformResponse(text, options));
  };

  /**
   * Typed replies cannot match link conditions. Normalise filled-in values tested against `response`;
   * match `means` against `phrase`. A link click matches only its own response conditions,
   * untransformed.
   */
  const replyConditions = (
    conditions: Condition[],
    s: RunState,
    reply: "text" | "link" | "button",
    pathOptions?: PathOptions,
    phrase?: string | null,
  ): RuntimeCondition[] => {
    const transform = !!pathOptions && (!!pathOptions.ignoreCapitalisation || !!pathOptions.ignorePunctuation);
    return conditions.map((c) => {
      if (c.variable !== "response") return c;
      const never = { connective: c.connective, holds: false };
      if (reply === "button") return c.comparator === "MEANS" ? never : c;
      if (reply === "link") return c.choice ? c : never;
      if (c.choice) return never;
      if (c.comparator === "MEANS") {
        return { connective: c.connective, holds: !!phrase && rt.getPhrase(c, s.variables) === phrase };
      }
      return transform && typeof c.value === "string"
        ? Object.assign({}, c, { value: transformResponse(rt.getContent(c.value, s.variables), pathOptions) })
        : c;
    });
  };

  /** On exit after a choice or a link click, while `response` is still its ID. */
  const exitGroups = (node: RunNode, s: RunState): ActionGroup[] =>
    (node.onExit || []).map((group) =>
      Object.assign({}, group, { conditions: replyConditions(group.conditions || [], s, "button") }),
    );

  /** First matching path, or a weighted random match on a random fork. Use one roll even for equal weights. */
  const findNext = (
    story: RunStory,
    node: RunNode,
    s: RunState,
    reply?: "text" | "link" | "button",
    typed?: string,
  ): RunNode | undefined => {
    const phrase = reply === "text" ? closestPhrase(story, node, s, typed || "") : null;
    const isMeant = rt.createMeaningTest(node.transitions.map((t) => t.requires), s.variables);
    const matching: { to: string; weight: number }[] = [];
    let total = 0;
    for (let i = 0; i < node.transitions.length; i++) {
      const transition = node.transitions[i];
      const requires = reply
        ? replyConditions(transition.requires, s, reply, node.pathOptions, phrase)
        : transition.requires;
      if (!rt.meets(requires, s.variables, isMeant)) continue;
      if (!node.random) return story.nodes[transition.to];
      const weight = transition.weight || 1;
      matching.push({ to: transition.to, weight });
      total += weight;
    }
    if (!matching.length) return undefined;
    let roll = rt.random() * total;
    for (let i = 0; i < matching.length - 1; i++) {
      roll -= matching[i].weight;
      if (roll < 0) return story.nodes[matching[i].to];
    }
    return story.nodes[matching[matching.length - 1].to];
  };

  const countVisit = (s: RunState, node: RunNode) => {
    const visits = s.variables["visits"];
    const counts = Object.assign({}, visits.value);
    counts[node.id] = (counts[node.id] || 0) + 1;
    visits.value = counts;
  };

  const end = (s: RunState): RunState => {
    s.inputMode = "ended";
    s.buttons = [];
    s.pending = undefined;
    return s;
  };

  /** Empties the output at the start of a step (a reply or an Auto advance) when replace-node is on. */
  const beginStep = (story: RunStory, s: RunState) => {
    if (!story.replaceNode) return;
    s.outputLog = [];
  };

  const show = (
    story: RunStory,
    s: RunState,
    node: RunNode,
    then: Exclude<InputMode, "pending">,
    sounds: SoundChanges,
  ): RunState => {
    const content = rt.renderContent(node.content, s.variables, story.display);
    const buttons =
      then === "button" && node.pathOptions && node.pathOptions.buttons ? node.pathOptions.buttons : [];
    if (node.delay && node.delay > 0) {
      s.inputMode = "pending";
      s.buttons = [];
      s.pending = {
        content,
        nodeId: node.id,
        delay: node.delay,
        then,
        buttons,
        cues: sounds.cues,
        musicChanges: sounds.musicChanges,
      };
      return s;
    }
    applySounds(s, sounds);
    s.outputLog.push({ type: "node-content", content, nodeId: node.id });
    s.inputMode = then;
    s.buttons = buttons;
    s.pending = undefined;
    return s;
  };

  /** What the story waits for once `node` is shown; null for a node that only routes on. */
  const getShownMode = (node: RunNode): Exclude<InputMode, "pending"> | null => {
    if (node.isPortalRef || node.isForkNode) return null;
    if (node.isEndNode) return "ended";
    if (node.isPortalExit) return "auto";
    switch (node.pathType) {
      case "BUTTON":
        return "button";
      case "AUTO":
        return "auto";
      case "CONDITION":
        return null;
      default:
        return "text";
    }
  };

  /** Runs `node`'s On enter and shows it, or routes on through it when it has no content. */
  const arrive = (story: RunStory, s: RunState, node: RunNode): RunState => {
    hops += 1;
    if (hops > MAX_HOPS) return end(s);
    s.currentNodeId = node.id;
    countVisit(s, node);
    const sounds = runActions(story, node.onEnter, s);
    const mode = getShownMode(node);
    if (mode) return show(story, s, node, mode, sounds);

    applySounds(s, sounds);
    if (node.isPortalRef) {
      const entry = node.portalEntryId ? story.nodes[node.portalEntryId] : undefined;
      if (!entry) return end(s);
      s.callStack.push(node.id);
      s.variables["lastNode"].value = node.id;
      s.variables["nextNode"].value = entry.id;
      return arrive(story, s, entry);
    }
    return node.isPortalExit ? returnFrom(story, s, node) : leave(story, s, node);
  };

  const leave = (story: RunStory, s: RunState, node: RunNode): RunState => {
    const next = findNext(story, node, s);
    if (!next) return end(s);
    s.variables["lastNode"].value = node.id;
    s.variables["nextNode"].value = next.id;
    applySounds(s, runActions(story, node.onExit, s));
    return arrive(story, s, next);
  };

  /** Leaves a portal through `exit`: the caller's ref runs On exit and its paths decide where to go. */
  const returnFrom = (story: RunStory, s: RunState, exit: RunNode): RunState => {
    const refId = s.callStack.pop();
    const ref = refId ? story.nodes[refId] : undefined;
    if (!ref) return end(s);
    const next = findNext(story, ref, s);
    if (!next) return end(s);
    s.variables["lastNode"].value = exit.id;
    s.variables["nextNode"].value = next.id;
    applySounds(s, runActions(story, ref.onExit, s));
    return arrive(story, s, next);
  };

  const start = (story: RunStory, nodeId?: string): RunState => {
    hops = 0;
    const id = nodeId || story.startNodeId;
    const s = clone({
      currentNodeId: id,
      variables: story.variables,
      outputLog: [],
      inputMode: "ended",
      buttons: [],
      callStack: [],
    });
    const node = story.nodes[id];
    if (!node) return s;
    s.variables["nextNode"].value = id;
    return arrive(story, s, node);
  };

  /** On a Text node, replying with a link ID counts as clicking it. */
  const submit = (story: RunStory, state: RunState, reply: string): RunState => {
    if (state.inputMode !== "text" && state.inputMode !== "button") return state;
    hops = 0;
    const node = story.nodes[state.currentNodeId];
    const typed = reply.replace(/\s+/g, " ").trim();
    if (state.inputMode === "text" && !typed) return state;

    const s = clone(state);
    const button =
      state.inputMode === "button" && node.pathOptions && node.pathOptions.buttons
        ? node.pathOptions.buttons.find((b) => b.id === typed)
        : undefined;
    const link = !button && node.links ? node.links.find((l) => l.id === typed) : undefined;
    const label = button ? button.label : link ? rt.getContent(link.label, s.variables, story.display) : typed;
    const isTyped = state.inputMode === "text" && !link;

    s.variables["response"].value = isTyped ? transformResponse(typed, node.pathOptions) : typed;
    const next = findNext(story, node, s, state.inputMode === "button" ? "button" : link ? "link" : "text", typed);
    s.variables["response"].value = typed;

    if (!next) {
      s.variables["response"].value = label;
      s.outputLog.push({ type: "user-response", content: label });
      s.outputLog.push({
        type: "error",
        content: story.errorMessages[Math.floor(rt.random() * story.errorMessages.length)],
      });
      return s;
    }

    beginStep(story, s);
    s.outputLog.push({ type: "user-response", content: label });
    s.variables["turns"].value += 1;
    s.variables["lastNode"].value = node.id;
    s.variables["nextNode"].value = next.id;
    applySounds(s, runActions(story, isTyped ? node.onExit : exitGroups(node, s), s));
    s.variables["response"].value = label;
    return arrive(story, s, next);
  };

  /** Moves on from an `auto` state: an Auto node follows its paths, a portal exit returns. */
  const advance = (story: RunStory, state: RunState): RunState => {
    if (state.inputMode !== "auto") return state;
    hops = 0;
    const s = clone(state);
    const node = story.nodes[s.currentNodeId];
    beginStep(story, s);
    return node.isPortalExit ? returnFrom(story, s, node) : leave(story, s, node);
  };

  const reveal = (state: RunState): RunState => {
    if (state.inputMode !== "pending" || !state.pending) return state;
    const s = clone(state);
    const pending = state.pending;
    s.outputLog.push({ type: "node-content", content: pending.content, nodeId: pending.nodeId });
    s.inputMode = pending.then;
    s.buttons = pending.buttons;
    s.pending = undefined;
    applySounds(s, pending);
    return s;
  };

  /** `state` with variable `id` set to `value`, clamped to bounds; null when `value` isn't of its type. */
  const setVariable = (story: RunStory, state: RunState, id: string, value: unknown): RunState | null => {
    const s = clone(state);
    const variable = s.variables[id];
    return variable && rt.assign(variable, value, story.bounds) ? s : null;
  };

  const changeMusic = (state: RunState, change: MusicChange): RunState => {
    const music = withMusic(state.music || [], change);
    if (music === state.music || (!state.music && !music.length)) return state;
    const s = clone(state);
    s.music = music;
    return s;
  };

  /**
   * Retain saved values of compatible variables (clamped); initialise the others. Return null if a
   * required node no longer exists.
   */
  const restore = (story: RunStory, saved: RunState): RunState | null => {
    const nodeIds = [saved.currentNodeId].concat(saved.callStack, saved.pending ? [saved.pending.nodeId] : []);
    if (nodeIds.some((id) => !story.nodes[id])) return null;
    const s = clone({
      currentNodeId: saved.currentNodeId,
      variables: story.variables,
      outputLog: saved.outputLog,
      inputMode: saved.inputMode,
      buttons: saved.buttons,
      callStack: saved.callStack,
      pending: saved.pending,
      music: saved.music && saved.music.filter((m) => hasSound(story, m.id)),
    });
    Object.keys(s.variables).forEach((id) => {
      const variable = s.variables[id];
      const was = saved.variables[id];
      if (was && was.type === variable.type && was.valueType === variable.valueType) {
        rt.assign(variable, was.value, story.bounds);
      }
    });
    return s;
  };

  /** The id of the current node's choice (button or link) labelled `label` as shown, if it's waiting for one. */
  const choiceId = (story: RunStory, state: RunState, label: string): string | undefined => {
    if (state.inputMode !== "button") return undefined;
    const node = story.nodes[state.currentNodeId];
    const button = state.buttons.find((b) => b.label === label);
    if (button) return button.id;
    const link = (node.links || []).find((l) => rt.getContent(l.label, state.variables, story.display) === label);
    return link ? link.id : undefined;
  };

  /** The filled-in `means` phrases the next step may check, up to the nodes it can stop at, nearest first. */
  const phrasesAhead = (story: RunStory, state: RunState): string[] => {
    const means: RuntimeCondition[] = [];
    const collect = (conditions?: RuntimeCondition[]) =>
      (conditions || []).forEach((c) => {
        if (c.comparator === "MEANS" && !(c as Condition).choice) means.push(c);
      });
    const collectContent = (content: RuntimeContent) =>
      content.forEach((part) => {
        if (typeof part === "string") return;
        part.branches.forEach((b) => {
          collect(b.requires);
          collectContent(b.content);
        });
      });

    const steps: { id: string; leaving: boolean }[] = [{ id: state.currentNodeId, leaving: true }];
    const add = (id: string | undefined, leaving: boolean) => {
      if (id && !steps.some((step) => step.id === id && step.leaving === leaving)) steps.push({ id, leaving });
    };
    for (let i = 0; i < steps.length; i++) {
      const node = story.nodes[steps[i].id];
      if (!node) continue;
      if (steps[i].leaving) {
        if (node.isPortalExit) {
          for (let r = state.callStack.length - 1; r >= 0; r--) add(state.callStack[r], true);
          continue;
        }
        node.transitions.forEach((t) => {
          collect(t.requires);
          add(t.to, false);
        });
        (node.onExit || []).forEach((group) => collect(group.conditions));
        continue;
      }
      (node.onEnter || []).forEach((group) => collect(group.conditions));
      collectContent(node.content);
      if (node.isPortalRef) add(node.portalEntryId, false);
      const mode = getShownMode(node);
      if (!mode || mode === "auto") add(node.id, true);
    }
    return rt.getPhrases(means, state.variables);
  };

  /**
   * Texts to embed ahead: with a `reply`, those submitting it scores (none for a blank reply or a link
   * click); without, the phrases the next step may check.
   */
  const meaningTexts = (story: RunStory, state: RunState, reply?: string): string[] => {
    const node = story.nodes[state.currentNodeId];
    if (!node || state.inputMode === "ended") return [];
    if (reply === undefined) return phrasesAhead(story, state);
    if (state.inputMode !== "text") return [];
    const phrases = nodePhrases(node, state);
    if (!phrases.length) return [];
    const typed = reply.replace(/\s+/g, " ").trim();
    if (!typed || (node.links && node.links.some((l) => l.id === typed))) return [];
    return [typed].concat(phrases);
  };

  return { start, submit, advance, reveal, setVariable, changeMusic, choiceId, restore, transformResponse, meaningTexts };
};

export const engine = createEngine(createRuntimeScope());
