import { db, type ProductRow } from './db.js';
import { dot, embed, embedMany } from './chat/embedder.js';
import type { Specs } from './productInfo.js';

export interface ProductQuery {
  q?: string;
  category?: string;
  color?: string;
  brand?: string;
  minPrice?: number;
  maxPrice?: number;
  minRating?: number;
  onSale?: boolean;
  sort?: 'price_asc' | 'price_desc' | 'rating' | 'newest';
}

export function parseSpecs(raw: string | null | undefined): Specs {
  try {
    return JSON.parse(raw || '{}') as Specs;
  } catch {
    return {};
  }
}

export function toDto(p: ProductRow) {
  return {
    id: p.id, name: p.name, description: p.description, category: p.category, brand: p.brand, color: p.color,
    price: p.price, compareAtPrice: p.compare_at_price, rating: p.rating, stock: p.stock,
    tags: p.tags ? p.tags.split(',') : [], emoji: p.emoji, createdAt: p.created_at,
    specs: parseSpecs(p.specs), details: p.details ?? '',
  };
}
export type ProductDto = ReturnType<typeof toDto>;

const vectors = new Map<number, Float32Array>();

/** Embeds every product once (cheap: a few dozen rows) so search and "similar" can use cosine similarity. */
export async function indexProducts() {
  const rows = db.prepare('SELECT * FROM products').all() as unknown as ProductRow[];
  const vecs = await embedMany(rows.map((r) => `${r.name}. ${r.category}. ${r.color}. ${r.tags.replaceAll(',', ', ')}. ${r.description}`));
  rows.forEach((r, i) => vectors.set(r.id, vecs[i]));
}

export function getProduct(id: number): ProductRow | undefined {
  return db.prepare('SELECT * FROM products WHERE id = ?').get(id) as unknown as ProductRow | undefined;
}

/** True if some word in the text starts with the (singularised) token: "phone" matches "phones" but not "headphones". */
const hasWord = (text: string, token: string) => {
  const t = token.toLowerCase().replace(/(?<=[a-z]{3})s$/, '');
  return text.toLowerCase().split(/[^a-z0-9]+/).some((w) => w.startsWith(t) || (t.length > 3 && w.startsWith(t.replace(/s$/, ''))));
};

const SEMANTIC_MIN = 0.38;

export async function searchProducts(query: ProductQuery): Promise<ProductDto[]> {
  const where: string[] = [];
  const args: (string | number)[] = [];
  if (query.category) { where.push('category = ?'); args.push(query.category); }
  if (query.color) { where.push('color = ?'); args.push(query.color); }
  if (query.brand) { where.push('LOWER(brand) = LOWER(?)'); args.push(query.brand); }
  if (query.minPrice !== undefined) { where.push('price >= ?'); args.push(query.minPrice); }
  if (query.maxPrice !== undefined) { where.push('price <= ?'); args.push(query.maxPrice); }
  if (query.minRating !== undefined) { where.push('rating >= ?'); args.push(query.minRating); }
  if (query.onSale) where.push('compare_at_price IS NOT NULL');

  const rows = db
    .prepare(`SELECT * FROM products ${where.length ? 'WHERE ' + where.join(' AND ') : ''}`)
    .all(...args) as unknown as ProductRow[];

  let scored = rows.map((r) => ({ r, score: 0 }));
  const q = query.q?.trim();
  if (q) {
    const qv = await embed(q);
    const tokens = q.toLowerCase().split(/\s+/).filter(Boolean);
    scored = scored
      .map(({ r }) => {
        const hay = `${r.name} ${r.tags} ${r.category} ${r.brand}`.toLowerCase();
        const lexical = tokens.filter((t) => hasWord(hay, t)).length / tokens.length;
        const semantic = dot(qv, vectors.get(r.id) ?? new Float32Array(qv.length));
        return { r, score: lexical * 0.6 + semantic, keep: lexical > 0 || semantic >= SEMANTIC_MIN };
      })
      .filter((x) => x.keep);
  }

  const by = {
    price_asc: (a: typeof scored[0], b: typeof scored[0]) => a.r.price - b.r.price,
    price_desc: (a: typeof scored[0], b: typeof scored[0]) => b.r.price - a.r.price,
    rating: (a: typeof scored[0], b: typeof scored[0]) => b.r.rating - a.r.rating,
    newest: (a: typeof scored[0], b: typeof scored[0]) => b.r.created_at.localeCompare(a.r.created_at),
  };
  if (query.sort && by[query.sort]) scored.sort(by[query.sort]);
  else if (q) scored.sort((a, b) => b.score - a.score);
  else scored.sort((a, b) => b.r.rating - a.r.rating);
  return scored.map((x) => toDto(x.r));
}

export function similarProducts(id: number, limit = 6): ProductDto[] {
  const base = vectors.get(id);
  if (!base) return [];
  const out: { id: number; s: number }[] = [];
  for (const [pid, v] of vectors) if (pid !== id) out.push({ id: pid, s: dot(base, v) });
  out.sort((a, b) => b.s - a.s);
  return out.slice(0, limit).map((o) => toDto(getProduct(o.id)!));
}

/** Finds the product a user is talking about ("the blue hoodie") among optional candidate ids. */
export async function resolveProduct(text: string, candidateIds?: number[]): Promise<{ product: ProductRow; score: number } | null> {
  const ids = candidateIds ?? [...vectors.keys()];
  if (!ids.length || !text.trim()) return null;
  const qv = await embed(text);
  const tokens = text.toLowerCase().split(/[^a-z0-9]+/).filter((t) => t.length > 2);
  let best: { product: ProductRow; score: number } | null = null;
  for (const id of ids) {
    const p = getProduct(id);
    const v = vectors.get(id);
    if (!p || !v) continue;
    const name = p.name.toLowerCase();
    const lexical = tokens.length ? tokens.filter((t) => hasWord(name, t)).length / tokens.length : 0;
    const score = dot(qv, v) + lexical * 0.5;
    if (!best || score > best.score) best = { product: p, score };
  }
  return best;
}

export function brands(): string[] {
  return (db.prepare('SELECT DISTINCT brand FROM products ORDER BY brand').all() as { brand: string }[]).map((b) => b.brand);
}
