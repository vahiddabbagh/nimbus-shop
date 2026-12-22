import { z } from 'zod';
import type { ProductDto } from '../catalog.js';
import type { Entities, Relative } from './entities.js';

/**
 * Short-term memory for one chat. The server keeps nothing: each reply carries the next state and the
 * client sends it back with the following message, so it lives exactly as long as the chat window.
 */
export interface ChatState {
  /** filters of the last product search, the base for follow-ups like "in black" or "cheaper" */
  filters?: SearchFilters;
  /** ids of the products listed in the last reply, for "the second one" */
  shown?: number[];
  /** price/rating spread of the last results, for "cheaper" / "better rated" */
  stats?: { count: number; minPrice: number; medianPrice: number; maxPrice: number; medianRating: number };
  /** the single product being talked about, for "add it" */
  focus?: number;
  /** the last turn answered a question about `focus`, so "what about the battery?" continues it */
  asking?: boolean;
  /** a question the bot asked and is waiting on */
  pending?: { intent: PendingIntent; need: 'product' | 'orderId'; quantity?: number; question?: string };
}

export type SearchFilters = Omit<Entities, 'quantity' | 'orderId'>;
export type PendingIntent = 'add_to_cart' | 'remove_from_cart' | 'product_details' | 'recommend_similar' | 'track_order' | 'product_question';

const id = z.number().int().positive();
const text = z.string().max(120);
/** Client-supplied, so validated and bounded; anything malformed is simply dropped. */
export const ChatStateSchema = z
  .object({
    filters: z
      .object({
        q: text, category: text, color: text, brand: text,
        minPrice: z.number().nonnegative(), maxPrice: z.number().nonnegative(), minRating: z.number().min(0).max(5),
        onSale: z.boolean(), sort: z.enum(['price_asc', 'price_desc', 'rating', 'newest']),
      })
      .partial()
      .optional(),
    shown: z.array(id).max(20).optional(),
    stats: z.object({ count: z.number(), minPrice: z.number(), medianPrice: z.number(), maxPrice: z.number(), medianRating: z.number() }).optional(),
    focus: id.optional(),
    asking: z.boolean().optional(),
    pending: z
      .object({
        intent: z.enum(['add_to_cart', 'remove_from_cart', 'product_details', 'recommend_similar', 'track_order', 'product_question']),
        need: z.enum(['product', 'orderId']),
        quantity: z.number().int().min(1).max(50).optional(),
        question: z.string().max(300).optional(),
      })
      .optional(),
  })
  .optional()
  .catch(undefined);

const FILTER_KEYS = ['q', 'category', 'color', 'brand', 'minPrice', 'maxPrice', 'minRating', 'onSale', 'sort'] as const;

export function filtersOf(e: Entities): SearchFilters {
  const f: SearchFilters = {};
  for (const k of FILTER_KEYS) if (e[k] !== undefined) (f as Record<string, unknown>)[k] = e[k];
  return f;
}

/**
 * Applies a follow-up to the previous search. New values replace old ones of the same kind, everything else
 * is kept. A new subject ("what about laptops?") replaces the product words and drops brand and colour, which
 * belong to the old subject, but keeps the budget, rating, sale and sort the shopper asked for.
 */
export function mergeFilters(prev: SearchFilters, cur: SearchFilters): SearchFilters {
  const next: SearchFilters = { ...prev };
  const newSubject = cur.q !== undefined || (cur.category !== undefined && cur.category !== prev.category);
  if (newSubject) {
    delete next.q;
    delete next.category;
    if (cur.brand === undefined) delete next.brand;
    if (cur.color === undefined) delete next.color;
  }
  const hasMin = cur.minPrice !== undefined, hasMax = cur.maxPrice !== undefined;
  if (hasMin && hasMax) { delete next.minPrice; delete next.maxPrice; }
  Object.assign(next, cur);
  // "under 300" after "over 500" replaces the range instead of producing an empty one
  if (hasMax && !hasMin && next.minPrice !== undefined && next.minPrice >= next.maxPrice!) delete next.minPrice;
  if (hasMin && !hasMax && next.maxPrice !== undefined && next.maxPrice <= next.minPrice!) delete next.maxPrice;
  return next;
}

/** "cheaper" -> below the middle of what was shown; "more expensive" -> above it; "better rated" -> raise the bar. */
export function applyRelative(f: SearchFilters, rel: Relative, stats: ChatState['stats']): SearchFilters {
  const next = { ...f };
  if (rel === 'cheaper') {
    const cap = stats ? (stats.count >= 3 ? stats.medianPrice : stats.minPrice - 0.01) : f.maxPrice ? f.maxPrice * 0.75 : undefined;
    if (cap !== undefined) next.maxPrice = Math.max(0, Math.floor(cap * 100) / 100);
    if (next.minPrice !== undefined && next.maxPrice !== undefined && next.minPrice >= next.maxPrice) delete next.minPrice;
    next.sort ??= 'price_asc';
  }
  if (rel === 'pricier') {
    const floor = stats ? (stats.count >= 3 ? stats.medianPrice : stats.maxPrice + 0.01) : f.minPrice ? f.minPrice * 1.25 : undefined;
    if (floor !== undefined) next.minPrice = Math.ceil(floor * 100) / 100;
    if (next.maxPrice !== undefined && next.maxPrice <= next.minPrice!) delete next.maxPrice;
    if (next.sort === 'price_asc') delete next.sort;
  }
  if (rel === 'better') {
    const base = Math.max(f.minRating ?? 0, stats ? Math.floor(stats.medianRating * 2) / 2 : 3.5);
    next.minRating = Math.min(4.5, base + 0.5);
    next.sort = 'rating';
  }
  return next;
}

export function statsOf(results: ProductDto[]): ChatState['stats'] {
  if (!results.length) return undefined;
  const prices = results.map((p) => p.price).sort((a, b) => a - b);
  const ratings = results.map((p) => p.rating).sort((a, b) => a - b);
  const mid = <T,>(a: T[]) => a[Math.floor((a.length - 1) / 2)];
  return { count: results.length, minPrice: prices[0], medianPrice: mid(prices), maxPrice: prices.at(-1)!, medianRating: mid(ratings) };
}

/** "the second one" -> shown[1]; "the last one" -> the last shown item. */
export function pickOrdinal<T>(list: T[] | undefined, ordinal: number | undefined): T | undefined {
  if (!list?.length || ordinal === undefined) return undefined;
  return ordinal < 0 ? list.at(ordinal) : list[ordinal];
}
