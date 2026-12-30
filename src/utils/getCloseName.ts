/** Edits between two words: characters added, removed, replaced or swapped with the next. */
const getEditDistance = (a: string, b: string): number => {
  const rows = Array.from({ length: a.length + 1 }, (_, i) => Array.from({ length: b.length + 1 }, (_, j) => i || j));
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      rows[i][j] = Math.min(rows[i - 1][j] + 1, rows[i][j - 1] + 1, rows[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        rows[i][j] = Math.min(rows[i][j], rows[i - 2][j - 2] + 1);
      }
    }
  }
  return rows[a.length][b.length];
};

const getAllowedEdits = (name: string) => (name.length < 3 ? 0 : name.length < 6 ? 1 : 2);

/** The name most like a misspelt `name`, ignoring case, or null when none is close. */
export const getCloseName = (name: string, names: Iterable<string>): string | null => {
  const word = name.toLowerCase();
  const allowed = getAllowedEdits(name);
  let closest: string | null = null;
  let fewest = allowed + 1;
  for (const candidate of names) {
    if (Math.abs(candidate.length - name.length) > allowed) continue;
    const edits = getEditDistance(word, candidate.toLowerCase());
    if (edits < fewest) [closest, fewest] = [candidate, edits];
  }
  return closest;
};
