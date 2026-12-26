import { useCallback, useState } from "react";
import { t } from "@i18n";
import { Sound } from "@models";
import { selectSetLayout, useStore } from "@store";
import { getSoundDuration, LOADING_DELAY } from "@utils";

const SLOW_SOUND_SIZE = 1_000_000;

export type PickedSound = Pick<Sound, "file" | "data" | "duration">;

/** `reading` names a file slow enough to read to be worth showing, with the `target` it was picked for. */
export const useSoundPicker = <Target>() => {
  const setLayout = useStore(selectSetLayout);
  const [reading, setReading] = useState<{ file: string; target: Target } | null>(null);

  const pick = useCallback(
    async (target: Target): Promise<PickedSound | null> => {
      const { loadCount } = useStore.getState();
      let shown: { file: string; target: Target } | null = null;
      let timer: ReturnType<typeof setTimeout>;
      try {
        const picked = await window.menuAPI.selectSoundFile((file, size) => {
          shown = { file, target };
          if (size >= SLOW_SOUND_SIZE) setReading(shown);
          else timer = setTimeout(() => setReading(shown), LOADING_DELAY);
        });
        if (!picked) return null;
        if ("error" in picked) {
          setLayout({ errorMessage: t("sounds.cantRead", { file: picked.name, reason: picked.error }) });
          return null;
        }
        const duration = await getSoundDuration(picked.data);
        if (useStore.getState().loadCount !== loadCount) return null;
        if (duration === null) {
          setLayout({ errorMessage: t("sounds.cantPlay", { file: picked.name }) });
          return null;
        }
        return { file: picked.name, data: picked.data, duration };
      } finally {
        clearTimeout(timer);
        setReading((current) => (current === shown ? null : current));
      }
    },
    [setLayout],
  );

  return { pick, reading };
};
