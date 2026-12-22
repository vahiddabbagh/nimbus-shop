import { Linker, type Span } from './linker.js';
import { CUE_WORDS, CURRENCY_WORDS, NumberRoles, numberView, windowsAt, type NumRole } from './numbers.js';
import { tokenize, type Tok } from './tokens.js';
import { SALE_WORDS, SORTS, STOP } from './vocab.js';

export interface Entities {
  category?: string;
  color?: string;
  brand?: string;
  minPrice?: number;
  maxPrice?: number;
  minRating?: number;
  onSale?: boolean;
  sort?: 'price_asc' | 'price_desc' | 'rating' | 'newest';
  quantity?: number;
  orderId?: number;
  /** keywords for text search: canonical product nouns + unrecognised content words */
  q?: string;
}

export interface Extraction {
  entities: Entities;
  /** message with recognised values replaced by placeholders; this is what the intent index sees */
  masked: string;
  /** the user's own words for the product they mean, for resolving "the leather wallet" to one item */
  ref: string;
  spans: { text: string; slot: string; value: string; how: string; score: number }[];
  numbers: { text: string; value: number; role: NumRole | 'range' | null; how: string; context?: string; score?: number }[];
  /** "the second one" -> 1, "the last one" -> -1: a position in the list the bot showed last */
  ordinal?: number;
  /** "cheaper" / "more expensive" / "better rated": a change relative to the previous results */
  relative?: Relative;
}

export type Relative = 'cheaper' | 'pricier' | 'better';

let linker: Linker | null = null;
let roles: NumberRoles | null = null;

export async function initExtraction(brands: string[]) {
  [linker, roles] = await Promise.all([Linker.build(brands), NumberRoles.build()]);
  console.log(`[extract] ${linker.size} vocabulary phrases, ${roles.size} number-role contexts`);
}

const ORDINALS: Record<string, number> = {
  first: 0, '1st': 0, second: 1, '2nd': 1, third: 2, '3rd': 2, fourth: 3, '4th': 3, fifth: 4, '5th': 4, sixth: 5, '6th': 5, last: -1,
};
const ORDINAL_NOUNS = new Set(['one', 'ones', 'item', 'product', 'result', 'option', 'choice', '<product>']);
const ORDINAL_NOT_BEFORE = new Set(['order', 'orders', 'purchase', 'time']);
const RELATIVES: Record<Relative, string[]> = {
  cheaper: ['cheaper', 'less expensive', 'lower priced', 'lower price', 'more affordable', 'too expensive', 'too pricey', 'not so expensive', 'cheaper ones'],
  pricier: ['more expensive', 'pricier', 'higher end', 'fancier', 'more premium', 'too cheap', 'better quality'],
  better: ['better rated', 'higher rated', 'better reviewed', 'better reviews', 'better'],
};

const CURRENCY_SYMS = new Set(['$', '€', '£']);
const RANGE_JOINERS = new Set(['and', 'to', '-', '–', 'until', 'through']);
const PRICE_WORDS = new Set(['price', 'priced', 'prices', 'cost', 'costs', 'costing', 'budget', 'between', 'from', 'spend', 'range']);
const ALL_ROLES: NumRole[] = ['maxPrice', 'minPrice', 'aroundPrice', 'minRating', 'quantity', 'orderId'];
const PRICE_ROLES = new Set<NumRole>(['maxPrice', 'minPrice', 'aroundPrice']);
const NUM_PLACEHOLDER: Record<NumRole | 'range', string> = {
  maxPrice: '<price>', minPrice: '<price>', aroundPrice: '<price>', range: '<price>', minRating: '<rating>', quantity: '<qty>', orderId: '<order>',
};

/** Finds fixed phrases (sort / sale words) on token boundaries, longest first. Returns matched token indexes. */
function findPhrase(toks: Tok[], phrases: string[], taken: Set<number>): { phrase: string; idx: number[] } | null {
  for (const phrase of [...phrases].sort((a, b) => b.length - a.length)) {
    const words = phrase.split(' ');
    for (let i = 0; i + words.length <= toks.length; i++) {
      if (words.every((w, k) => toks[i + k].text === w && !taken.has(i + k))) {
        return { phrase, idx: words.map((_, k) => i + k) };
      }
    }
  }
  return null;
}

/**
 * Parameter extraction pipeline:
 *  1. rules: sort and sale phrases
 *  2. entity linker: product / category / colour / brand spans (exact, fuzzy, vector)
 *  3. numbers: values by rules, roles by nearest labelled context window (vector)
 *  4. masking: recognised values -> placeholders for intent detection
 */
export async function extract(raw: string): Promise<Extraction> {
  if (!linker || !roles) throw new Error('initExtraction() has not run');
  const toks = tokenize(raw);
  const e: Entities = {};
  const skip = new Set<number>();
  const out: Extraction = { entities: e, masked: '', ref: '', spans: [], numbers: [] };

  // 1. relative changes, ordinals, sort / sale (rules). Relatives go first: "more expensive" is not the sort "expensive".
  const relPhrases = Object.entries(RELATIVES).flatMap(([k, ps]) => ps.map((p) => ({ k, p })));
  const relHit = findPhrase(toks, relPhrases.map((x) => x.p), skip);
  const special = new Map<number, string>();
  if (relHit) {
    out.relative = relPhrases.find((x) => x.p === relHit.phrase)!.k as Relative;
    relHit.idx.forEach((i) => skip.add(i));
    special.set(relHit.idx[0], '<relative>');
    relHit.idx.slice(1).forEach((i) => special.set(i, ''));
  }
  const sortPhrases = Object.entries(SORTS).flatMap(([k, ps]) => ps.map((p) => ({ k, p })));
  const sortHit = findPhrase(toks, sortPhrases.map((x) => x.p), skip);
  if (sortHit) {
    e.sort = sortPhrases.find((x) => x.p === sortHit.phrase)!.k as Entities['sort'];
    sortHit.idx.forEach((i) => skip.add(i));
  }
  const saleHit = findPhrase(toks, SALE_WORDS, skip);
  if (saleHit) {
    e.onSale = true;
    saleHit.idx.forEach((i) => skip.add(i));
  }

  // "the second one", "the last phone", "2nd": only with an article or a noun after it, so "my last order" is no ordinal
  toks.forEach((t, i) => {
    if (out.ordinal !== undefined || skip.has(i) || !(t.text in ORDINALS)) return;
    const prev = toks[i - 1]?.text ?? '', next = toks[i + 1]?.text ?? '';
    if (ORDINAL_NOT_BEFORE.has(next)) return;
    const alone = toks.filter((x) => x.kind !== 'sym').length <= 2;
    if (!['the', 'that', 'this'].includes(prev) && !ORDINAL_NOUNS.has(next) && !alone) return;
    out.ordinal = ORDINALS[t.text];
    skip.add(i);
    special.set(i, '<ordinal>');
  });

  // 2. vocabulary spans
  const spans: Span[] = await linker.link(toks, skip);
  const placeholders = new Map<number, string>();
  const covered = new Set<number>();
  const keywords: string[] = [];
  for (const s of spans) {
    const { kind, value, category } = s.entry;
    if (kind === 'product') { e.category ??= category; if (!keywords.includes(value)) keywords.push(value); }
    if (kind === 'dept') e.category ??= value;
    if (kind === 'color') e.color ??= value;
    if (kind === 'brand') e.brand ??= value;
    placeholders.set(s.start, kind === 'color' ? '<color>' : kind === 'brand' ? '<brand>' : s.plural ? '<products>' : '<product>');
    for (let k = s.start + 1; k < s.end; k++) covered.add(k);
    out.spans.push({ text: s.surface, slot: kind, value: kind === 'product' ? `${value} (${category})` : value, how: s.how, score: Number(s.score.toFixed(3)) });
  }

  // 3. numbers
  const view = numberView(toks, placeholders, covered);
  const numRole = new Map<number, NumRole | 'range'>();
  const near = (i: number, set: Set<string>, dist = 3) => toks.slice(Math.max(0, i - dist), i + dist + 1).some((t) => set.has(t.text));

  // 3a. rules: "#123" is an order id; "50-100" / "between $50 and $100" is a price range
  toks.forEach((t, i) => {
    if (t.kind !== 'num' || numRole.has(i)) return;
    if (toks[i - 1]?.text === '#') {
      numRole.set(i, 'orderId');
      e.orderId ??= t.value;
      out.numbers.push({ text: t.text, value: t.value!, role: 'orderId', how: 'rule' });
      return;
    }
    // number, optional currency word, joiner, optional currency symbol, number
    let j = i + 1;
    if (CURRENCY_WORDS.has(toks[j]?.text) || CURRENCY_SYMS.has(toks[j]?.text)) j++;
    if (!RANGE_JOINERS.has(toks[j]?.text)) return;
    let k = j + 1;
    if (CURRENCY_SYMS.has(toks[k]?.text)) k++;
    if (toks[k]?.kind !== 'num' || numRole.has(k)) return;
    const before = toks[i - 1]?.text === '$' ? toks[i - 2]?.text : toks[i - 1]?.text;
    const priceish = PRICE_WORDS.has(before ?? '') || !['and', 'to'].includes(toks[j].text)
      || near(i, CURRENCY_SYMS) || near(k, CURRENCY_WORDS) || toks.some((x) => PRICE_WORDS.has(x.text));
    const isRating = toks[k + 1]?.text?.startsWith('star');
    const [a, b] = [t.value!, toks[k].value!];
    if ((!priceish && !(b > a && a >= 5)) || isRating) return;
    e.minPrice = Math.min(a, b);
    e.maxPrice = Math.max(a, b);
    numRole.set(i, 'range');
    numRole.set(k, 'range');
    out.numbers.push({ text: `${t.text}..${toks[k].text}`, value: a, role: 'range', how: 'rule' });
  });

  // 3b. vector: label every other number by its context window
  const pending: { i: number; allowed: Set<NumRole>; currency: boolean }[] = [];
  toks.forEach((t, i) => {
    if (t.kind !== 'num' || numRole.has(i)) return;
    const v = t.value!;
    const currency = CURRENCY_SYMS.has(toks[i - 1]?.text) || CURRENCY_SYMS.has(toks[i + 1]?.text) || CURRENCY_WORDS.has(toks[i + 1]?.text);
    const allowed = new Set<NumRole>(currency ? PRICE_ROLES : ALL_ROLES);
    if (v > 5 || v < 1) allowed.delete('minRating');
    if (!Number.isInteger(v) || v < 1 || v > 50) allowed.delete('quantity');
    if (!Number.isInteger(v)) allowed.delete('orderId');
    if (v <= 0) PRICE_ROLES.forEach((r) => allowed.delete(r));
    pending.push({ i, allowed, currency });
  });
  const wins = pending.map((p) => windowsAt(view, p.i));
  const guesses = await roles.classify(wins.map((w) => w.windows), pending.map((p) => p.allowed));
  pending.forEach((p, n) => {
    const g = guesses[n];
    const value = toks[p.i].value!;
    let role = g.role;
    let how = 'vector';
    if (wins[n].negated && (role === 'maxPrice' || role === 'minPrice')) {
      role = role === 'maxPrice' ? 'minPrice' : 'maxPrice';
      how = 'vector+negation';
    }
    if (!role && p.currency) { role = 'maxPrice'; how = 'default'; } // "$200" alone reads as a budget
    out.numbers.push({ text: toks[p.i].text, value, role, how, context: g.context, score: g.score });
    if (!role) return;
    numRole.set(p.i, role);
    if (role === 'maxPrice') e.maxPrice ??= value;
    if (role === 'minPrice') e.minPrice ??= value;
    if (role === 'aroundPrice' && e.minPrice === undefined && e.maxPrice === undefined) {
      e.minPrice = Math.round(value * 0.8);
      e.maxPrice = Math.round(value * 1.2);
    }
    if (role === 'minRating') e.minRating ??= value;
    if (role === 'quantity') e.quantity ??= value;
    if (role === 'orderId') e.orderId ??= value;
  });

  // 4. keywords + masked text
  const leftovers = toks
    .filter((t, i) => t.kind === 'word' && !skip.has(i) && !placeholders.has(i) && !covered.has(i) && !STOP.has(t.text)
      && !CUE_WORDS.has(t.text) && !CURRENCY_WORDS.has(t.text) && t.text.length > 1)
    .map((t) => t.text);
  const q = [...keywords, ...leftovers].join(' ').trim();
  if (q) e.q = q;
  const surfaces = spans.filter((s) => s.entry.kind !== 'brand').map((s) => s.surface);
  out.ref = [...new Set([...surfaces, ...leftovers])].join(' ');

  out.masked = toks
    .map((t, i) => {
      if (special.has(i)) return special.get(i)!;
      if (placeholders.has(i)) return placeholders.get(i)!;
      if (covered.has(i)) return '';
      if (t.kind === 'num') return numRole.has(i) ? NUM_PLACEHOLDER[numRole.get(i)!] : t.text;
      if (CURRENCY_SYMS.has(t.text) || (t.text === '#' && toks[i + 1]?.kind === 'num')) return '';
      if (CURRENCY_WORDS.has(t.text) && numRole.has(i - 1)) return '';
      if ((t.text === '-' || t.text === '–') && numRole.get(i - 1) === 'range') return 'to';
      return t.text;
    })
    .filter(Boolean)
    .join(' ')
    .replace(/\s+([?!.,])/g, '$1');
  return out;
}

/** Turns entities into the /api/products query string used by both the bot and the product page. */
export function toProductQuery(e: Entities): URLSearchParams {
  const p = new URLSearchParams();
  if (e.q) p.set('q', e.q);
  if (e.category) p.set('category', e.category);
  if (e.color) p.set('color', e.color);
  if (e.brand) p.set('brand', e.brand);
  if (e.minPrice !== undefined) p.set('minPrice', String(e.minPrice));
  if (e.maxPrice !== undefined) p.set('maxPrice', String(e.maxPrice));
  if (e.minRating !== undefined) p.set('minRating', String(e.minRating));
  if (e.onSale) p.set('onSale', 'true');
  if (e.sort) p.set('sort', e.sort);
  return p;
}
