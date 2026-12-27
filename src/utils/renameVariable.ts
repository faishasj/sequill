import { Action, ActionGroup, Condition, CustomElement, CustomText, Path, Story, Variable } from "@models";
import { renameCssHook } from "./getCssHooks";
import { getProseResolver, ProseResolver } from "./highlightVariables";
import { isCssIdentifier } from "./nodeAttributes";

/** Same pattern the runtime substitutes. */
const PLACEHOLDER = /\{\{(.*?)\}\}/g;

type Rename = (text: string) => string;

/** Rewrite variable/map-key placeholders using the pre-rename resolver. */
const renamePlaceholders =
  (resolve: ProseResolver, nameOf: (variable: Variable) => string): Rename =>
  (text) =>
    text.replace(PLACEHOLDER, (match, ref: string) => {
      const resolved = resolve(ref);
      if (!resolved) return match;
      const map = nameOf(resolved.variable);
      if (resolved.key !== undefined) return `{{${map}.${resolved.key}}}`;
      return resolved.keyVariable ? `{{${map}[${nameOf(resolved.keyVariable)}]}}` : `{{${map}}}`;
    });

/** Renames what a story's variables were called `before` to what they are called `after`. */
export const getVariableRename = (before: Variable[], after: Variable[]): Rename => {
  const names = new Map(after.map((v) => [v.id, v.name]));
  return renamePlaceholders(getProseResolver(before), (v) => names.get(v.id) ?? v.name);
};

const mapSame = <T,>(list: T[], f: (item: T) => T): T[] => {
  const next = list.map(f);
  return next.some((item, i) => item !== list[i]) ? next : list;
};

const renameFields = <T extends object>(item: T, fields: (keyof T)[], rename: Rename): T => {
  const changes: Partial<T> = {};
  fields.forEach((field) => {
    const value = item[field];
    if (typeof value !== "string") return;
    const next = rename(value);
    if (next !== value) changes[field] = next as T[keyof T];
  });
  return Object.keys(changes).length ? { ...item, ...changes } : item;
};

export const renameConditions = (conditions: Condition[] | undefined, rename: Rename) =>
  conditions && mapSame(conditions, (c) => renameFields(c, ["value", "key"], rename));

export const renameActions = (actions: Action[], rename: Rename) =>
  mapSame(actions, (a) => renameFields(a, ["value", "key", "to"], rename));

const renameActionGroups = (groups: ActionGroup[] | undefined, rename: Rename) =>
  groups &&
  mapSame(groups, (group) => {
    const actions = renameActions(group.actions, rename);
    const conditions = renameConditions(group.conditions, rename);
    if (actions === group.actions && conditions === group.conditions) return group;
    return { ...group, actions, ...(conditions !== group.conditions && { conditions }) };
  });

const renameContent = <T extends CustomElement | CustomText>(node: T, rename: Rename): T => {
  if ("text" in node) {
    const text = rename(node.text);
    return text === node.text ? node : { ...node, text };
  }
  const children = mapSame(node.children, (child) => renameContent(child, rename));
  const conditions = renameConditions(node.conditions, rename);
  // An image's URL is written into the page's HTML, where placeholders resolve too.
  const url = node.url === undefined ? undefined : rename(node.url);
  if (children === node.children && conditions === node.conditions && url === node.url) return node;
  return {
    ...node,
    children,
    ...(conditions !== node.conditions && { conditions }),
    ...(url !== node.url && { url }),
  };
};

/**
 * Rename variable references in story text, conditions/actions and CSS hooks; leave scripts unchanged
 * and preserve unaffected identities.
 */
export const renameVariableReferences = (
  story: Pick<Story, "nodes" | "paths" | "variables" | "customCss">,
  id: string,
  name: string,
): Pick<Story, "nodes" | "paths" | "customCss"> => {
  const variable = story.variables.find((v) => v.id === id);
  if (!variable || variable.isMagic || variable.name === name)
    return { nodes: story.nodes, paths: story.paths, ...(story.customCss !== undefined && { customCss: story.customCss }) };
  const rename = renamePlaceholders(getProseResolver(story.variables), (v) => (v.id === id ? name : v.name));

  const nodes = mapSame(story.nodes, (node) => {
    const { data } = node;
    const content = data.content && renameContent(data.content, rename);
    const onEnter = renameActionGroups(data.onEnter, rename);
    const onExit = renameActionGroups(data.onExit, rename);
    if (content === data.content && onEnter === data.onEnter && onExit === data.onExit) return node;
    return {
      ...node,
      data: {
        ...data,
        ...(content !== data.content && { content }),
        ...(onEnter !== data.onEnter && { onEnter }),
        ...(onExit !== data.onExit && { onExit }),
      },
    };
  });
  const paths = mapSame(story.paths, (path): Path => {
    const conditions = renameConditions(path.data?.conditions, rename);
    return !path.data || conditions === path.data.conditions ? path : { ...path, data: { ...path.data, conditions } };
  });
  const sharesAttribute = story.variables.some(
    (v) => v.id !== id && v.name.toLowerCase() === variable.name.toLowerCase(),
  );
  const customCss =
    story.customCss && isCssIdentifier(variable.name) && isCssIdentifier(name)
      ? renameCssHook(
          story.customCss,
          ["variable", "property"],
          variable.name,
          name,
          // `[data-var-hpmax]` selects `hpMax` too, unless another variable answers to it.
          sharesAttribute ? [] : ["variable"],
        )
      : story.customCss;
  return { nodes, paths, ...(customCss !== undefined && { customCss }) };
};
