export interface Sound {
  id: string;
  /** Unique in the story; scripts play a sound by its name. */
  name: string;
  file: string;
  /** `data:audio/…;base64,…` */
  data: string;
  /** In seconds. */
  duration: number;
  /** In percent; absent for 100. */
  volume?: number;
}

export const DEFAULT_SOUND_VOLUME = 100;
export const MAX_SOUND_VOLUME = 200;

export const LARGE_SOUND_BYTES = 5_000_000;
export const LARGE_SOUNDS_BYTES = 20_000_000;

export const getSoundVolume = ({ volume }: Pick<Sound, "volume">): number =>
  typeof volume === "number" && volume >= 0 && volume <= MAX_SOUND_VOLUME ? volume : DEFAULT_SOUND_VOLUME;
