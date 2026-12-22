import { buildIntentIndex, VECTOR_FILE } from '../src/chat/intentIndex.js';

const t0 = Date.now();
const s = await buildIntentIndex();
const counts = new Map<string, number>();
for (const e of s.examples) counts.set(e.intent, (counts.get(e.intent) ?? 0) + 1);
console.log(`Embedded ${s.examples.length} utterances with ${s.model} (dim ${s.dim}) in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
console.table(Object.fromEntries(counts));
console.log('Wrote', VECTOR_FILE);
