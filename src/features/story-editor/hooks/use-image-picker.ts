import { useCallback } from "react";
import { useStore } from "@store";
import type { ImageFile } from "../../../image-files";

export const useImagePicker = () =>
  useCallback(async (): Promise<ImageFile | null> => {
    const { loadCount } = useStore.getState();
    const file = await window.menuAPI.selectImageFile();
    return useStore.getState().loadCount === loadCount ? file : null;
  }, []);
