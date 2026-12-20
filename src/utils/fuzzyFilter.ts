/** Higher is better: prefix > word prefix > substring > subsequence. Null means no match. */
export const fuzzyScore = (query: string, text: string): number | null => {
  const q = query.trim().toLowerCase();
  if (!q) return 0;
  const t = text.toLowerCase();

  const index = t.indexOf(q);
  if (index === 0) return 400 - t.length;
  if (index > 0) {
    const wordStart = /[\s:/(\-_[]/.test(t[index - 1]);
    return (wordStart ? 300 : 200) - index;
  }

  let from = 0;
  for (const char of q) {
    const found = t.indexOf(char, from);
    if (found === -1) return null;
    from = found + 1;
  }
  return 100 - from;
};

/** Items matching `query`, best first; ties keep their original order. */
export const fuzzyFilter = <T>(
  query: string,
  items: T[],
  textOf: (item: T) => string,
): T[] =>
  items
    .map((item, order) => ({ item, order, score: fuzzyScore(query, textOf(item)) }))
    .filter((entry): entry is { item: T; order: number; score: number } => entry.score !== null)
    .sort((a, b) => b.score - a.score || a.order - b.order)
    .map(({ item }) => item);
