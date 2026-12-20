/**
 * Builds the meaning models that match typed replies by meaning (`src/lib/meaning.ts`), each from
 * a pinned Hugging Face revision, and writes them to assets/models. The output is committed, so
 * this only reruns when a model changes:
 *
 *   node scripts/build-meaning-model.mjs                    # every model
 *   node scripts/build-meaning-model.mjs mdbr-leaf-mt       # one
 *
 * potion-base-8M (static, Model2Vec) is written as "SQM1", little-endian: rows (uint32), dims
 * (uint32), a float32 scale per row, the rows as int8 (each value × its row's scale), then the
 * vocabulary as UTF-8, one token per line in id order.
 *
 * mdbr-leaf-mt (a 6-layer BERT encoder, mean pooling, then a dense layer) is written as "SQT1":
 * the JSON header's length (uint32), the header (`config`; `tensors`, each with its `type`,
 * `shape` and byte `offset` from the start of the data, plus `scales` for int8 ones; and `vocab`,
 * the vocabulary's offset), the data, then the vocabulary as in SQM1. Matrices are int8 with a float32 scale per row (an output of a
 * linear layer); biases, norms, and position and token type embeddings stay float32.
 *
 * Both need the uncased BERT WordPiece vocabulary `meaning.ts` reimplements. Needs network access
 * to huggingface.co.
 */

import { mkdirSync, writeFileSync } from "fs";
import { dirname, join } from "path";
import { fileURLToPath } from "url";

const OUT_DIR = join(dirname(fileURLToPath(import.meta.url)), "..", "assets", "models");

const download = async (repo, revision, file) => {
  const url = `https://huggingface.co/${repo}/resolve/${revision}/${file}`;
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
  return Buffer.from(await response.arrayBuffer());
};

const readSafetensors = (buffer) => {
  const headerLength = Number(buffer.readBigUInt64LE(0));
  const header = JSON.parse(buffer.subarray(8, 8 + headerLength).toString("utf8"));
  const tensors = {};
  for (const [name, entry] of Object.entries(header)) {
    if (name === "__metadata__") continue;
    const { dtype, shape, data_offsets: [start, end] } = entry;
    if (dtype !== "F32") throw new Error(`Unexpected ${name}: ${dtype}`);
    const bytes = buffer.subarray(8 + headerLength + start, 8 + headerLength + end);
    tensors[name] = { shape, data: new Float32Array(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)) };
  }
  return tensors;
};

/** Tokens by id; the tokenizer must be the uncased WordPiece the reader's code reimplements. */
const readVocab = (buffer, rows) => {
  const tokenizer = JSON.parse(buffer.toString("utf8"));
  const { model, normalizer, pre_tokenizer: preTokenizer } = tokenizer;
  if (model.type !== "WordPiece" || model.continuing_subword_prefix !== "##" || model.unk_token !== "[UNK]") {
    throw new Error("Unexpected tokenizer model");
  }
  if (normalizer.type !== "BertNormalizer" || !normalizer.lowercase || preTokenizer.type !== "BertPreTokenizer") {
    throw new Error("Unexpected tokenizer normalizer or pre-tokenizer");
  }
  const vocab = new Array(rows);
  for (const [token, id] of Object.entries(model.vocab)) {
    if (token.includes("\n")) throw new Error("A token holds a line break");
    vocab[id] = token;
  }
  if (vocab.length !== rows || vocab.some((t) => t === undefined)) throw new Error("Vocabulary doesn't fit the rows");
  return vocab;
};

const quantize = (data, rows, dims) => {
  const scales = new Float32Array(rows);
  const values = new Int8Array(rows * dims);
  for (let r = 0; r < rows; r++) {
    let max = 0;
    for (let d = 0; d < dims; d++) max = Math.max(max, Math.abs(data[r * dims + d]));
    const scale = max / 127;
    scales[r] = scale;
    for (let d = 0; d < dims; d++) values[r * dims + d] = scale ? Math.round(data[r * dims + d] / scale) : 0;
  }
  return { scales, values };
};

const bytesOf = (array) => Buffer.from(array.buffer, array.byteOffset, array.byteLength);

const buildPotion = async () => {
  const repo = "minishlab/potion-base-8M";
  const revision = "bf8b056651a2c21b8d2565580b8569da283cab23";
  const [weights, tokenizerJson] = await Promise.all([
    download(repo, revision, "model.safetensors"),
    download(repo, revision, "tokenizer.json"),
  ]);
  const { embeddings } = readSafetensors(weights);
  if (!embeddings || embeddings.shape.length !== 2) throw new Error("Unexpected embeddings");
  const [rows, dims] = embeddings.shape;
  const vocab = readVocab(tokenizerJson, rows);
  if (vocab[1] !== "[UNK]") throw new Error("[UNK] isn't id 1");
  const { scales, values } = quantize(embeddings.data, rows, dims);

  const header = Buffer.alloc(12);
  header.write("SQM1", 0, "ascii");
  header.writeUInt32LE(rows, 4);
  header.writeUInt32LE(dims, 8);
  const out = join(OUT_DIR, "potion-base-8M.bin");
  writeFileSync(out, Buffer.concat([header, bytesOf(scales), bytesOf(values), Buffer.from(vocab.join("\n"), "utf8")]));
  console.log(`Wrote ${out}: ${rows} tokens × ${dims} dimensions`);
};

const buildLeaf = async () => {
  const repo = "MongoDB/mdbr-leaf-mt";
  const revision = "1ed41b22ce166d66c24f88ebfc340e1f03adb20f";
  const [weights, denseWeights, configJson, poolingJson, denseJson, tokenizerJson] = await Promise.all([
    download(repo, revision, "model.safetensors"),
    download(repo, revision, "2_Dense/model.safetensors"),
    download(repo, revision, "config.json"),
    download(repo, revision, "1_Pooling/config.json"),
    download(repo, revision, "2_Dense/config.json"),
    download(repo, revision, "tokenizer.json"),
  ]);
  const config = JSON.parse(configJson.toString("utf8"));
  const pooling = JSON.parse(poolingJson.toString("utf8"));
  const denseConfig = JSON.parse(denseJson.toString("utf8"));
  if (config.model_type !== "bert" || config.hidden_act !== "gelu" || config.position_embedding_type !== "absolute") {
    throw new Error("Unexpected encoder");
  }
  if (!pooling.pooling_mode_mean_tokens || pooling.pooling_mode_cls_token) throw new Error("Unexpected pooling");
  if (denseConfig.bias || !denseConfig.activation_function.endsWith("Identity")) throw new Error("Unexpected dense layer");

  const tensors = { ...readSafetensors(weights), dense: readSafetensors(denseWeights)["linear.weight"] };
  const vocab = readVocab(tokenizerJson, config.vocab_size);
  if (vocab[0] !== "[PAD]" || vocab[100] !== "[UNK]" || vocab[101] !== "[CLS]" || vocab[102] !== "[SEP]") {
    throw new Error("Unexpected special tokens");
  }

  // The names `meaning.ts` reads, and the safetensors names they come from.
  const names = {
    word: "embeddings.word_embeddings.weight",
    position: "embeddings.position_embeddings.weight",
    tokenType: "embeddings.token_type_embeddings.weight",
    normWeight: "embeddings.LayerNorm.weight",
    normBias: "embeddings.LayerNorm.bias",
  };
  for (let l = 0; l < config.num_hidden_layers; l++) {
    const from = `encoder.layer.${l}.`;
    const parts = {
      query: "attention.self.query",
      key: "attention.self.key",
      value: "attention.self.value",
      attentionOut: "attention.output.dense",
      up: "intermediate.dense",
      down: "output.dense",
    };
    for (const [part, source] of Object.entries(parts)) {
      names[`${l}.${part}`] = `${from}${source}.weight`;
      names[`${l}.${part}Bias`] = `${from}${source}.bias`;
    }
    names[`${l}.attentionNormWeight`] = `${from}attention.output.LayerNorm.weight`;
    names[`${l}.attentionNormBias`] = `${from}attention.output.LayerNorm.bias`;
    names[`${l}.outputNormWeight`] = `${from}output.LayerNorm.weight`;
    names[`${l}.outputNormBias`] = `${from}output.LayerNorm.bias`;
  }
  names.dense = "dense";
  // Matrices that are multiplied (one row per output) or looked up by row go to int8.
  const quantized = (name) => name === "word" || name === "dense" || /^\d+\.(query|key|value|attentionOut|up|down)$/.test(name);

  const entries = {};
  const chunks = [];
  let offset = 0;
  const push = (array) => {
    const at = offset;
    chunks.push(bytesOf(array));
    offset += array.byteLength;
    return at;
  };
  for (const [name, source] of Object.entries(names)) {
    const tensor = tensors[source];
    if (!tensor) throw new Error(`Missing ${source}`);
    if (quantized(name)) {
      const [rows, dims] = tensor.shape;
      const { scales, values } = quantize(tensor.data, rows, dims);
      entries[name] = { type: "int8", shape: tensor.shape, scales: push(scales), offset: push(values) };
    } else {
      entries[name] = { type: "float32", shape: tensor.shape, offset: push(tensor.data) };
    }
  }
  const header = Buffer.from(
    JSON.stringify({
      config: {
        hidden: config.hidden_size,
        heads: config.num_attention_heads,
        layers: config.num_hidden_layers,
        intermediate: config.intermediate_size,
        maxTokens: config.max_position_embeddings,
        eps: config.layer_norm_eps,
        output: denseConfig.out_features,
      },
      tensors: entries,
      vocab: offset,
    }),
    "utf8",
  );
  const head = Buffer.alloc(8);
  head.write("SQT1", 0, "ascii");
  head.writeUInt32LE(header.length, 4);
  const vocabBytes = Buffer.from(vocab.join("\n"), "utf8");
  const out = join(OUT_DIR, "mdbr-leaf-mt.bin");
  writeFileSync(out, Buffer.concat([head, header, ...chunks, vocabBytes]));
  console.log(`Wrote ${out}: ${config.num_hidden_layers} layers, ${(offset / 1e6).toFixed(1)} MB of weights`);
};

const BUILDERS = { "potion-base-8M": buildPotion, "mdbr-leaf-mt": buildLeaf };
const picked = process.argv.slice(2);
for (const id of picked) if (!BUILDERS[id]) throw new Error(`Unknown model ${id}; known: ${Object.keys(BUILDERS).join(", ")}`);
mkdirSync(OUT_DIR, { recursive: true });
for (const id of picked.length ? picked : Object.keys(BUILDERS)) await BUILDERS[id]();
