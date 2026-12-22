/** Tokenizer shared by the entity linker, the number-role classifier and intent masking. */

export type TokKind = 'word' | 'num' | 'sym' | 'ph';

export interface Tok {
  text: string;
  kind: TokKind;
  /** numeric value for kind 'num' */
  value?: number;
}

// placeholder | number (1,000.50 / 49.99 / 2k) | word (t-shirt, won't) | symbol
const TOKEN_RE = /<[a-z]+>|\d+(?:st|nd|rd|th)\b|\d{1,3}(?:,\d{3})+(?:\.\d+)?k?|\d+(?:\.\d+)?k?|[a-z]+(?:['’][a-z]+)*(?:-[a-z]+)*|[$€£#+\-–?!.,]/g;

const UNITS: Record<string, number> = {
  zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11,
  twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19,
  couple: 2,
};
const TENS: Record<string, number> = { twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
const SCALES: Record<string, number> = { hundred: 100, thousand: 1000, grand: 1000 };

const isNumWord = (w: string) => w in UNITS || w in TENS || w in SCALES;

/**
 * "one" is usually a pronoun ("this one", "the red one", "the second one"). Read it as 1 only when it is
 * clearly a count: "one hundred", "one star", "add one", "just one".
 */
const COUNT_BEFORE_ONE = new Set(['add', 'buy', 'get', 'order', 'rated', 'only', 'just', 'need', 'want', 'take']);
function oneIsCount(words: string[], i: number): boolean {
  const next = words[i + 1] ?? '';
  return isNumWord(next) || next.startsWith('star') || COUNT_BEFORE_ONE.has(words[i - 1] ?? '');
}

function parseNumber(s: string): number {
  const k = s.endsWith('k');
  const n = Number(s.replace(/k$/, '').replace(/,(?=\d{3})/g, ''));
  return k ? n * 1000 : n;
}

/**
 * Lower-cases and tokenizes. Spelled-out numbers ("two hundred fifty", "a couple", "1.5k") become numeric tokens.
 * "one" alone stays a word unless it is clearly a count ("add one"), because "this one" is common.
 */
export function tokenize(raw: string): Tok[] {
  const words = raw.toLowerCase().match(TOKEN_RE) ?? [];
  const out: Tok[] = [];
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    if (/^\d+(st|nd|rd|th)$/.test(w)) {
      out.push({ text: w, kind: 'word' }); // "2nd" is an ordinal, not a number
      continue;
    }
    if (/^\d/.test(w)) {
      out.push({ text: w, kind: 'num', value: parseNumber(w) });
      continue;
    }
    if (isNumWord(w) && !(w === 'one' && !oneIsCount(words, i))) {
      // greedily read "two hundred and fifty" / "a hundred" / "a couple"
      let total = 0, current = 0, j = i, used = false;
      while (j < words.length) {
        const x = words[j];
        if (x in UNITS) current += UNITS[x];
        else if (x in TENS) current += TENS[x];
        else if (x in SCALES) { current = Math.max(current, 1) * SCALES[x]; if (SCALES[x] >= 1000) { total += current; current = 0; } }
        else if (x === 'and' && used && j + 1 < words.length && isNumWord(words[j + 1])) { j++; continue; }
        else break;
        used = true;
        j++;
      }
      const value = total + current;
      const text = words.slice(i, j).join(' ');
      // "a hundred" -> drop the preceding "a"
      if (out.length && out[out.length - 1].text === 'a' && (words[i] in SCALES || words[i] === 'couple')) out.pop();
      out.push({ text, kind: 'num', value });
      i = j - 1;
      if (words[j] === 'of' && words[i] === 'couple') i++; // "a couple of"
      continue;
    }
    if (w.startsWith('<')) out.push({ text: w, kind: 'ph' });
    else if (/^[a-z]/.test(w)) out.push({ text: w.replace('’', "'"), kind: 'word' });
    else out.push({ text: w, kind: 'sym' });
  }
  return out;
}

export const singularize = (w: string) =>
  /(hood|cook|self|mov|tie)ies$/.test(w) ? w.slice(0, -1)
  : w.endsWith('ies') && w.length > 4 ? w.slice(0, -3) + 'y'
  : /(ch|sh|x|ss)es$/.test(w) ? w.slice(0, -2)
  : /(ss|us|is|ics)$/.test(w) ? w
  : w.length > 3 ? w.replace(/s$/, '') : w;

/** Optimal-string-alignment edit distance (handles a swapped pair of letters as one edit). */
export function editDistance(a: string, b: string, max = 3): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  const d: number[][] = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  }
  return d[a.length][b.length];
}
