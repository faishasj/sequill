import { createMeaningModel, encodeMeaningModel, MeaningModel } from "../lib/meaning";
import { getMeaningModelInfo } from "../meaning-models";

export interface LoadedMeaningModel {
  bytes: Uint8Array;
  base64: () => string;
  model: MeaningModel;
}

const loaded = new Map<string, Promise<LoadedMeaningModel | null>>();

/** Cache successful model reads; retry failures, since web loads them over the network. */
export const loadMeaningModel = (id?: string): Promise<LoadedMeaningModel | null> => {
  const info = getMeaningModelInfo(id);
  if (!loaded.has(info.id)) {
    const loading: Promise<LoadedMeaningModel | null> = window.menuAPI
      .readMeaningModel(info.id)
      .then((bytes): LoadedMeaningModel | null => {
        if (!bytes) return null;
        let base64: string | undefined;
        return {
          bytes,
          base64: () => (base64 ??= encodeMeaningModel(bytes)),
          model: createMeaningModel(bytes),
        };
      })
      .catch((): null => null)
      .then((model) => {
        if (!model && loaded.get(info.id) === loading) loaded.delete(info.id);
        return model;
      });
    loaded.set(info.id, loading);
  }
  return loaded.get(info.id);
};
