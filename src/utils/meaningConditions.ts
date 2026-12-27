import { COMPARATOR, Condition, Node, Path, PATH_TYPE, ResponseVariable, Story, Variable, VARIABLE_TYPE } from "@models";
import { getInitialVariables, getVariableIdWriter } from "../lib/engine";
import { getContent } from "../lib/runtime";
import { getTargetType } from "./getPathLabel";
import { isContentless } from "./nodeRoles";
import { getConditionals, isBranch } from "./withConditionals";

const isMeansCondition = (c: Condition) => c.comparator === COMPARATOR.MEANS && !c.choice;

const hasMeans = (conditions?: Condition[]) => (conditions ?? []).some((c) => c.comparator === COMPARATOR.MEANS);

const hasMeansInNode = ({ data }: Node) =>
  [...(data.onEnter ?? []), ...(data.onExit ?? [])].some((group) => hasMeans(group.conditions)) ||
  (!isContentless(data) &&
    getConditionals(data.content).some((c) => c.children.filter(isBranch).some((b) => hasMeans(b.conditions))));

export const usesMeaning = (story: Story): boolean =>
  story.paths.some((p) => hasMeans(p.data?.conditions)) || story.nodes.some(hasMeansInNode);

/** Whether a `means` condition can be reached before the reader types: any but those on a Text node's reply. */
export const usesMeaningBeforeReply = (story: Story): boolean => {
  const replyNodes = new Set(
    story.nodes.filter((n) => n.data.pathType === PATH_TYPE.TEXT && !isContentless(n.data)).map((n) => n.id),
  );
  return (
    story.paths.some((p) =>
      hasMeans(
        p.data?.conditions?.filter((c) => !(replyNodes.has(p.source) && c.variable === ResponseVariable.id)),
      ),
    ) || story.nodes.some(hasMeansInNode)
  );
};

/** Reads a `means` phrase as the engine compares it, with each variable at its initial value. */
const getPhraseReader = (variables: Variable[]) => {
  const storyVariables = variables.filter((v) => !v.isMagic);
  const toVariableIds = getVariableIdWriter(storyVariables);
  const initial = getInitialVariables(storyVariables);
  return (value: unknown): string =>
    typeof value === "string" ? getContent(toVariableIds(value), initial).replace(/\s+/g, " ").trim() : "";
};

/** The distinct phrases of `paths`' `means` conditions on `response`, in evaluation order, blanks left out. */
export const getMeaningPhrases = (paths: Path[], variables: Variable[]): string[] => {
  const toPhrase = getPhraseReader(variables);
  const phrases: string[] = [];
  paths.forEach((p) =>
    (p.data?.conditions ?? []).forEach((c) => {
      const phrase = toPhrase(c.value);
      if (c.variable === "response" && isMeansCondition(c) && phrase && !phrases.includes(phrase)) phrases.push(phrase);
    }),
  );
  return phrases;
};

export interface MeaningTarget {
  variable: Variable;
  key?: string;
  phrases: string[];
}

/**
 * The Text variables and map entries `conditions` test with `means`. Phrases come from `rivals`, all the
 * conditions the engine compares together.
 */
export const getMeaningTargets = (
  conditions: Condition[],
  variables: Variable[],
  rivals: Condition[] = conditions,
): MeaningTarget[] => {
  const targetOf = (c: Condition) => JSON.stringify([c.variable, c.key ?? ""]);
  const tested = new Set(conditions.filter(isMeansCondition).map(targetOf));
  if (!tested.size) return [];
  const toPhrase = getPhraseReader(variables);
  const targets = new Map<string, MeaningTarget>();
  rivals.filter(isMeansCondition).forEach((c) => {
    const target = targetOf(c);
    const variable = variables.find((v) => v.id === c.variable);
    const phrase = toPhrase(c.value);
    if (!tested.has(target) || getTargetType(variable) !== VARIABLE_TYPE.TEXT || !phrase) return;
    const phrases = targets.get(target)?.phrases ?? [];
    if (!phrases.includes(phrase)) targets.set(target, { variable, key: c.key, phrases: [...phrases, phrase] });
  });
  return [...targets.values()];
};

export interface MeaningTestRow {
  phrase: string;
  /** Rounded, from -100 to 100. */
  percent: number;
  /** At least as similar as the threshold. */
  passes: boolean;
  /** The phrase the engine picks: the closest that passes, the first of equals. */
  wins: boolean;
}

export const getMeaningTest = (phrases: string[], scores: number[], threshold: number): MeaningTestRow[] => {
  let best = -1;
  scores.forEach((score, i) => {
    if (score * 100 >= threshold && (best < 0 || score > scores[best])) best = i;
  });
  return phrases.map((phrase, i) => ({
    phrase,
    percent: Math.round(scores[i] * 100),
    passes: scores[i] * 100 >= threshold,
    wins: i === best,
  }));
};
