import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { dot, embed, embedMany, embedderId } from './embedder.js';
import { generateExamples, type Example } from './generate.js';
import type { IntentName } from './intents.js';

const here = path.dirname(fileURLToPath(import.meta.url));
export const VECTOR_FILE = path.join(here, '..', '..', 'data', 'intent-vectors.json');

interface Stored {
  model: string;
  /** hash of the generated utterances; a mismatch means templates changed */
  signature: string;
  dim: number;
  examples: Example[];
  /** base64 of a Float32Array holding examples.length * dim floats */
  vectors: string;
}

export interface IntentMatch {
  intent: IntentName;
  score: number;
  /** gap to the runner-up intent */
  margin: number;
  nearest: { text: string; intent: IntentName; score: number }[];
}

/** Embeds every synthetic utterance and writes the vector store to disk. */
const sign = (ex: Example[]) => crypto.createHash('sha1').update(ex.map((e) => e.intent + e.text).join('\n')).digest('hex');

export async function buildIntentIndex(): Promise<Stored> {
  const examples = generateExamples();
  const model = await embedderId();
  const vecs = await embedMany(examples.map((e) => e.text));
  const dim = vecs[0].length;
  const flat = new Float32Array(vecs.length * dim);
  vecs.forEach((v, i) => flat.set(v, i * dim));
  const stored: Stored = { model, signature: sign(examples), dim, examples, vectors: Buffer.from(flat.buffer).toString('base64') };
  fs.mkdirSync(path.dirname(VECTOR_FILE), { recursive: true });
  fs.writeFileSync(VECTOR_FILE, JSON.stringify(stored));
  return stored;
}

export class IntentIndex {
  private constructor(
    private examples: Example[],
    private flat: Float32Array,
    private dim: number,
  ) {}

  /** Loads the cached store; rebuilds it if missing or built by a different embedder. */
  static async load(): Promise<IntentIndex> {
    const model = await embedderId();
    let stored: Stored | null = null;
    if (fs.existsSync(VECTOR_FILE)) {
      const s = JSON.parse(fs.readFileSync(VECTOR_FILE, 'utf8')) as Stored;
      if (s.model === model && s.signature === sign(generateExamples())) stored = s;
      else console.log('[intents] cached vectors are stale (embedder or templates changed); rebuilding');
    }
    if (!stored) {
      console.log('[intents] building intent vector store…');
      stored = await buildIntentIndex();
    }
    const buf = Buffer.from(stored.vectors, 'base64');
    const flat = new Float32Array(buf.buffer, buf.byteOffset, buf.byteLength / 4);
    return new IntentIndex(stored.examples, flat, stored.dim);
  }

  get size() {
    return this.examples.length;
  }

  /** Nearest-neighbour intent classification over the vector store. */
  async classify(text: string, k = 5): Promise<IntentMatch> {
    const q = await embed(text);
    const sims = new Float32Array(this.examples.length);
    for (let i = 0; i < this.examples.length; i++) {
      sims[i] = dot(q, this.flat.subarray(i * this.dim, (i + 1) * this.dim));
    }
    const order = Array.from(sims.keys()).sort((a, b) => sims[b] - sims[a]);

    // Score each intent by its best match plus a small bonus for agreeing runners-up in the top-k.
    const best = new Map<IntentName, number>();
    const topK = order.slice(0, k);
    for (const i of topK) {
      const intent = this.examples[i].intent;
      const prev = best.get(intent);
      best.set(intent, prev === undefined ? sims[i] : prev + 0.02 * sims[i]);
    }
    const ranked = [...best.entries()].sort((a, b) => b[1] - a[1]);
    const [intent, score] = ranked[0];
    const margin = score - (ranked[1]?.[1] ?? 0);
    return {
      intent,
      score,
      margin,
      nearest: order.slice(0, 3).map((i) => ({ ...this.examples[i], score: sims[i] })),
    };
  }
}
