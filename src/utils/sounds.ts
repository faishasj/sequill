import { getIntlLocale, t } from "@i18n";
import { DEFAULT_SOUND_VOLUME, getSoundVolume, Sound } from "@models";

export type SoundDraft = Required<Sound>;

export const toSoundDraft = (sound: Sound): SoundDraft => ({ ...sound, volume: getSoundVolume(sound) });

/** The sound to save, or why it can't be: names must be unique, as scripts play sounds by name. */
export const fromSoundDraft = (draft: SoundDraft, sounds: Sound[]): { sound: Sound } | { error: string } => {
  const name = draft.name.trim();
  if (!name) return { error: t("sounds.nameEmpty") };
  if (sounds.some((s) => s.id !== draft.id && s.name === name)) return { error: t("sounds.nameTaken") };
  return { sound: { ...draft, name, volume: draft.volume === DEFAULT_SOUND_VOLUME ? undefined : draft.volume } };
};

/** The file's name without its extension, numbered when another sound has it. */
export const getNewSoundName = (file: string, sounds: Pick<Sound, "name">[]): string => {
  const base = file.replace(/\.[^.]*$/, "").trim() || t("sounds.sound");
  const names = new Set(sounds.map((s) => s.name));
  let name = base;
  for (let n = 2; names.has(name); n++) name = `${base} ${n}`;
  return name;
};

export const formatDuration = (seconds: number): string => {
  const whole = Math.max(1, Math.round(seconds));
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
};

export const formatFileSize = (bytes: number): string => {
  const inMegabytes = bytes >= 1_000_000;
  const value = inMegabytes ? bytes / 1_000_000 : Math.max(1, bytes / 1000);
  return new Intl.NumberFormat(getIntlLocale(), {
    style: "unit",
    unit: inMegabytes ? "megabyte" : "kilobyte",
    maximumFractionDigits: inMegabytes && value < 10 ? 1 : 0,
  }).format(value);
};

/** The size of the same sound as a 128 kbps MP3. */
export const getMp3Bytes = (duration: number): number => duration * 16_000;

export const decodeSound = async (context: BaseAudioContext, data: string): Promise<AudioBuffer> => {
  const bytes = Uint8Array.from(atob(data.slice(data.indexOf(",") + 1)), (char) => char.charCodeAt(0));
  return context.decodeAudioData(bytes.buffer);
};

/** In seconds, or null when this browser can't play the file. */
export const getSoundDuration = async (data: string): Promise<number | null> => {
  try {
    return (await decodeSound(new OfflineAudioContext(1, 1, 44100), data)).duration;
  } catch {
    return null;
  }
};
