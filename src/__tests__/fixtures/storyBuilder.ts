import {
  ActionGroup,
  ACTION,
  COMPARATOR,
  Condition,
  CustomElement,
  MapValue,
  MapValueType,
  Node,
  NodeData,
  Path,
  newSoundAction,
  PATH_TYPE,
  Sound,
  StoryImage,
  Story,
  Value,
  Variable,
  VARIABLE_TYPE,
} from "@models";

export const prose = (text: string) => ({
  children: [{ type: "paragraph" as const, children: [{ text }] }],
});

export const link = (id: string, text: string) => ({
  type: "link" as const,
  id,
  children: [{ text }],
});

export const linkedProse = (...parts: (string | ReturnType<typeof link>)[]) => ({
  children: [
    {
      type: "paragraph" as const,
      children: parts.map((p) => (typeof p === "string" ? { text: p } : p)),
    },
  ],
});

export const linkNode = (
  id: string,
  parts: (string | ReturnType<typeof link>)[],
  data: Partial<NodeData> = {},
): Node => ({
  id,
  position: { x: 0, y: 0 },
  data: { pathType: PATH_TYPE.BUTTON, content: linkedProse(...parts), ...data },
});

export const paragraph = (text: string): CustomElement => ({ type: "paragraph", children: [{ text }] });

/** A branch of a conditional: shows its blocks when `conditions` hold (an empty list always holds). */
export const branch = (conditions: Condition[], ...blocks: CustomElement[]): CustomElement => ({
  type: "branch",
  conditions,
  children: blocks,
});

export const conditional = (...branches: CustomElement[]): CustomElement => ({
  type: "conditional",
  children: branches,
});

export const blocksNode = (id: string, blocks: CustomElement[], data: Partial<NodeData> = {}): Node => ({
  id,
  position: { x: 0, y: 0 },
  data: { pathType: PATH_TYPE.TEXT, content: { children: blocks }, ...data },
});

export const node = (id: string, text: string, data: Partial<NodeData> = {}): Node => ({
  id,
  position: { x: 0, y: 0 },
  data: { pathType: PATH_TYPE.TEXT, content: prose(text), ...data },
});

export const fork = (id: string, data: Partial<NodeData> = {}): Node => ({
  id,
  position: { x: 0, y: 0 },
  data: { pathType: PATH_TYPE.CONDITION, isForkNode: true, ...data },
});

export const portalRef = (id: string, portalId: string, data: Partial<NodeData> = {}): Node => ({
  id,
  position: { x: 0, y: 0 },
  data: { pathType: PATH_TYPE.TEXT, isPortalRef: true, portalId, ...data },
});

let pathCount = 0;
export const path = (source: string, target: string, conditions: Condition[] = []): Path => ({
  id: `path-${pathCount++}`,
  source,
  target,
  data: { conditions },
});

export const responseIs = (value: string): Condition => ({
  variable: "response",
  comparator: COMPARATOR.EQUAL_TO,
  value,
});

export const responseMeans = (value: string): Condition => ({
  variable: "response",
  comparator: COMPARATOR.MEANS,
  value,
});

export const textMeans = (variable: string, value: string): Condition => ({
  variable,
  comparator: COMPARATOR.MEANS,
  value,
});

export const textVariable = (name: string, initialValue = ""): Variable => ({
  id: name,
  name,
  type: VARIABLE_TYPE.TEXT,
  initialValue,
});

export const numberVariable = (name: string, initialValue = 0): Variable => ({
  id: name,
  name,
  type: VARIABLE_TYPE.NUMBER,
  initialValue,
});

export const listVariable = (name: string, initialValue: string[] = []): Variable => ({
  id: name,
  name,
  type: VARIABLE_TYPE.LIST,
  initialValue,
});

export const mapVariable = (
  name: string,
  valueType: MapValueType,
  initialValue: MapValue = {},
  id = name,
): Variable => ({ id, name, type: VARIABLE_TYPE.MAP, valueType, initialValue });

export const set = (variable: string, value: string | number): ActionGroup[] => [
  { actions: [{ variable, action: ACTION.SET, value }] },
];

export const add = (variable: string, value: number): ActionGroup[] => [
  { actions: [{ variable, action: ACTION.ADD, value }] },
];

export const sound = (id: string, data: Partial<Sound> = {}): Sound => ({
  id,
  name: id,
  file: `${id}.mp3`,
  data: `data:audio/mpeg;base64,${Buffer.from(id).toString("base64")}`,
  duration: 1,
  ...data,
});

export const image = (id: string, data: Partial<StoryImage> = {}): StoryImage => ({
  id,
  name: id,
  file: `${id}.png`,
  data: `data:image/png;base64,${Buffer.from(id).toString("base64")}`,
  ...data,
});

export const picture = (imageId: string): CustomElement => ({ type: "image", image: imageId, children: [{ text: "" }] });

export const embeddedPicture = (url: string): CustomElement => ({ type: "image", url, children: [{ text: "" }] });

export const playMusic = (id: string): ActionGroup[] => [{ actions: [newSoundAction(ACTION.PLAY_MUSIC, id)] }];

export const playSound = (id: string): ActionGroup[] => [{ actions: [newSoundAction(ACTION.PLAY_SOUND, id)] }];

export const stopMusic = (id?: string): ActionGroup[] => [
  { actions: [{ ...newSoundAction(ACTION.STOP_MUSIC), sound: id }] },
];

export const setMusicVolume = (id: string, value: Value): ActionGroup[] => [
  { actions: [{ ...newSoundAction(ACTION.SET_MUSIC_VOLUME, id), value }] },
];

/** The first node is the start node. */
export const story = (nodes: Node[], paths: Path[], extra: Partial<Story> = {}): Story => ({
  title: "Test",
  nodes,
  paths,
  variables: [],
  startNodeId: nodes[0].id,
  errorMessages: ["Error"],
  replaceNode: false,
  ...extra,
});
