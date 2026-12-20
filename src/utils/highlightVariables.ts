import { CustomRange, CustomText, PROSE_MAGIC_VARIABLES, Variable, VARIABLE_TYPE } from "@models";
import { Path } from "slate";

/** Same pattern the runtime substitutes, so a match here is exactly what renders a value. */
const PLACEHOLDER = /\{\{(.*?)\}\}/g;

export const VARIABLE_CLASS = "sq-variable";

/** `map.key` (literal key) or `map[name]` (key from a variable); the runtime parses ids the same way. */
const MAP_REFERENCE = /^([^.[\]]+)(?:\.(.+)|\[([^[\]]+)\])$/;

export interface ProseReference {
  variable: Variable;
  key?: string;
  keyVariable?: Variable;
}

export type ProseResolver = (ref: string) => ProseReference | null;

/** Resolver for a story with these variables. An exact variable name wins over map syntax. */
export const getProseResolver = (variables: Variable[]): ProseResolver => {
  const byName = new Map(
    [...PROSE_MAGIC_VARIABLES, ...variables].filter((v) => v.name).map((v) => [v.name, v as Variable]),
  );
  return (ref) => {
    const exact = byName.get(ref);
    if (exact) return { variable: exact };
    const match = ref.match(MAP_REFERENCE);
    const map = match && byName.get(match[1]);
    if (!map || map.type !== VARIABLE_TYPE.MAP) return null;
    if (match[2] !== undefined) return { variable: map, key: match[2] };
    const keyVariable = byName.get(match[3]);
    return keyVariable && keyVariable.type !== VARIABLE_TYPE.MAP ? { variable: map, keyVariable } : null;
  };
};

/** Decorate only valid placeholders; give names and braces separate marks. */
export const variableDecorator =
  (resolve: ProseResolver) =>
  ([node, path]: [CustomText, Path]): CustomRange[] => {
    if (!node.text) return [];
    const range = (start: number, end: number, mark: "variable" | "variableBrace") => ({
      anchor: { path, offset: start },
      focus: { path, offset: end },
      [mark]: true,
    });
    return Array.from(node.text.matchAll(PLACEHOLDER))
      .filter(([, ref]) => resolve(ref))
      .flatMap(({ 0: match, index }) => {
        const end = index + match.length;
        return [
          range(index, index + 2, "variableBrace"),
          range(index + 2, end - 2, "variable"),
          range(end - 2, end, "variableBrace"),
        ];
      });
  };

export const highlightVariablesInHTML = (
  content: string,
  resolve: ProseResolver,
): string =>
  content.replace(PLACEHOLDER, (match, ref: string) =>
    resolve(ref) ? `<span class="${VARIABLE_CLASS}">${ref}</span>` : match,
  );
