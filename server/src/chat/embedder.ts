import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const MODEL = 'Xenova/all-MiniLM-L6-v2';
const HASH_DIM = 512;

type Extractor = (
  input: string | string[],
  opts: { pooling: 'mean'; normalize: boolean },
) => Promise<{ data: Float32Array; dims: number[] }>;

let extractorPromise: Promise<Extractor | null> | null = null;
let activeId = 'unloaded';

/** Lazily loads the local ONNX model. Falls back to hashed n-gram vectors if it cannot be loaded. */
function load(): Promise<Extractor | null> {
  extractorPromise ??= (async () => {
    if (process.env.EMBEDDER === 'hash') {
      activeId = 'hash-ngram-512';
      return null;
    }
    try {
      const { pipeline, env } = await import('@huggingface/transformers');
      env.cacheDir = path.join(here, '..', '..', '.cache', 'models');
      const ex = (await pipeline('feature-extraction', MODEL, { dtype: 'q8' })) as unknown as Extractor;
      activeId = MODEL;
      return ex;
    } catch (err) {
      console.warn(`[embedder] could not load ${MODEL} (${(err as Error).message}); using hashed n-gram fallback`);
      activeId = 'hash-ngram-512';
      return null;
    }
  })();
  return extractorPromise;
}

/** Identifier of the embedder in use; stored beside cached vectors so stale caches are detected. */
export async function embedderId(): Promise<string> {
  await load();
  return activeId;
}

function hashEmbed(text: string): Float32Array {
  const v = new Float32Array(HASH_DIM);
  const words = text.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(Boolean);
  const add = (token: string, w: number) => {
    let h = 2166136261;
    for (let i = 0; i < token.length; i++) h = Math.imul(h ^ token.charCodeAt(i), 16777619);
    v[(h >>> 0) % HASH_DIM] += (h & 0x80000000 ? -1 : 1) * w;
  };
  for (const w of words) {
    add('w:' + w, 1);
    const p = `^${w}$`;
    for (let i = 0; i + 3 <= p.length; i++) add('c:' + p.slice(i, i + 3), 0.4);
  }
  return normalize(v);
}

function normalize(v: Float32Array): Float32Array {
  let n = 0;
  for (const x of v) n += x * x;
  n = Math.sqrt(n) || 1;
  for (let i = 0; i < v.length; i++) v[i] /= n;
  return v;
}

export async function embed(text: string): Promise<Float32Array> {
  return (await embedMany([text]))[0];
}

export async function embedMany(texts: string[], batchSize = 64): Promise<Float32Array[]> {
  const ex = await load();
  if (!ex) return texts.map(hashEmbed);
  const out: Float32Array[] = [];
  for (let i = 0; i < texts.length; i += batchSize) {
    const batch = texts.slice(i, i + batchSize);
    const res = await ex(batch, { pooling: 'mean', normalize: true });
    const dim = res.dims[1];
    for (let j = 0; j < batch.length; j++) out.push(res.data.slice(j * dim, (j + 1) * dim));
  }
  return out;
}

/** Cosine similarity for unit vectors. */
export function dot(a: Float32Array, b: Float32Array): number {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += a[i] * b[i];
  return s;
}
