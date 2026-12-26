/** The sound files a story can hold, by extension. */
export const SOUND_MIME_TYPES: Readonly<Record<string, string>> = {
  mp3: "audio/mpeg",
  m4a: "audio/mp4",
  ogg: "audio/ogg",
  wav: "audio/wav",
};

export const SOUND_EXTENSIONS = Object.keys(SOUND_MIME_TYPES);

export interface SoundFile {
  name: string;
  /** `data:audio/…;base64,…` */
  data: string;
}

export type SoundFileRead = SoundFile | { name: string; error: string };

/** Null when `fileName` isn't a sound file. */
export const toSoundFile = (fileName: string, base64: string): SoundFile | null => {
  const extension = fileName.slice(fileName.lastIndexOf(".") + 1).toLowerCase();
  if (!SOUND_EXTENSIONS.includes(extension)) return null;
  return { name: fileName, data: `data:${SOUND_MIME_TYPES[extension]};base64,${base64}` };
};

const SOUND_DATA = new RegExp(`^data:(?:${Object.values(SOUND_MIME_TYPES).join("|")});base64,`);

export const isSoundData = (data: unknown): data is string => typeof data === "string" && SOUND_DATA.test(data);

export const getSoundBytes = (data: unknown): number => {
  if (!isSoundData(data)) return 0;
  const base64 = data.length - data.indexOf(",") - 1;
  const padding = data.endsWith("==") ? 2 : data.endsWith("=") ? 1 : 0;
  return (base64 * 3) / 4 - padding;
};
