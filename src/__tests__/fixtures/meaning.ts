import { readFileSync } from "fs";
import { join } from "path";
import { createEngine, Engine } from "../../lib/engine";
import { createMeaningModel, MeaningModel } from "../../lib/meaning";
import { createRuntimeScope } from "../../lib/runtime";

/** A meaning model the app ships, read from `assets/models`: the default static one unless `file` says. */
export const readMeaningModel = (file = "potion-base-8M.bin"): Uint8Array =>
  new Uint8Array(readFileSync(join(__dirname, "../../../assets/models", file)));

let model: MeaningModel | null = null;
let transformer: MeaningModel | null = null;

export const meaningModel = (): MeaningModel => {
  if (!model) model = createMeaningModel(readMeaningModel());
  return model;
};

export const transformerModel = (): MeaningModel => {
  if (!transformer) transformer = createMeaningModel(readMeaningModel("mdbr-leaf-mt.bin"));
  return transformer;
};

export const meaningEngine = (): Engine =>
  createEngine(createRuntimeScope({ similarity: (reply, phrases) => meaningModel().similarity(reply, phrases) }));

export const transformerEngine = (): Engine =>
  createEngine(createRuntimeScope({ similarity: (reply, phrases) => transformerModel().similarity(reply, phrases) }));

/**
 * An engine whose meaning scores come from `scores[reply][phrase]` (0 when absent), recording
 * each call in `calls`.
 */
export const scoredEngine = (scores: Record<string, Record<string, number>>) => {
  const calls: [string, string[]][] = [];
  const eng = createEngine(
    createRuntimeScope({
      similarity: (reply, phrases) => {
        calls.push([reply, phrases]);
        return phrases.map((p) => scores[reply]?.[p] ?? 0);
      },
    }),
  );
  return { engine: eng, calls };
};
