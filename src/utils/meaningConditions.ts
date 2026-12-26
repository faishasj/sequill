import { COMPARATOR, Condition, Node, Path, PATH_TYPE, ResponseVariable, Story } from "@models";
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

/** A `means` phrase as the engine compares it: whitespace collapsed. */
const toPhrase = (value: unknown) => (typeof value === "string" ? value.replace(/\s+/g, " ").trim() : "");

/** The distinct phrases of `paths`' `means` conditions on `response`, in evaluation order, blanks left out. */
export const getMeaningPhrases = (paths: Path[]): string[] => {
  const phrases: string[] = [];
  paths.forEach((p) =>
    (p.data?.conditions ?? []).forEach((c) => {
      const phrase = toPhrase(c.value);
      if (c.variable === "response" && isMeansCondition(c) && phrase && !phrases.includes(phrase)) phrases.push(phrase);
    }),
  );
  return phrases;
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
