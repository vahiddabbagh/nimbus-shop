import { INTENTS, SLOTS, type IntentName } from './intents.js';
import { tokenize } from './tokens.js';

export interface Example {
  intent: IntentName;
  text: string;
}

function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Light typo noise (swap / drop / double a letter) so the index tolerates sloppy typing. */
function typo(text: string, rnd: () => number): string {
  const i = 1 + Math.floor(rnd() * Math.max(1, text.length - 2));
  const kind = rnd();
  if (text[i] === ' ' || text[i + 1] === ' ' || /[${}0-9]/.test(text[i])) return text;
  if (kind < 0.4) return text.slice(0, i) + text[i + 1] + text[i] + text.slice(i + 2);
  if (kind < 0.7) return text.slice(0, i) + text.slice(i + 1);
  return text.slice(0, i) + text[i] + text.slice(i);
}

/** Same normalisation the extractor applies to a live message, so training and query text look alike. */
export const normalize = (s: string) =>
  tokenize(s).map((t) => t.text).join(' ').replace(/\s+([?,!.])/g, '$1').trim();
const clean = normalize;

/** Deterministically expands every intent's templates into labelled utterances. */
export function generateExamples(seed = 42): Example[] {
  const rnd = mulberry32(seed);
  const pick = <T,>(a: T[]) => a[Math.floor(rnd() * a.length)];
  const out: Example[] = [];
  const seen = new Set<string>();

  for (const [name, def] of Object.entries(INTENTS) as [IntentName, (typeof INTENTS)[IntentName]][]) {
    const per = def.perTemplate ?? 5;
    for (const tpl of def.templates) {
      const slots = [...new Set((tpl.match(/\{(\w+)\}/g) ?? []).map((x) => x.slice(1, -1)))].filter((x) => x !== 'head' && x !== 'tail');
      // A template with a single small slot is fully enumerated so every value is covered; others are sampled.
      const single = slots.length === 1 && (SLOTS[slots[0]]?.length ?? 99) <= 60 ? slots[0] : null;
      const fixed = single ? SLOTS[single] : [null];
      const tries = single ? fixed.length : slots.length === 0 ? 1 : per;
      for (let k = 0; k < tries; k++) {
        let text = tpl.replace(/\{(\w+)\}/g, (_, s: string) => {
          const list = SLOTS[s];
          if (!list) throw new Error(`Unknown slot {${s}} in intent ${name}`);
          return s === single ? fixed[k]! : pick(list);
        });
        text = clean(text);
        if (!text) continue;
        const variants = [text];
        // "the <product>" and "the <products>" mean the same request outside of search
        if (name !== 'search_products' && /<product>/.test(text)) variants.push(text.replace(/<product>/g, '<products>'));
        if (rnd() < 0.08 && text.length > 6 && !text.includes('<')) variants.push(clean(typo(text, rnd)));
        if (rnd() < 0.15) variants.push(text.toLowerCase().replace(/[?.!,]/g, ''));
        for (const v of variants) {
          const key = `${name}|${v}`;
          if (seen.has(key)) continue;
          seen.add(key);
          out.push({ intent: name, text: v });
        }
      }
    }
  }
  return out;
}
