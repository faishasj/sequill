import {
  ButtonResponseVariable,
  COMPARATOR,
  COMPARATOR_SHORTHAND,
  Condition,
  CONNECTIVE,
  CONNECTIVE_LABEL,
  COUNTER_MAGIC_VARIABLES,
  LastResponseVariable,
  NodeData,
  Path,
  PATH_TYPE,
  PROSE_MAGIC_VARIABLES,
  ResponseVariable,
  Variable,
  VARIABLE_TYPE,
  VisitsVariable,
  isFunctionCondition,
} from "@models";
import { t } from "@i18n";
import { getVariableLabel } from "./getVariableLabel";
import { getContentLinks, getNodeChoices } from "./getNodeChoices";

export interface PathLabelPart {
  text: string;
  variableType?: VARIABLE_TYPE;
}

export interface PathLabel {
  parts: PathLabelPart[];
  /** Unconditional: taken whenever no earlier path matches. */
  isFallback: boolean;
}

export const toOneLine = (text: string) => text.replace(/\r?\n/g, "↵");

/** A value as one line of a canvas row: Text quoted, newlines shown as `↵`. */
export const formatValue = (value: Condition["value"], type?: VARIABLE_TYPE) => {
  if (Array.isArray(value)) return `[${value.map(toOneLine).join(", ")}]`;
  if (typeof value === "string" && (type === VARIABLE_TYPE.TEXT || type === VARIABLE_TYPE.LIST || !type))
    return `"${toOneLine(value)}"`;
  return toOneLine(String(value));
};

export const getTargetType = (variable?: Variable): VARIABLE_TYPE | undefined =>
  variable?.type === VARIABLE_TYPE.MAP ? variable.valueType : variable?.type;

export type NodeLabels = Record<string, string>;

/** Format map keys as `map.key`, `map[var]` or `map["{{name}}"]`; resolve visits keys to node labels. */
export const getTargetLabel = (
  variable: Variable,
  key: string | undefined,
  variables: Variable[],
  nodeLabels?: NodeLabels,
): string => {
  const name = getVariableLabel(variable);
  if (variable.type !== VARIABLE_TYPE.MAP) return name;
  if (!key) return `${name}[?]`;
  if (variable.id === VisitsVariable.id && nodeLabels && Object.prototype.hasOwnProperty.call(nodeLabels, key))
    return `${name}[${nodeLabels[key]}]`;
  const keyVariables: Variable[] = [...variables, ...PROSE_MAGIC_VARIABLES];
  const keyVariable = keyVariables.find((v) => `{{${v.id}}}` === key);
  if (keyVariable) return `${name}[${getVariableLabel(keyVariable)}]`;
  if (/^[\w-]+$/.test(key)) return `${name}.${key}`;
  const named = key.replace(/{{(.*?)}}/g, (match, id: string) => {
    const v = keyVariables.find((v) => v.id === id);
    return v ? `{{${v.name}}}` : match;
  });
  return `${name}["${named}"]`;
};

/** Node label or selected variable label; `?` for missing nodes. */
const formatNodeValue = (value: Condition["value"], variables: Variable[], nodeLabels?: NodeLabels) => {
  if (typeof value !== "string" || !value) return "?";
  const variable = [...variables, ...PROSE_MAGIC_VARIABLES].find((v) => `{{${v.id}}}` === value);
  if (variable) return getVariableLabel(variable);
  if (!nodeLabels) return value;
  return Object.prototype.hasOwnProperty.call(nodeLabels, value) ? nodeLabels[value] : "?";
};

const hasNoValue = (comparator: COMPARATOR) =>
  comparator === COMPARATOR.EXISTS || comparator === COMPARATOR.NOT_EXISTS;

const responseParts = (c: Condition, source: NodeData): PathLabelPart[] => {
  if (source.pathType === PATH_TYPE.BUTTON || c.choice) {
    if (!c.comparator) return [{ text: "?" }];
    const choices = source.pathType === PATH_TYPE.BUTTON ? getNodeChoices(source) : getContentLinks(source.content);
    const label = choices.find((b) => b.id === c.value)?.label ?? "?";
    const button: PathLabelPart = { text: `[${label}]`, variableType: ButtonResponseVariable.type };
    return c.comparator === COMPARATOR.EQUAL_TO
      ? [button]
      : [{ text: `${COMPARATOR_SHORTHAND[c.comparator]} ` }, button];
  }
  const name: PathLabelPart = { text: getVariableLabel(ResponseVariable), variableType: ResponseVariable.type };
  if (!c.comparator) return [name, { text: " ?" }];
  const fuzzy =
    c.comparator === COMPARATOR.EQUAL_TO &&
    (source.pathOptions?.ignoreCapitalisation || source.pathOptions?.ignorePunctuation);
  return [
    name,
    { text: ` ${fuzzy ? "≈" : COMPARATOR_SHORTHAND[c.comparator]} ${formatValue(c.value, VARIABLE_TYPE.TEXT)}` },
  ];
};

const conditionParts = (
  c: Condition,
  source: NodeData,
  variables: Variable[],
  nodeLabels?: NodeLabels,
): PathLabelPart[] => {
  if (isFunctionCondition(c)) return [{ text: `ƒ ${c.function || "?"}` }];
  if (!c.variable) return [{ text: "?" }];
  const variable = [...variables, ...COUNTER_MAGIC_VARIABLES].find((v) => v.id === c.variable);
  if (c.variable === ResponseVariable.id && variable?.name !== LastResponseVariable.name)
    return responseParts(c, source);
  const name: PathLabelPart = {
    text: variable ? getTargetLabel(variable, c.key, variables, nodeLabels) : "?",
    variableType: variable?.type,
  };
  if (!c.comparator) return [name, { text: " ?" }];
  if (hasNoValue(c.comparator)) return [name, { text: ` ${COMPARATOR_SHORTHAND[c.comparator]}` }];
  const type = getTargetType(variable);
  const value =
    type === VARIABLE_TYPE.NODE ? formatNodeValue(c.value, variables, nodeLabels) : formatValue(c.value, type);
  return [name, { text: ` ${COMPARATOR_SHORTHAND[c.comparator]} ${value}` }];
};

/** Path conditions in canvas shorthand; unconditional random paths are labelled `random`. */
export const getPathLabel = (
  path: Path,
  source: NodeData,
  variables: Variable[],
  isFirst: boolean,
  nodeLabels?: NodeLabels,
): PathLabel => {
  const conditions = path.data?.conditions ?? [];
  if (conditions.length === 0) {
    const text = source.isPortalRef
      ? `↩ ${t("paths.onReturn")}`
      : isRandomFork(source)
        ? `⚄ ${t("paths.random")}`
        : source.pathType === PATH_TYPE.AUTO
          ? `→ ${t("paths.continue")}`
          : isFirst
            ? `* ${t("paths.always")}`
            : `* ${t("paths.otherwise")}`;
    return { parts: [{ text }], isFallback: !isRandomFork(source) };
  }
  return { parts: getConditionsLabel(conditions, source, variables, nodeLabels), isFallback: false };
};

export const isRandomFork = (data: NodeData): boolean => !!data.isForkNode && !!data.random;

/** `and` binds tighter than `or` (see `meets` in runtime.ts); multi-condition `and` groups are bracketed when an `or` is present. */
export const getConditionsLabel = (
  conditions: Condition[],
  source: NodeData,
  variables: Variable[],
  nodeLabels?: NodeLabels,
): PathLabelPart[] => {
  const groups: Condition[][] = [];
  conditions.forEach((c, i) => {
    if (i === 0 || c.connective === CONNECTIVE.OR) groups.push([c]);
    else groups[groups.length - 1].push(c);
  });
  return groups.flatMap((group, g) => {
    const bracket = groups.length > 1 && group.length > 1;
    return [
      ...(g > 0 ? [{ text: ` ${CONNECTIVE_LABEL[CONNECTIVE.OR]} ` }] : []),
      ...(bracket ? [{ text: "(" }] : []),
      ...group.flatMap((c, i) => [...(i > 0 ? [{ text: ` ${CONNECTIVE_LABEL[CONNECTIVE.AND]} ` }] : []), ...conditionParts(c, source, variables, nodeLabels)]),
      ...(bracket ? [{ text: ")" }] : []),
    ];
  });
};

/** First-match branches use if/otherwise; random branches use random/random if. */
export const getBranchLabel = (
  conditions: Condition[],
  isFirst: boolean,
  variables: Variable[],
  random?: boolean,
  nodeLabels?: NodeLabels,
): PathLabelPart[] => {
  if (conditions.length === 0)
    return [{ text: random ? t("paths.random") : isFirst ? t("paths.always") : t("paths.otherwise") }];
  return [
    { text: `${random ? t("paths.randomIf") : isFirst ? t("paths.if") : t("paths.otherwiseIf")} ` },
    ...getConditionsLabel(conditions, { pathType: PATH_TYPE.TEXT }, variables, nodeLabels),
  ];
};

/** Each path's rounded percentage of the paths' total weight (absent counts as 1): its chance on a random fork when every path matches. */
export const getPathChances = (paths: Path[]): number[] => {
  const weights = paths.map((p) => p.data?.weight ?? 1);
  const total = weights.reduce((sum, w) => sum + w, 0);
  return weights.map((w) => Math.round((w / total) * 100));
};

/** Whether any of the paths has a weight set; an unweighted random fork shows no chances on the canvas. */
export const hasPathWeights = (paths: Path[]): boolean => paths.some((p) => p.data?.weight !== undefined);
