import { COMPARATOR, Condition, Path, Story } from "@models";

const isMeansCondition = (c: Condition) => c.comparator === COMPARATOR.MEANS && !c.choice;

export const usesMeaning = (story: Story): boolean =>
  story.paths.some((p) => (p.data?.conditions ?? []).some((c) => c.comparator === COMPARATOR.MEANS));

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
