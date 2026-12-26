import { useCallback } from "react";
import { t } from "@i18n";
import { Sound } from "@models";
import { selectSetLayout, useStore } from "@store";
import { getSoundDuration } from "@utils";

export type PickedSound = Pick<Sound, "file" | "data" | "duration">;

/**
 * Picks a sound file; null when none is picked, another story opens meanwhile, or it can't be
 * read or played, which it reports.
 */
export const useSoundPicker = (): (() => Promise<PickedSound | null>) => {
  const setLayout = useStore(selectSetLayout);
  return useCallback(async () => {
    const { loadCount } = useStore.getState();
    const picked = await window.menuAPI.selectSoundFile();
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
  }, [setLayout]);
};
