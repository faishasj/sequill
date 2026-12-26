import { createMeaningModel, encodeMeaningModel, MeaningModel } from "../lib/meaning";
import { getMeaningModelInfo } from "../meaning-models";

export interface LoadedMeaningModel {
  bytes: Uint8Array;
  base64: () => string;
  model: MeaningModel;
}

const loaded = new Map<string, Promise<LoadedMeaningModel | null>>();
const bytesRead = new Map<string, number>();
const listeners = new Set<() => void>();

/** How much of a model has been read; 0 on desktop, which doesn't report it. */
export const getMeaningBytesRead = (id: string): number => bytesRead.get(id) ?? 0;

export const onMeaningBytesRead = (listener: () => void): (() => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

/** Cache successful model reads; retry failures, since web loads them over the network. */
export const loadMeaningModel = (id?: string): Promise<LoadedMeaningModel | null> => {
  const info = getMeaningModelInfo(id);
  if (!loaded.has(info.id)) {
    const setBytesRead = (bytes: number) => {
      bytesRead.set(info.id, bytes);
      listeners.forEach((listener) => listener());
    };
    setBytesRead(0);
    const loading: Promise<LoadedMeaningModel | null> = window.menuAPI
      .readMeaningModel(info.id, setBytesRead)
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
