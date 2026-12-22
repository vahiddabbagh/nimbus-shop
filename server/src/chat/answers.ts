import { db, type ProductRow } from '../db.js';
import { parseSpecs } from '../catalog.js';
import { SPEC_LABELS, WARRANTY_POLICY, type SpecKey } from '../productInfo.js';
import { dot, embed, embedMany } from './embedder.js';
import { singularize, tokenize } from './tokens.js';
import { STOP } from './vocab.js';

/**
 * Answers questions about one product from its own data, without generating text:
 *   1. aspect   which fact the question is about (warranty, battery, ...): keywords, then nearest labelled question
 *   2. spec     the product's structured value for that aspect
 *   3. sentence the product's best-matching details sentence (vector + keyword), quoted
 *   4. policy   a store-wide rule (warranty), clearly marked as policy
 *   5. honest "not mentioned" with a pointer to support
 */

interface Aspect {
  /** words (or two-word phrases) that name the aspect outright */
  words: string[];
  /** example questions for the vector fallback; the product is already removed */
  questions: string[];
}

export const ASPECTS: Record<SpecKey, Aspect> = {
  warranty: {
    words: ['warranty', 'warranties', 'guarantee', 'guaranteed', 'guarantees', 'covered', 'coverage', 'breaks', 'broken', 'defect', 'defects', 'repair'],
    questions: ['does it have a warranty', 'is there a guarantee', 'how long is it covered for', 'what if it breaks', 'will you repair it if it stops working'],
  },
  water: {
    words: ['waterproof', 'water', 'rain', 'rainy', 'swim', 'swimming', 'shower', 'splash', 'wet', 'dive', 'diving', 'pool', 'ip67', 'ip68', 'ipx4'],
    questions: ['is it waterproof', 'can i use it in the rain', 'can i swim with it', 'is it water resistant', 'will it survive getting wet'],
  },
  battery: {
    words: ['battery', 'batteries', 'charge', 'charging', 'charges', 'recharge', 'rechargeable', 'unplugged'],
    questions: ['how long does the battery last', 'what is the battery life', 'how long does it take to charge', 'does it need batteries'],
  },
  material: {
    words: ['material', 'materials', 'made of', 'made from', 'fabric', 'leather', 'cotton', 'wool', 'plastic', 'metal', 'steel', 'synthetic', 'silk', 'linen', 'vegan', 'latex', 'organic'],
    questions: ['what is it made of', 'what material is it', 'is it real leather', 'what fabric is it', 'is it made of plastic'],
  },
  dimensions: {
    words: ['dimensions', 'dimension', 'big', 'tall', 'wide', 'width', 'height', 'length', 'measurements', 'measure', 'diameter', 'inches', 'cm'],
    questions: ['how big is it', 'what are the dimensions', 'how tall is it', 'how wide is it', 'what are its measurements'],
  },
  weight: {
    words: ['weight', 'weigh', 'weighs', 'heavy', 'lightweight', 'kg', 'grams'],
    questions: ['how heavy is it', 'how much does it weigh', 'is it lightweight', 'what does it weigh'],
  },
  care: {
    words: ['wash', 'washing', 'washable', 'dishwasher', 'clean', 'cleaning', 'iron', 'ironing', 'dryer', 'tumble', 'microwave', 'shrink', 'care'],
    questions: ['can i wash it', 'is it machine washable', 'is it dishwasher safe', 'how do i clean it', 'will it shrink in the wash'],
  },
  inBox: {
    words: ['box', 'included', 'include', 'includes', 'including', 'charger', 'accessories', 'comes with'],
    questions: ["what's in the box", 'what comes with it', 'does it include a charger', 'is a case included', 'what accessories are included'],
  },
  sizes: {
    words: ['sizes', 'sizing', 'fit', 'fits', 'true to size', 'run small', 'run large', 'runs small', 'runs large', 'xs', 'xl', 'xxl', 'waist', 'inseam'],
    questions: ['what sizes does it come in', 'does it run small', 'is it true to size', 'what size should i get', 'how does it fit'],
  },
  compatibility: {
    words: ['compatible', 'compatibility', 'work with', 'works with', 'iphone', 'android', 'mac', 'macos', 'windows', 'pair', 'connect', 'induction', 'bluetooth'],
    questions: ['does it work with iphone', 'is it compatible with mac', 'can i connect it to my phone', 'does it work on induction', 'will it fit my laptop'],
  },
  capacity: {
    words: ['capacity', 'hold', 'holds', 'liters', 'litres', 'ml', 'sleeps', 'mah', 'cards', 'how many'],
    questions: ['how much does it hold', 'what is the capacity', 'how many people does it sleep', 'how many cards does it fit', 'how many times can it charge my phone'],
  },
};

/** Words that make up a question rather than name a product; kept out of product lookup. */
export const QUESTION_WORDS = new Set([
  ...Object.values(ASPECTS).flatMap((a) => [...a.words, ...a.questions].flatMap((w) => w.split(' '))),
  ...'does do is are can will would it have has come comes with long last lasts life good suitable kind any allowed safe free use'.split(' '),
]);

/** The question with the product's own name taken out: "is the rain jacket waterproof?" -> "is the waterproof?" */
export function questionAbout(message: string, productName: string, mentions: string[] = []): string {
  // the product's name, and how the shopper referred to it ("power bank"), unless the word is the question itself ("battery")
  const said = mentions.flatMap((m) => tokenize(m).map((t) => t.text)).filter((w) => !QUESTION_WORDS.has(w));
  const name = new Set([...tokenize(productName).map((t) => t.text), ...said].map(singularize));
  return tokenize(message).filter((t) => !name.has(singularize(t.text))).map((t) => t.text).join(' ');
}

/** Content words of a question that are not about asking: "made in portugal" -> ["portugal"]. */
const contentWords = (q: string) =>
  tokenize(q).filter((t) => t.kind === 'word' && t.text.length >= 4 && !STOP.has(t.text) && !QUESTION_WORDS.has(t.text)).map((t) => singularize(t.text));

const ASPECT_MIN = 0.55;
const SENTENCE_MIN = 0.5;
/** with a known aspect, a sentence that names it needs less similarity */
const SENTENCE_MIN_WITH_KEYWORD = 0.3;
/** with an aspect found only by similarity, the sentence itself must be this close */
const ASPECT_SENTENCE_MIN = 0.35;
const KEYWORD_BONUS = 0.15;
/** the asked aspect's own spec line is preferred: structured beats prose */
const SPEC_BONUS = 0.1;
/** per shared rare word ("portugal", "carpet", "pedals"), up to two */
const OVERLAP_BONUS = 0.2;

interface Sentence { text: string; vec: Float32Array; spec?: SpecKey }

let examples: { aspect: SpecKey; vec: Float32Array }[] = [];
const sentences = new Map<number, Sentence[]>();

/** Embeds the aspect questions and every product's details sentences and spec lines (a few hundred, at startup). */
export async function initAnswers() {
  const qs = (Object.entries(ASPECTS) as [SpecKey, Aspect][]).flatMap(([aspect, a]) => a.questions.map((text) => ({ aspect, text })));
  const qv = await embedMany(qs.map((q) => q.text));
  examples = qs.map((q, i) => ({ aspect: q.aspect, vec: qv[i] }));

  const rows = db.prepare('SELECT id, description, details, specs FROM products').all() as unknown as ProductRow[];
  const flat: { id: number; text: string; spec?: SpecKey }[] = [];
  for (const r of rows) {
    for (const s of splitSentences(`${r.description} ${r.details ?? ''}`)) flat.push({ id: r.id, text: s });
    for (const [k, v] of Object.entries(parseSpecs(r.specs)) as [SpecKey, string][]) flat.push({ id: r.id, text: `${SPEC_LABELS[k]}: ${v}`, spec: k });
  }
  const vecs = await embedMany(flat.map((f) => f.text));
  sentences.clear();
  flat.forEach((f, i) => {
    const list = sentences.get(f.id) ?? [];
    list.push({ text: f.text, vec: vecs[i], spec: f.spec });
    sentences.set(f.id, list);
  });
  console.log(`[answers] ${flat.length} product sentences, ${examples.length} aspect questions`);
}

/** True if the text names a product fact outright ("warranty", "waterproof", "dishwasher"). */
export const namesAspect = (text: string) => (Object.keys(ASPECTS) as SpecKey[]).some((k) => mentions(text, k));

const splitSentences = (t: string) => t.split(/(?<=[.!?])\s+/).map((s) => s.trim()).filter((s) => s.length > 3);

const words = (t: string) => ` ${tokenize(t).map((x) => x.text).join(' ')} `;
const mentions = (text: string, aspect: SpecKey) => ASPECTS[aspect].words.some((w) => words(text).includes(` ${w} `));

/** Which aspect the question is about: the one whose words it uses most, else the nearest example question. */
async function detectAspect(question: string, qvec: Float32Array): Promise<{ aspect?: SpecKey; how: string; score: number }> {
  const w = words(question);
  let best: SpecKey | undefined, hits = 0;
  for (const [k, a] of Object.entries(ASPECTS) as [SpecKey, Aspect][]) {
    const n = a.words.filter((x) => w.includes(` ${x} `)).length;
    if (n > hits) { best = k; hits = n; }
  }
  if (best) return { aspect: best, how: 'keyword', score: 1 };
  let top = { aspect: undefined as SpecKey | undefined, score: 0 };
  for (const e of examples) {
    const s = dot(qvec, e.vec);
    if (s > top.score) top = { aspect: e.aspect, score: s };
  }
  return top.score >= ASPECT_MIN ? { aspect: top.aspect, how: 'vector', score: top.score } : { how: 'none', score: top.score };
}

export interface Answer {
  reply: string;
  source: 'spec' | 'details' | 'policy' | 'none';
  aspect?: SpecKey;
  debug: unknown;
}

/** `question` should have the product's name taken out, so it is about the fact, not the product. */
export async function answerQuestion(product: ProductRow, question: string): Promise<Answer> {
  const qvec = await embed(question);
  const a = await detectAspect(question, qvec);
  const specs = parseSpecs(product.specs);
  const label = a.aspect && a.how === 'keyword' ? SPEC_LABELS[a.aspect].toLowerCase() : undefined;

  // rank this product's sentences and spec lines together: meaning + naming the aspect + sharing a rare word
  const asked = contentWords(question);
  const ranked = (sentences.get(product.id) ?? [])
    .map((s) => {
      const named = a.aspect ? mentions(s.text, a.aspect) || s.spec === a.aspect : false;
      const own = tokenize(s.text).map((t) => singularize(t.text));
      const overlap = Math.min(2, asked.filter((w) => own.some((o) => o.startsWith(w) || w.startsWith(o) && o.length >= 4)).length);
      const score = dot(qvec, s.vec) + (named ? KEYWORD_BONUS : 0) + (a.aspect && s.spec === a.aspect ? SPEC_BONUS : 0) + overlap * OVERLAP_BONUS;
      return { ...s, named, overlap, cos: dot(qvec, s.vec), score };
    })
    .sort((x, y) => y.score - x.score);
  const debug = { aspect: a, asked, top: ranked.slice(0, 3).map((s) => ({ text: s.text, score: Number(s.score.toFixed(3)) })) };

  const top = ranked[0];
  // A sentence answers if it is close in meaning (or shares a rare word), or if it is about the aspect the question names.
  // An aspect only guessed by similarity ("made in" ~ "made of") is not enough on its own.
  const strong = !!top && top.cos + top.overlap * OVERLAP_BONUS >= SENTENCE_MIN;
  const byAspect = !!top && top.named && (a.how === 'keyword' ? top.score >= SENTENCE_MIN_WITH_KEYWORD || top.spec === a.aspect : top.cos >= ASPECT_SENTENCE_MIN);
  const ok = strong || byAspect;
  // 1. the asked aspect's structured value
  if (ok && top.spec && top.spec === a.aspect) {
    return { reply: sayValue(top.spec, product.name, specs[top.spec]!), source: 'spec', aspect: a.aspect, debug };
  }
  // 2. the best sentence or another spec line, quoted rather than paraphrased
  if (ok) {
    const text = top.spec ? `${top.text}.` : top.text;
    return { reply: `From the ${product.name} details: “${text}”`, source: top.spec ? 'spec' : 'details', aspect: a.aspect, debug };
  }
  // 3. store policy
  if (a.aspect === 'warranty' && WARRANTY_POLICY[product.category]) {
    return {
      reply: `The ${product.name} page doesn't list its own warranty, but under our store policy ${WARRANTY_POLICY[product.category]}. You can also return it unused within 30 days.`,
      source: 'policy', aspect: a.aspect, debug,
    };
  }
  // 4. say so
  return {
    reply: label
      ? `The ${product.name} details don't mention its ${label}. Our support team can check for you at support@example.com.`
      : `I couldn't find that in the ${product.name} details. Our support team can help at support@example.com.`,
    source: 'none', aspect: a.aspect, debug,
  };
}

function sayValue(aspect: SpecKey, name: string, v: string): string {
  switch (aspect) {
    case 'warranty': return `Yes. ${name} comes with a warranty: ${v}.`;
    case 'inBox': return `In the box with ${name}: ${v}.`;
    case 'material': return `${name} is made of: ${v}.`;
    case 'water': return `Water resistance of ${name}: ${v}.`;
    case 'care': return `Care for ${name}: ${v}.`;
    default: return `${SPEC_LABELS[aspect]} of ${name}: ${v}.`;
  }
}
