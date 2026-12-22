import { dot, embedMany } from './embedder.js';
import { editDistance, singularize, type Tok } from './tokens.js';
import { COLORS, COLOR_ALIASES, DEPARTMENT_TERMS, PRODUCT_NOUNS, STOP } from './vocab.js';

export type SlotKind = 'product' | 'dept' | 'color' | 'brand';

export interface VocabEntry {
  phrase: string;
  kind: SlotKind;
  /** API value: canonical keyword (product), category (dept), colour or brand */
  value: string;
  category?: string;
}

export interface Span {
  start: number;
  /** exclusive */
  end: number;
  surface: string;
  entry: VocabEntry;
  how: 'exact' | 'fuzzy' | 'vector';
  score: number;
  plural: boolean;
}

const VECTOR_MIN = 0.72;
const key = (phrase: string) => phrase.split(/\s+/).map(singularize).join(' ');

/**
 * Entity linker: maps spans of the message to catalog vocabulary in three passes:
 * exact (with plural folding) -> fuzzy (typos) -> embedding similarity (unlisted synonyms).
 */
export class Linker {
  private exact = new Map<string, VocabEntry>();
  private constructor(private entries: VocabEntry[], private vectors: Float32Array[]) {
    // earlier entries win, so canonical phrases take precedence over synonyms with the same key
    for (const e of entries) {
      if (!this.exact.has(e.phrase)) this.exact.set(e.phrase, e);
      if (!this.exact.has(key(e.phrase))) this.exact.set(key(e.phrase), e);
    }
  }

  static async build(brands: string[]): Promise<Linker> {
    const entries: VocabEntry[] = [];
    for (const c of COLORS) entries.push({ phrase: c, kind: 'color', value: c });
    for (const [alias, c] of Object.entries(COLOR_ALIASES)) entries.push({ phrase: alias, kind: 'color', value: c });
    for (const b of brands) entries.push({ phrase: b.toLowerCase(), kind: 'brand', value: b });
    for (const [canon, { category, synonyms }] of Object.entries(PRODUCT_NOUNS)) {
      entries.push({ phrase: canon, kind: 'product', value: canon, category });
      for (const s of synonyms) entries.push({ phrase: s, kind: 'product', value: canon, category });
    }
    for (const [cat, terms] of Object.entries(DEPARTMENT_TERMS)) {
      for (const t of terms) entries.push({ phrase: t, kind: 'dept', value: cat, category: cat });
    }
    const vectors = await embedMany(entries.map((e) => e.phrase));
    return new Linker(entries, vectors);
  }

  get size() {
    return this.entries.length;
  }

  /**
   * @param skip token indexes that must not be linked (numbers, cue words, sort/sale words)
   */
  async link(toks: Tok[], skip: Set<number>): Promise<Span[]> {
    const spans: Span[] = [];
    const taken = new Set<number>();
    const phraseAt = (i: number, n: number) => toks.slice(i, i + n).map((t) => t.text).join(' ');
    // every token must be a free word; a stopword may sit inside a phrase ("pots and pans") but not at its edges
    const canStart = (i: number, n: number) => {
      for (let k = i; k < i + n; k++) if (toks[k]?.kind !== 'word' || skip.has(k) || taken.has(k)) return false;
      return !STOP.has(toks[i].text) && !STOP.has(toks[i + n - 1].text);
    };
    const add = (i: number, n: number, entry: VocabEntry, how: Span['how'], score: number) => {
      const last = toks[i + n - 1].text;
      const plural = entry.kind === 'dept' || singularize(last) !== last;
      spans.push({ start: i, end: i + n, surface: phraseAt(i, n), entry, how, score, plural });
      for (let k = i; k < i + n; k++) taken.add(k);
    };

    // 1. exact, longest first
    for (const n of [4, 3, 2, 1]) {
      for (let i = 0; i + n <= toks.length; i++) {
        if (!canStart(i, n)) continue;
        const p = phraseAt(i, n);
        const e = this.exact.get(p) ?? this.exact.get(key(p));
        if (e) add(i, n, e, 'exact', 1);
      }
    }

    // 2. fuzzy (typos) on 1-2 word spans
    for (const n of [2, 1]) {
      for (let i = 0; i + n <= toks.length; i++) {
        if (!canStart(i, n)) continue;
        const p = phraseAt(i, n);
        if (p.length < 4) continue;
        const maxEdits = p.length >= 8 ? 2 : 1;
        // 4-letter words only tolerate a swapped pair ("bleu"), otherwise "back" would become "black"
        const sameLetters = (a: string, b: string) => [...a].sort().join('') === [...b].sort().join('');
        let best: { e: VocabEntry; d: number } | null = null;
        for (const e of this.entries) {
          if (e.phrase.split(' ').length !== n || Math.abs(e.phrase.length - p.length) > maxEdits || e.phrase[0] !== p[0]) continue;
          if (p.length < 5 && !sameLetters(p, e.phrase)) continue;
          const d = Math.min(editDistance(p, e.phrase, maxEdits), editDistance(key(p), key(e.phrase), maxEdits));
          if (d <= maxEdits && (!best || d < best.d)) best = { e, d };
        }
        if (best) add(i, n, best.e, 'fuzzy', 1 - best.d / p.length);
      }
    }

    // 3. embedding similarity for words we have never listed ("notebook" -> laptop)
    const cands: { i: number; n: number; p: string }[] = [];
    for (const n of [2, 1]) {
      for (let i = 0; i + n <= toks.length; i++) {
        if (canStart(i, n) && phraseAt(i, n).length >= 3) cands.push({ i, n, p: phraseAt(i, n) });
      }
    }
    if (cands.length) {
      const vecs = await embedMany(cands.map((c) => c.p));
      const scored = cands
        .map((c, k) => {
          let best = -1, at = 0;
          this.vectors.forEach((v, j) => {
            const s = dot(vecs[k], v);
            if (s > best) { best = s; at = j; }
          });
          return { ...c, entry: this.entries[at], score: best };
        })
        .filter((c) => c.score >= VECTOR_MIN && c.entry.kind !== 'brand')
        .sort((a, b) => b.score - a.score);
      // a word right before a recognised product is a modifier ("leather wallet"), not a second product
      const productStarts = new Set(spans.filter((s) => s.entry.kind === 'product' || s.entry.kind === 'dept').map((s) => s.start));
      for (const c of scored) {
        if ([...Array(c.n).keys()].some((k) => taken.has(c.i + k))) continue;
        if (productStarts.has(c.i + c.n)) continue;
        add(c.i, c.n, c.entry, 'vector', c.score);
      }
    }
    return spans.sort((a, b) => a.start - b.start);
  }
}
