/**
 * The ids from `anchor` to `target` inclusive, in list order. Just `[target]` when
 * `anchor` is null or either id is missing from `ids`.
 */
export const getRangeSelection = (
  ids: readonly string[],
  anchor: string | null,
  target: string,
): string[] => {
  const from = anchor === null ? -1 : ids.indexOf(anchor);
  const to = ids.indexOf(target);
  if (from === -1 || to === -1) return [target];
  return ids.slice(Math.min(from, to), Math.max(from, to) + 1);
};
