/** Where an arrow key moves to in a row-first grid, staying put at its edges; null for any other key. */
export const getGridIndex = (key: string, index: number, count: number, columns: number): number | null => {
  const steps: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -columns, ArrowDown: columns };
  if (!Object.hasOwn(steps, key)) return null;
  const next = index + steps[key];
  return next >= 0 && next < count ? next : index;
};
