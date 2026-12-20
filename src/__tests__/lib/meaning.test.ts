import { createMeaningModel, decodeMeaningModel, encodeMeaningModel } from "../../lib/meaning";
import { meaningModel, readMeaningModel, transformerModel } from "../fixtures/meaning";
import referenceJson from "../fixtures/meaning-reference.json";

// mdbr-leaf-mt's unit vectors for a few texts, from ONNX Runtime with the full-precision model.
const reference: Record<string, number[]> = referenceJson;

describe("createMeaningModel", () => {
  it("rejects data that isn't a model", () => {
    expect(() => createMeaningModel(new Uint8Array([1, 2, 3]))).toThrow("Not a meaning model");
    expect(() => createMeaningModel(readMeaningModel().subarray(0, 1000))).toThrow("cut short");
  });

  // Ids from model2vec's own tokenizer for potion-base-8M, unknown pieces dropped.
  it.each<[string, number[]]>([
    ["Grab the lamp!", [5729, 1002, 9443, 5]],
    ["Café über-cool", [6674, 18175, 17, 3664]],
    ["don't", [1129, 11, 62]],
    ["naïve résumé", [14749, 12752]],
    ["你好 world", [1094]],
    ["emoji 🙂 here", [6867, 28153, 1078, 1188]],
    [" tabs\tand\nlines", [20634, 1021, 1004, 2216]],
    ["xyzzyplugh", [66, 1106, 27759, 23765, 7959]],
    ["a".repeat(120), []],
  ])("splits %j like the model's tokenizer", (text, ids) => {
    expect(meaningModel().tokenize(text)).toEqual(ids);
  });

  // Cosine similarities from model2vec with the full-precision model; int8 stays within 0.01.
  it.each<[string, string, number]>([
    ["grab the lamp", "take the lantern", 0.5158],
    ["grab the lamp", "light the lantern", 0.5426],
    ["head north", "go north", 0.6694],
    ["dance", "open the door", 0.1012],
    ["yeah", "yes", 0.5023],
  ])("scores %j against %j as model2vec does", (reply, phrase, score) => {
    expect(meaningModel().similarity(reply, [phrase])[0]).toBeCloseTo(score, 2);
  });

  it("embeds unit vectors, and zeros when no word is known", () => {
    const v = meaningModel().embed("take the lantern");
    expect(Math.hypot(...v)).toBeCloseTo(1, 5);
    expect(meaningModel().embed("🙂 你好").every((x) => x === 0)).toBe(true);
    expect(meaningModel().similarity("🙂", ["yes"])).toEqual([0]);
  });

  it("scores a reply against each phrase in order", () => {
    const [north, lantern] = meaningModel().similarity("walk northwards", ["go north", "take the lantern"]);
    expect(north).toBeGreaterThan(lantern);
  });

  it("encodes and decodes base64", () => {
    const bytes = readMeaningModel();
    const base64 = encodeMeaningModel(bytes);
    expect(base64).toBe(Buffer.from(bytes).toString("base64"));
    expect(decodeMeaningModel(base64)).toEqual(bytes);
  });
});

describe("createMeaningModel with a transformer", () => {
  it("rejects a model that's cut short", () => {
    const bytes = readMeaningModel("mdbr-leaf-mt.bin");
    expect(() => createMeaningModel(bytes.subarray(0, 1000))).toThrow("cut short");
    expect(() => createMeaningModel(bytes.subarray(0, 5_000_000))).toThrow("cut short");
  });

  // Ids from the model's own tokenizer (Hugging Face tokenizers), [UNK] (100) kept.
  it.each<[string, number[]]>([
    ["Grab the lamp!", [101, 6723, 1996, 10437, 999, 102]],
    ["don't", [101, 2123, 1005, 1056, 102]],
    ["xyzzyplugh", [101, 1060, 2100, 28753, 24759, 8953, 102]],
    ["emoji 🙂 here", [101, 7861, 29147, 2072, 100, 2182, 102]],
    ["你好 world", [101, 100, 100, 2088, 102]],
    [" tabs\tand\nlines", [101, 21628, 2015, 1998, 3210, 102]],
  ])("splits %j like the model's tokenizer", (text, ids) => {
    expect(transformerModel().tokenize(text)).toEqual(ids);
  });

  it("keeps at most 512 tokens", () => {
    const ids = transformerModel().tokenize("lamp ".repeat(600));
    expect(ids).toHaveLength(512);
    expect(ids[511]).toBe(102);
  });

  // Unit vectors from ONNX Runtime with the full-precision model; int8 weights stay within 0.002.
  it.each(Object.keys(reference))("embeds %j as the full-precision model does", (text) => {
    const v = transformerModel().embed(text);
    expect(v).toHaveLength(1024);
    let dot = 0;
    reference[text].forEach((x, i) => (dot += x * v[i]));
    expect(dot).toBeGreaterThan(0.998);
  });

  it("scores a reply against each phrase in order", () => {
    const [lantern, refusal] = transformerModel().similarity("grab the lamp", ["take the lantern", "absolutely not"]);
    expect(lantern).toBeCloseTo(0.8042, 2);
    expect(refusal).toBeCloseTo(0.5119, 2);
  });

  it("warms texts one per task, then calls back", () => {
    jest.useFakeTimers();
    try {
      const model = createMeaningModel(readMeaningModel("mdbr-leaf-mt.bin"));
      const done = jest.fn();
      model.warm(["open the door", "knock", "open the door"], done);
      expect(done).not.toHaveBeenCalled();
      jest.runOnlyPendingTimers();
      expect(done).not.toHaveBeenCalled();
      jest.runOnlyPendingTimers();
      expect(done).toHaveBeenCalledTimes(1);
      const again = jest.fn();
      model.warm(["knock"], again);
      expect(again).toHaveBeenCalledTimes(1);
    } finally {
      jest.useRealTimers();
    }
  });

  it("shares one queue, the latest texts first, and calls each caller back once its texts are in", () => {
    jest.useFakeTimers();
    try {
      const model = createMeaningModel(readMeaningModel("mdbr-leaf-mt.bin"));
      const order: string[] = [];
      model.warm(["go north", "go south"], () => order.push("phrases"));
      model.warm(["head north", "go north"], () => order.push("reply"));
      jest.runOnlyPendingTimers();
      jest.runOnlyPendingTimers();
      expect(order).toEqual(["reply"]);
      jest.runOnlyPendingTimers();
      expect(order).toEqual(["reply", "phrases"]);
    } finally {
      jest.useRealTimers();
    }
  });

  it("warms a static model at once", () => {
    const done = jest.fn();
    meaningModel().warm(["open the door"], done);
    expect(done).toHaveBeenCalledTimes(1);
  });
});
