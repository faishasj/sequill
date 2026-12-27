export const filterByName = <T extends { name: string }>(items: T[], filter: string): T[] => {
  const text = filter.trim().toLowerCase();
  return text ? items.filter(({ name }) => name.toLowerCase().includes(text)) : items;
};
