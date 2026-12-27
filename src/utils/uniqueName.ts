export const getBaseName = (file: string): string => file.replace(/\.[^.]*$/, "").trim();

export const getUniqueName = (base: string, taken: string[], separator = " "): string => {
  const names = new Set(taken);
  let name = base;
  for (let n = 2; names.has(name); n++) name = `${base}${separator}${n}`;
  return name;
};
