import { dot, embedMany } from './embedder.js';
import { tokenize, type Tok } from './tokens.js';

export type NumRole = 'maxPrice' | 'minPrice' | 'aroundPrice' | 'minRating' | 'quantity' | 'orderId';

/**
 * How people phrase each kind of number. {N} is the number, {P} an optional product phrase.
 * These are turned into short context windows around the number and embedded; a new message's
 * number is labelled by its nearest window. Add phrasings here, not code.
 */
export const ROLE_TEMPLATES: Record<NumRole, string[]> = {
  maxPrice: [
    '{P} under {N}', '{P} below {N}', '{P} less than {N}', '{P} max {N}', '{P} max price {N}', '{P} maximum price {N}',
    '{P} price max {N}', '{P} {N} or less', '{P} {N} or under', '{P} {N} or below', '{P} {N} max', '{P} {N} tops',
    '{P} {N} at most', '{P} up to {N}', '{P} at most {N}',
    '{P} budget {N}', 'my budget is {N}', '{P} with a budget of {N}', '{P} within {N}', '{P} cheaper than {N}',
    '{P} lower than {N}', 'i only have {N}', 'i want to spend {N}', 'i only want to spend {N}', 'spend {N}', 'i can spend {N}', 'happy to pay {N}', '{P} with price less than {N}', '{P} with a price under {N}', '{P} price less than {N}', '{P} for {N} or less',
    '{P} for less than {N}', '{P} price {N}', '{P} priced at {N}', '{P} that cost {N}', '{P} costing {N}', '{P} for {N} dollars',
    '{P} for ${N}', '{P} price limit {N}', '{P} price under {N}', '{P} capped at {N}', '{P} less then {N}', '{P} below ${N}', '{P} under {N} bucks',
    '{P} maximum {N}', '{P} price below {N}', '{P} {N} dollars max', '{P} upto {N}', '{P} for under {N}',
    '<products> {N}', '<color> <products> {N}', '<products> for {N}', '<product> {N} dollars', 'a <product> for {N}', '<products> costing {N}',
  ],
  minPrice: [
    '{P} over {N}', '{P} above {N}', '{P} more than {N}', '{P} at least {N}', '{P} min {N}', '{P} min price {N}',
    '{P} minimum price {N}', '{P} {N} or more', '{P} {N} and up', '{P} {N} and above', '{P} {N} plus', '{P} {N}+',
    '{P} starting at {N}', '{P} starting from {N}', '{P} from {N}', '{P} higher than {N}', '{P} more expensive than {N}',
    '{P} pricier than {N}', '{P} costing more than {N}', '{P} over ${N}',
    '{P} price above {N}', '{P} exceeding {N}', 'spend more than {N}', 'pay more than {N}', 'spend over {N}', 'pay over {N}', 'spend more than {N} on <products>', 'go over {N}', 'go above {N}', '{P} {N} or higher', '{P} {N} upwards', '{P} minimum {N}', '{P} price over {N}',
  ],
  aroundPrice: [
    '{P} around {N}', '{P} about {N}', '{P} roughly {N}', '{P} approximately {N}', '{P} close to {N}', '{P} near {N}',
    '{P} {N} ish', '{P} somewhere around {N}', '{P} in the {N} range', '{P} for about {N}', '{P} costing around {N}',
    '{P} approx {N}', '{P} around ${N}', '{P} give or take {N}', '{P} in the region of {N}',
  ],
  minRating: [
    '{P} {N} stars', '{P} {N} stars and up', '{P} rated {N}', '{P} rated {N} or higher', '{P} rating above {N}',
    '{P} at least {N} stars', '{P} {N} star rating', '{P} with rating {N}', '{P} {N}+ stars', '{P} rated over {N} stars',
    '{P} rating of {N} or more', '{P} with {N} stars or more', '{P} {N} star and above', '{P} rated at least {N}',
    '{P} with a rating over {N}', '{P} reviews above {N} stars', '{P} {N} stars minimum',
  ],
  quantity: [
    'add {N} <products>', 'add {N} of the <product>', 'add {N} <products> to my cart', 'put {N} <products> in my cart',
    'buy {N} <products>', 'i want {N} <products>', 'get me {N} <products>', "i'll take {N}", '{N} of them', 'add {N}',
    '{N} pieces', '{N} units', '{N} pairs of <products>', '{N} x <product>', 'remove {N} <products>', 'i need {N} <products>',
    '<product> x {N}', 'quantity {N}', 'add {N} more', 'add another {N}', 'make it {N}', 'change quantity to {N}',
    'throw {N} <products> in my cart', '{N} <products>', '{N} <color> <products>', 'i would like {N} <products>', '{N} of the <products>', 'a pack of {N}', 'add {N} <color> <products>', 'take out {N} <products>',
  ],
  orderId: [
    'order {N}', 'order number {N}', 'order # {N}', 'order no {N}', 'order id {N}', 'track order {N}', 'track {N}',
    'where is order {N}', 'status of order {N}', 'my order {N}', 'package {N}', 'tracking number {N}', 'order {N} status',
    'look up order {N}', 'find order {N}', 'is order {N} shipped', 'what happened to order {N}', 'order {N} delivery',
  ],
};

const PRODUCT_PREFIXES = ['', '<products>', '<color> <products>', 'show me <products>', '<brand> <products>', 'i want <products>', 'any <products>'];
const SAMPLE_VALUES = ['50', '120', '4', '2', '1042'];

/** Words that only describe a number; never treated as search keywords. */
export const CUE_WORDS = new Set(
  Object.values(ROLE_TEMPLATES).flat().join(' ').replace(/\{[A-Z]\}|<[a-z]+>|[$#+]/g, ' ').split(/\s+/).filter(Boolean),
);

export const CURRENCY_WORDS = new Set(['dollar', 'dollars', 'bucks', 'usd', 'eur', 'euro', 'euros', 'pounds', 'gbp']);
const CURRENCY_SYMS = new Set(['$', '€', '£']);
const BOUNDARY = new Set(['?', '!', '.', ',']);

/** Negators flip a price direction: "not more than 200" = max 200. Embeddings barely see negation, so a rule handles it. */
export const NEGATORS = new Set(['no', 'not', 'never', "can't", 'cannot', "don't", "won't", "doesn't", "shouldn't", 'without']);

/**
 * Text view of the tokens used for windows and masking: spans become placeholders, numbers become NUM,
 * currency marks disappear, punctuation becomes a boundary.
 */
export function numberView(toks: Tok[], placeholders: Map<number, string>, covered: Set<number>): string[] {
  return toks.map((t, i) => {
    if (placeholders.has(i)) return placeholders.get(i)!;
    if (covered.has(i)) return '';
    if (t.kind === 'num') return 'NUM';
    if (t.kind === 'ph') return t.text;
    if (CURRENCY_SYMS.has(t.text) || CURRENCY_WORDS.has(t.text) || t.text === '#' || t.text === '-' || t.text === '–') return '';
    if (t.text === '+') return 'plus';
    if (BOUNDARY.has(t.text)) return '|';
    return t.text;
  });
}

/**
 * Context windows around position i: both sides, left only, right only. A number's role usually depends on
 * the words right next to it; trying one-sided windows stops a neighbouring clause ("... rated 4 stars") from
 * pulling the guess.
 */
export function windowsAt(view: string[], i: number): { windows: string[]; negated: boolean } {
  // drop a negator just before the number (within the left window) and report it
  const v = [...view];
  let negated = false;
  for (let k = i - 1, seen = 0; k >= 0 && seen < 5; k--) {
    if (!v[k]) continue;
    if (v[k] === 'NUM' || v[k] === '|') break;
    if (NEGATORS.has(v[k])) { v[k] = ''; negated = true; }
    seen++;
  }
  view = v;
  const both = windowAt(view, i);
  const [left, right] = both.split('NUM').map((x) => x.trim());
  return { windows: [...new Set([both, left ? `${left} NUM` : '', right ? `NUM ${right}` : ''].filter(Boolean))], negated };
}

/** Up to 3 visible tokens either side of position i, stopping at other numbers and punctuation. */
export function windowAt(view: string[], i: number, size = 3): string {
  const prev: string[] = [];
  for (let k = i - 1; k >= 0 && prev.length < size; k--) {
    if (!view[k]) continue;
    if (view[k] === 'NUM' || view[k] === '|') break;
    prev.unshift(view[k]);
  }
  const next: string[] = [];
  for (let k = i + 1; k < view.length && next.length < size; k++) {
    if (!view[k]) continue;
    if (view[k] === 'NUM' || view[k] === '|') break;
    next.push(view[k]);
  }
  return [...prev, 'NUM', ...next].join(' ');
}

export interface RoleGuess {
  role: NumRole | null;
  score: number;
  context: string;
}

const MIN_SCORE = 0.62;
const ONE_SIDED_WEIGHT = 0.95;

export class NumberRoles {
  private constructor(private examples: { role: NumRole; context: string; vec: Float32Array }[]) {}

  static async build(): Promise<NumberRoles> {
    const rows: { role: NumRole; context: string }[] = [];
    const seen = new Set<string>();
    for (const [role, templates] of Object.entries(ROLE_TEMPLATES) as [NumRole, string[]][]) {
      for (const tpl of templates) {
        const prefixes = tpl.includes('{P}') ? PRODUCT_PREFIXES : [''];
        for (const p of prefixes) {
          for (const n of SAMPLE_VALUES.slice(0, 2)) {
            const toks = tokenize(tpl.replace('{P}', p).replace('{N}', n));
            const at = toks.findIndex((t) => t.kind === 'num');
            if (at < 0) continue;
            const context = windowAt(numberView(toks, new Map(), new Set()), at);
            const k = role + '|' + context;
            if (!seen.has(k)) { seen.add(k); rows.push({ role, context }); }
          }
        }
      }
    }
    const vecs = await embedMany(rows.map((r) => r.context));
    return new NumberRoles(rows.map((r, i) => ({ ...r, vec: vecs[i] })));
  }

  get size() {
    return this.examples.length;
  }

  /** Labels each context window; `allowed` restricts roles per number (e.g. a "$" rules out rating). */
  async classify(windows: string[][], allowed: Set<NumRole>[]): Promise<RoleGuess[]> {
    if (!windows.length) return [];
    const flat = windows.flat();
    const vecs = await embedMany(flat);
    let at = 0;
    return windows.map((ws, i) => {
      const best = new Map<NumRole, number>();
      vecs.slice(at, at + ws.length).forEach((v, w) => {
        // the full window (w = 0) is the best evidence; one-sided windows only win when it is weak
        const weight = w === 0 ? 1 : ONE_SIDED_WEIGHT;
        for (const ex of this.examples) {
          const s = dot(v, ex.vec) * weight;
          if (s > (best.get(ex.role) ?? -1)) best.set(ex.role, s);
        }
      });
      at += ws.length;
      const ranked = [...best.entries()].filter(([r]) => allowed[i].has(r)).sort((a, b) => b[1] - a[1]);
      const top = ranked[0];
      return top && top[1] >= MIN_SCORE
        ? { role: top[0], score: Number(top[1].toFixed(3)), context: ws.join(' | ') }
        : { role: null, score: Number((top?.[1] ?? 0).toFixed(3)), context: ws.join(' | ') };
    });
  }
}
