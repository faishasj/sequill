export const arrayBufferToString = (buffer: ArrayBuffer | string): string => {
  if (typeof buffer === "string") return buffer;
  return new TextDecoder().decode(buffer);
};
