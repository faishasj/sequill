/**
 * Chromium refuses IndexedDB values over 127 MiB, not counting Blobs, and a string can take two bytes a
 * character.
 */
export const MAX_STORED_STRING = 60 * 1024 * 1024;

export type StoredText = string | Blob;

export const toStoredText = (text: string): StoredText =>
  text.length > MAX_STORED_STRING ? new Blob([text]) : text;

export const readStoredText = async (stored: unknown): Promise<string | null> => {
  if (typeof stored === "string") return stored;
  return stored instanceof Blob ? stored.text() : null;
};
