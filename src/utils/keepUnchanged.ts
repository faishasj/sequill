import { shallow } from "zustand/shallow";

const isUnchanged = <T extends object>(before: T, after: T): boolean => {
  const keys = Object.keys(after) as (keyof T)[];
  return keys.length === Object.keys(before).length && keys.every((key) => key in before && shallow(before[key], after[key]));
};

/** `next`, reusing the previous item for each that hasn't changed and the previous list if none has. */
export const keepUnchanged = <T extends { id: string }>(previous: T[], next: T[]): T[] => {
  const byId = new Map(previous.map((item) => [item.id, item]));
  const items = next.map((item) => {
    const before = byId.get(item.id);
    return before && isUnchanged(before, item) ? before : item;
  });
  return shallow(previous, items) ? previous : items;
};
