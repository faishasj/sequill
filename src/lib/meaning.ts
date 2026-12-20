export interface MeaningModel {
  /**
   * The word pieces of `text`, by id, as the model reads them: a static model drops unknown pieces,
   * a transformer keeps them as `[UNK]` and adds `[CLS]` and `[SEP]` around them.
   */
  tokenize: (text: string) => number[];
  /** A unit vector for `text`, or all zeros when a static model knows no word in it. */
  embed: (text: string) => Float32Array;
  /** Cosine similarity of `reply` to each phrase, from -1 to 1. */
  similarity: (reply: string, phrases: string[]) => number[];
  /**
   * Embeds the texts it hasn't yet, one per task so the page stays responsive, then calls `done`.
   * A static model is fast enough to call it at once; so is a transformer that has them all.
   */
  warm: (texts: string[], done: () => void) => void;
}

/**
 * Read the model formats documented in scripts/build-meaning-model.mjs. Uses uncased BERT WordPiece and
 * caches vectors by text. Embedded via `.toString()`; no external references.
 */
export const createMeaningModel = (data: Uint8Array): MeaningModel => {
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  const magic = data.byteLength < 12 ? "" : String.fromCharCode(data[0], data[1], data[2], data[3]);
  if (magic !== "SQM1" && magic !== "SQT1") throw new Error("Not a meaning model");
  const cutShort = () => new Error("Meaning model is cut short");

  /** `count` float32s from `at`, copied, since `at` needn't be aligned. */
  const floats = (at: number, count: number) => {
    if (at + count * 4 > data.byteLength) throw cutShort();
    const result = new Float32Array(count);
    for (let i = 0; i < count; i++) result[i] = view.getFloat32(at + i * 4, true);
    return result;
  };
  const readVocab = (at: number) => new TextDecoder().decode(data.subarray(at)).split("\n");

  let tokens: string[];
  let dims = 0;
  let staticScales: Float32Array | null = null;
  let staticValues: Int8Array | null = null;
  type Matrix = { rows: number; cols: number; scales: Float32Array; values: Int8Array; bias: Float32Array | null };
  type Layer = {
    query: Matrix;
    key: Matrix;
    value: Matrix;
    attentionOut: Matrix;
    attentionNorm: [Float32Array, Float32Array];
    up: Matrix;
    down: Matrix;
    outputNorm: [Float32Array, Float32Array];
  };
  let config: { hidden: number; heads: number; layers: number; intermediate: number; maxTokens: number; eps: number; output: number } = null;
  let word: Matrix = null;
  let position: Float32Array = null;
  let tokenType: Float32Array = null;
  let embeddingNorm: [Float32Array, Float32Array] = null;
  const layers: Layer[] = [];
  let dense: Matrix = null;

  if (magic === "SQM1") {
    const rows = view.getUint32(4, true);
    dims = view.getUint32(8, true);
    const valuesAt = 12 + rows * 4;
    const vocabAt = valuesAt + rows * dims;
    if (vocabAt > data.byteLength) throw cutShort();
    staticScales = floats(12, rows);
    staticValues = new Int8Array(data.buffer, data.byteOffset + valuesAt, rows * dims);
    tokens = readVocab(vocabAt);
    if (tokens.length !== rows) throw new Error("Meaning model's vocabulary doesn't fit its rows");
  } else {
    const headerLength = view.getUint32(4, true);
    if (8 + headerLength > data.byteLength) throw cutShort();
    const header = JSON.parse(new TextDecoder().decode(data.subarray(8, 8 + headerLength)));
    const dataAt = 8 + headerLength;
    const tensors: Record<string, { type: string; shape: number[]; offset: number; scales?: number }> = header.tensors;
    config = header.config;
    const vector = (name: string) => {
      const tensor = tensors[name];
      if (!tensor || tensor.type !== "float32") throw new Error("Meaning model has no " + name);
      return floats(dataAt + tensor.offset, tensor.shape.reduce((a, b) => a * b, 1));
    };
    const matrix = (name: string, biasName: string | null): Matrix => {
      const tensor = tensors[name];
      if (!tensor || tensor.type !== "int8" || tensor.shape.length !== 2) throw new Error("Meaning model has no " + name);
      const rows = tensor.shape[0];
      const cols = tensor.shape[1];
      if (dataAt + tensor.offset + rows * cols > data.byteLength) throw cutShort();
      return {
        rows,
        cols,
        scales: floats(dataAt + tensor.scales, rows),
        values: new Int8Array(data.buffer, data.byteOffset + dataAt + tensor.offset, rows * cols),
        bias: biasName ? vector(biasName) : null,
      };
    };
    word = matrix("word", null);
    position = vector("position");
    tokenType = vector("tokenType");
    embeddingNorm = [vector("normWeight"), vector("normBias")];
    for (let l = 0; l < config.layers; l++) {
      const p = l + ".";
      layers.push({
        query: matrix(p + "query", p + "queryBias"),
        key: matrix(p + "key", p + "keyBias"),
        value: matrix(p + "value", p + "valueBias"),
        attentionOut: matrix(p + "attentionOut", p + "attentionOutBias"),
        attentionNorm: [vector(p + "attentionNormWeight"), vector(p + "attentionNormBias")],
        up: matrix(p + "up", p + "upBias"),
        down: matrix(p + "down", p + "downBias"),
        outputNorm: [vector(p + "outputNormWeight"), vector(p + "outputNormBias")],
      });
    }
    dense = matrix("dense", null);
    dims = config.output;
    tokens = readVocab(dataAt + header.vocab);
    if (tokens.length !== word.rows) throw new Error("Meaning model's vocabulary doesn't fit its rows");
  }

  const ids = new Map<string, number>();
  tokens.forEach((token, id) => ids.set(token, id));
  const unknown = ids.has("[UNK]") ? ids.get("[UNK]") : -1;

  const punctuation = new RegExp("^\\p{P}$", "u");
  const control = new RegExp("^\\p{C}$", "u");
  const space = new RegExp("^[\\s\\p{Zs}]$", "u");
  const marks = new RegExp("\\p{Mn}", "gu");

  const isPunctuation = (c: string) => {
    const cp = c.codePointAt(0);
    return (cp >= 33 && cp <= 47) || (cp >= 58 && cp <= 64) || (cp >= 91 && cp <= 96) || (cp >= 123 && cp <= 126) || punctuation.test(c);
  };
  const isCjk = (cp: number) =>
    (cp >= 0x4e00 && cp <= 0x9fff) ||
    (cp >= 0x3400 && cp <= 0x4dbf) ||
    (cp >= 0x20000 && cp <= 0x2a6df) ||
    (cp >= 0x2a700 && cp <= 0x2b73f) ||
    (cp >= 0x2b740 && cp <= 0x2b81f) ||
    (cp >= 0x2b820 && cp <= 0x2ceaf) ||
    (cp >= 0xf900 && cp <= 0xfaff) ||
    (cp >= 0x2f800 && cp <= 0x2fa1f);

  /** Words and punctuation, lowercased without accents; CJK characters stand alone. */
  const words = (text: string): string[] => {
    let cleaned = "";
    Array.from(text).forEach((c) => {
      const cp = c.codePointAt(0);
      if (c === "\t" || c === "\n" || c === "\r" || space.test(c)) cleaned += " ";
      else if (cp === 0 || cp === 0xfffd || control.test(c)) return;
      else if (isCjk(cp)) cleaned += " " + c + " ";
      else cleaned += c;
    });
    const normalized = cleaned.toLowerCase().normalize("NFD").replace(marks, "");
    const result: string[] = [];
    normalized.split(" ").forEach((chunk) => {
      let word = "";
      Array.from(chunk).forEach((c) => {
        if (isPunctuation(c)) {
          if (word) result.push(word);
          word = "";
          result.push(c);
        } else word += c;
      });
      if (word) result.push(word);
    });
    return result;
  };

  /** WordPiece: the longest known prefix, then `##` pieces; a word with an unknown part is unknown. */
  const pieces = (word: string): number[] => {
    const chars = Array.from(word);
    if (chars.length > 100) return [unknown];
    const found: number[] = [];
    let start = 0;
    while (start < chars.length) {
      let end = chars.length;
      let id = -1;
      while (start < end) {
        const piece = (start > 0 ? "##" : "") + chars.slice(start, end).join("");
        if (ids.has(piece)) {
          id = ids.get(piece);
          break;
        }
        end -= 1;
      }
      if (id < 0) return [unknown];
      found.push(id);
      start = end;
    }
    return found;
  };

  const tokenize = (text: string): number[] => {
    const found: number[] = [];
    words(text).forEach((w) =>
      pieces(w).forEach((id) => {
        if (!staticValues || id !== unknown) found.push(id);
      }),
    );
    if (staticValues) return found;
    return [ids.get("[CLS]")].concat(found.slice(0, config.maxTokens - 2), [ids.get("[SEP]")]);
  };

  const normalize = (vector: Float32Array) => {
    let norm = 0;
    for (let d = 0; d < vector.length; d++) norm += vector[d] * vector[d];
    norm = Math.sqrt(norm);
    if (norm) for (let d = 0; d < vector.length; d++) vector[d] /= norm;
    return vector;
  };

  const embedStatic = (text: string): Float32Array => {
    const vector = new Float32Array(dims);
    tokenize(text).forEach((id) => {
      const scale = staticScales[id];
      for (let d = 0; d < dims; d++) vector[d] += staticValues[id * dims + d] * scale;
    });
    return normalize(vector);
  };

  /** `x` (`count` rows of `m.cols`) times `m` transposed, plus its bias. */
  const multiply = (x: Float32Array, count: number, m: Matrix) => {
    const out = new Float32Array(count * m.rows);
    const cols = m.cols;
    const values = m.values;
    for (let t = 0; t < count; t++) {
      const from = t * cols;
      for (let r = 0; r < m.rows; r++) {
        const at = r * cols;
        let sum = 0;
        for (let k = 0; k < cols; k++) sum += x[from + k] * values[at + k];
        out[t * m.rows + r] = sum * m.scales[r] + (m.bias ? m.bias[r] : 0);
      }
    }
    return out;
  };

  /** Layer norm over each of `count` rows of `x`, in place. */
  const layerNorm = (x: Float32Array, count: number, norm: [Float32Array, Float32Array]) => {
    const size = config.hidden;
    for (let t = 0; t < count; t++) {
      const from = t * size;
      let mean = 0;
      for (let i = 0; i < size; i++) mean += x[from + i];
      mean /= size;
      let variance = 0;
      for (let i = 0; i < size; i++) variance += (x[from + i] - mean) * (x[from + i] - mean);
      const scale = 1 / Math.sqrt(variance / size + config.eps);
      for (let i = 0; i < size; i++) x[from + i] = (x[from + i] - mean) * scale * norm[0][i] + norm[1][i];
    }
  };

  /** The error function, to within 1.5e-7 (Abramowitz and Stegun 7.1.26), for GELU. */
  const erf = (v: number) => {
    const sign = v < 0 ? -1 : 1;
    const a = Math.abs(v);
    const t = 1 / (1 + 0.3275911 * a);
    const poly = ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t;
    return sign * (1 - poly * Math.exp(-a * a));
  };

  const embedTransformer = (text: string): Float32Array => {
    const input = tokenize(text);
    const count = input.length;
    const size = config.hidden;
    const headSize = size / config.heads;
    const x = new Float32Array(count * size);
    for (let t = 0; t < count; t++) {
      const id = input[t];
      for (let i = 0; i < size; i++) {
        x[t * size + i] = word.values[id * size + i] * word.scales[id] + position[t * size + i] + tokenType[i];
      }
    }
    layerNorm(x, count, embeddingNorm);

    const scores = new Float32Array(count);
    const scale = 1 / Math.sqrt(headSize);
    layers.forEach((layer) => {
      const q = multiply(x, count, layer.query);
      const k = multiply(x, count, layer.key);
      const v = multiply(x, count, layer.value);
      const context = new Float32Array(count * size);
      for (let h = 0; h < config.heads; h++) {
        const head = h * headSize;
        for (let i = 0; i < count; i++) {
          let max = -Infinity;
          for (let j = 0; j < count; j++) {
            let dot = 0;
            for (let d = 0; d < headSize; d++) dot += q[i * size + head + d] * k[j * size + head + d];
            scores[j] = dot * scale;
            if (scores[j] > max) max = scores[j];
          }
          let total = 0;
          for (let j = 0; j < count; j++) {
            scores[j] = Math.exp(scores[j] - max);
            total += scores[j];
          }
          for (let j = 0; j < count; j++) {
            const weight = scores[j] / total;
            for (let d = 0; d < headSize; d++) context[i * size + head + d] += weight * v[j * size + head + d];
          }
        }
      }
      const attended = multiply(context, count, layer.attentionOut);
      for (let i = 0; i < x.length; i++) x[i] += attended[i];
      layerNorm(x, count, layer.attentionNorm);
      const up = multiply(x, count, layer.up);
      for (let i = 0; i < up.length; i++) up[i] = 0.5 * up[i] * (1 + erf(up[i] / Math.SQRT2));
      const down = multiply(up, count, layer.down);
      for (let i = 0; i < x.length; i++) x[i] += down[i];
      layerNorm(x, count, layer.outputNorm);
    });

    const pooled = new Float32Array(size);
    for (let t = 0; t < count; t++) for (let i = 0; i < size; i++) pooled[i] += x[t * size + i] / count;
    return normalize(multiply(pooled, 1, dense));
  };

  const embed = staticValues ? embedStatic : embedTransformer;

  // Transformers cache replies too; clear the cache past 2000 texts.
  const cache = new Map<string, Float32Array>();
  const cached = (text: string) => {
    if (!cache.has(text)) {
      if (cache.size >= 2000) cache.clear();
      cache.set(text, embed(text));
    }
    return cache.get(text);
  };

  // Prioritise the latest warm request; notify each caller when all its texts are cached.
  let queue: string[] = [];
  let waiters: { texts: string[]; done: () => void }[] = [];
  let pumping = false;
  const missing = (texts: string[]) => texts.filter((text, i) => !cache.has(text) && texts.indexOf(text) === i);
  const pump = () => {
    if (queue.length) cached(queue.shift());
    const ready = waiters.filter((w) => !missing(w.texts).length);
    waiters = waiters.filter((w) => ready.indexOf(w) < 0);
    // Texts a cleared cache dropped go back in the queue.
    waiters.forEach((w) => missing(w.texts).forEach((text) => queue.indexOf(text) < 0 && queue.push(text)));
    pumping = queue.length > 0;
    if (pumping) setTimeout(pump, 0);
    ready.forEach((w) => w.done());
  };

  return {
    tokenize,
    embed,
    similarity: (reply, phrases) => {
      const a = staticValues ? embed(reply) : cached(reply);
      return phrases.map((phrase) => {
        const b = cached(phrase);
        let dot = 0;
        for (let d = 0; d < dims; d++) dot += a[d] * b[d];
        return dot;
      });
    },
    warm: (texts, done) => {
      const waiting = staticValues ? [] : missing(texts);
      if (!waiting.length) {
        done();
        return;
      }
      queue = waiting.concat(queue.filter((text) => waiting.indexOf(text) < 0));
      waiters.push({ texts, done });
      if (!pumping) {
        pumping = true;
        setTimeout(pump, 0);
      }
    },
  };
};

/** The bytes of a model sent as base64 (exports embed it so). Embedded with `.toString()`. */
export const decodeMeaningModel = (base64: string): Uint8Array => {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
};

/** `bytes` as base64, as exports embed the model. */
export const encodeMeaningModel = (bytes: Uint8Array): string => {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode.apply(null, Array.from(bytes.subarray(i, i + 0x8000)));
  }
  return btoa(binary);
};
