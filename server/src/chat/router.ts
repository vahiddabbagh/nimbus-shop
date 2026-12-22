import { cartItems } from '../cart.js';
import { getProduct, resolveProduct, searchProducts, similarProducts, type ProductDto } from '../catalog.js';
import type { ProductRow } from '../db.js';
import { extract, initExtraction, toProductQuery, type Entities, type Extraction } from './entities.js';
import { answerQuestion, initAnswers, namesAspect, QUESTION_WORDS, questionAbout } from './answers.js';
import { IntentIndex } from './intentIndex.js';
import { SPEC_LABELS } from '../productInfo.js';
import type { IntentName } from './intents.js';
import { applyRelative, filtersOf, mergeFilters, pickOrdinal, statsOf, type ChatState, type PendingIntent, type SearchFilters } from './state.js';

export interface ChatContext {
  /** product the user is currently viewing, for "add this to cart" */
  productId?: number;
  cartId: string | null;
  loggedIn: boolean;
  /** memory of the current chat, as returned with the previous reply */
  state?: ChatState;
}

export interface ChatReply {
  intent: IntentName | 'unknown';
  confidence: number;
  reply: string;
  /** SPA route to open */
  navigate?: string;
  /** API request the bot mapped the message to; the client runs it with the user's own auth/cart. */
  api?: { method: 'GET' | 'POST' | 'DELETE' | 'PATCH'; path: string; body?: unknown };
  products?: ProductDto[];
  suggestions?: string[];
  /** parameters the assistant extracted, shown to the user as chips */
  understood?: string[];
  /** memory for the next message of this chat; the client sends it back unchanged */
  state: ChatState;
  debug?: unknown;
}

const MIN_CONFIDENCE = 0.6;
const RESOLVE_MIN = 0.55;

const EXAMPLES = ['red running shoes under $80', 'cheapest wireless headphones', 'what is on sale?', 'add the yoga mat to my cart'];

const FAQ = {
  shipping: 'Standard shipping takes 3–5 business days and costs $7.99. Orders over $100 ship free. We ship to most countries; international delivery takes 7–14 days.',
  returns: 'You can return any unused item within 30 days for a full refund. Start a return from your order page or contact support with your order number.',
  payment: 'This demo store takes no payment: just fill in your shipping details at checkout and your order is placed.',
  contact: 'You can reach our support team at support@example.com, Monday to Friday, 9am–6pm.',
};

const SEARCH_INTENTS = new Set<IntentName>(['search_products', 'deals', 'new_arrivals', 'best_rated', 'refine_search']);
const PRODUCT_INTENTS = new Set<IntentName>(['add_to_cart', 'product_details', 'recommend_similar']);
/** words that ask for the whole store, so a message without a product is still a fresh search */
const WHOLE_STORE = /\b(everything|all products|all items|whole store|catalog|catalogue|anything at all)\b/i;
/** "it", "this", "that one", "them": the product already being talked about */
const POINTS_BACK = /\b(this|it|that|those|these|them|another|same)\b/i;
const QUESTION_START = /^(does|do|is|are|can|could|will|would|how|what|which|has|have)\b/i;

let index: IntentIndex | null = null;
export async function initChat(brands: string[]) {
  await initExtraction(brands);
  await initAnswers();
  index = await IntentIndex.load();
  console.log(`[chat] ${index.size} intent utterances loaded`);
}

const SORT_LABEL = { price_asc: 'cheapest first', price_desc: 'most expensive first', rating: 'best rated first', newest: 'newest first' };

function chips(e: Entities): string[] {
  const c: string[] = [];
  if (e.q) c.push(`"${e.q}"`);
  if (e.category) c.push(`category: ${e.category}`);
  if (e.color) c.push(`colour: ${e.color}`);
  if (e.brand) c.push(`brand: ${e.brand}`);
  if (e.minPrice !== undefined && e.maxPrice !== undefined) c.push(`$${e.minPrice}-$${e.maxPrice}`);
  else if (e.maxPrice !== undefined) c.push(`max $${e.maxPrice}`);
  else if (e.minPrice !== undefined) c.push(`min $${e.minPrice}`);
  if (e.minRating !== undefined) c.push(`${e.minRating}+ stars`);
  if (e.onSale) c.push('on sale');
  if (e.sort) c.push(SORT_LABEL[e.sort]);
  if (e.quantity !== undefined) c.push(`qty ${e.quantity}`);
  if (e.orderId !== undefined) c.push(`order #${e.orderId}`);
  return c;
}

function describe(e: SearchFilters): string {
  const parts: string[] = [];
  if (e.onSale) parts.push('on sale');
  if (e.color) parts.push(e.color);
  if (e.brand) parts.push(e.brand);
  if (e.q) parts.push(e.q);
  else if (e.category) parts.push(e.category);
  let s = parts.join(' ') || 'products';
  if (e.minPrice !== undefined && e.maxPrice !== undefined) s += ` between $${e.minPrice} and $${e.maxPrice}`;
  else if (e.maxPrice !== undefined) s += ` under $${e.maxPrice}`;
  else if (e.minPrice !== undefined) s += ` over $${e.minPrice}`;
  if (e.minRating) s += ` rated ${e.minRating}+ stars`;
  if (e.sort) s += `, ${SORT_LABEL[e.sort]}`;
  return s;
}

const hasSearchParams = (e: Entities, ex: Extraction) =>
  !!(e.q || e.category || e.color || e.brand || e.minPrice !== undefined || e.maxPrice !== undefined || e.minRating !== undefined || e.onSale || e.sort || ex.relative);

export async function handleMessage(message: string, ctx: ChatContext): Promise<ChatReply> {
  if (!index) throw new Error('Chat not initialised');
  const prev: ChatState = ctx.state ?? {};
  // 1. parameters first, 2. intent on the masked message, 3. map both (plus the chat's memory) to an API request
  const ex = await extract(message);
  const entities = ex.entities;
  const m = await index.classify(ex.masked || message);
  const debug: Record<string, unknown> = { masked: ex.masked, entities, ordinal: ex.ordinal, relative: ex.relative, spans: ex.spans, numbers: ex.numbers, nearest: m.nearest, margin: Number(m.margin.toFixed(3)) };
  const confidence = Number(m.score.toFixed(3));

  // Memory carries over by default; a pending question only lives for one turn.
  const next: ChatState = { filters: prev.filters, shown: prev.shown, stats: prev.stats, focus: prev.focus };
  let intent: IntentName | 'unknown' = m.score >= MIN_CONFIDENCE ? m.intent : 'unknown';
  let understood = chips(entities);
  const done = (r: Omit<ChatReply, 'intent' | 'confidence' | 'debug' | 'state'>): ChatReply => ({
    intent, confidence, debug, ...(understood.length ? { understood } : {}), ...r, state: next,
  });

  // --- answers to the bot's own question ("Which product?" -> "the yoga mat" / "the second one") ---
  let chosen: ProductRow | undefined;
  let quantity = entities.quantity;
  /** the product question as asked; the product's own name is removed once we know the product */
  let question = message;
  if (prev.pending) {
    const p = prev.pending;
    const plausible = intent === 'unknown' || intent === p.intent || ['search_products', 'product_details', 'refine_search'].includes(intent);
    if (plausible && p.need === 'orderId') {
      const n = entities.orderId ?? ex.numbers.find((x) => Number.isInteger(x.value))?.value;
      if (n !== undefined) { intent = 'track_order'; entities.orderId = n; understood = chips(entities); }
    }
    if (plausible && p.need === 'product') {
      chosen = p.intent === 'remove_from_cart' ? undefined : await findProduct(ex, prev, undefined, false);
      if (chosen || p.intent === 'remove_from_cart') intent = p.intent;
      quantity ??= p.quantity;
      if (chosen && p.question) question = p.question;
    }
  }

  // --- short follow-ups the index is unsure about: "black", "under 100", "the second one" ---
  if (intent === 'unknown' && prev.filters && hasSearchParams(entities, ex) && ex.ordinal === undefined) intent = 'refine_search';
  if (intent === 'unknown' && ex.ordinal !== undefined && prev.shown?.length) intent = 'product_details';
  // "what about the battery?" right after a product question continues it, rather than searching for batteries
  if (prev.asking && prev.focus && ex.ordinal === undefined && namesAspect(message) && (intent === 'unknown' || SEARCH_INTENTS.has(intent))) {
    intent = 'product_question';
  }
  // "warranty?" / "dishwasher safe?" while a product is open or being discussed
  if (intent === 'unknown' && (ctx.productId || prev.focus) && namesAspect(message)) intent = 'product_question';
  // "does the robot vacuum work on carpet?": a yes/no or how question about a product we can name is a product question
  const aboutAProduct = ex.spans.some((s) => s.slot === 'product') || !!ctx.productId || !!prev.focus;
  if (intent === 'unknown' && aboutAProduct && QUESTION_START.test(message.trim())) intent = 'product_question';

  if (intent === 'unknown') {
    return done({
      reply: "Sorry, I didn't quite get that. I can find products, manage your cart and answer shipping or return questions. Try one of these:",
      suggestions: EXAMPLES,
    });
  }

  // A message with hard filters (price, sort, rating, sale) is a catalog query, never a single-product lookup.
  const hasFilters = entities.minPrice !== undefined || entities.maxPrice !== undefined || entities.minRating !== undefined || entities.sort || entities.onSale;
  if (intent === 'product_details' && hasFilters && ex.ordinal === undefined && !chosen) intent = 'search_products';

  // "the red one" / "the cheaper one" right after a list picks from that list instead of searching again
  if (!chosen && prev.shown?.length && /\b(the|that|this) (<color>|<brand>|<relative>) one\b/.test(ex.masked)) {
    chosen = pickByAttribute(prev.shown, entities, ex);
    if (chosen && (SEARCH_INTENTS.has(intent) || intent === 'product_details')) intent = 'product_details';
  }

  const search = async (kind: IntentName): Promise<ChatReply> => {
    intent = kind;
    const cur = filtersOf(entities);
    if (kind === 'deals') cur.onSale = true;
    if (kind === 'new_arrivals') cur.sort ??= 'newest';
    if (kind === 'best_rated') cur.sort ??= 'rating';

    // A follow-up builds on the last search (or on the product being discussed: "do you have it in blue?").
    const focus = prev.focus ? getProduct(prev.focus) : undefined;
    const base: SearchFilters | undefined = prev.filters ?? (focus ? await subjectOf(focus) : undefined);
    const subject = !!(entities.q || entities.category);
    const refine = !!base && !WHOLE_STORE.test(message) && (kind === 'refine_search' || !subject);
    let f = refine ? mergeFilters(base!, cur) : cur;
    if (ex.relative) f = applyRelative(f, ex.relative, refine && !subject ? prev.stats : undefined);
    if (kind === 'refine_search' && !refine) intent = 'search_products';

    const results = await searchProducts({
      q: f.q, category: f.category, color: f.color, brand: f.brand, minPrice: f.minPrice, maxPrice: f.maxPrice,
      minRating: f.minRating, onSale: f.onSale, sort: f.sort,
    });
    // "what else?" with nothing new: list the ones not shown yet
    const unchanged = refine && JSON.stringify(f) === JSON.stringify(prev.filters);
    const listed = unchanged ? results.filter((p) => !prev.shown?.includes(p.id)) : results;

    // an empty result keeps the previous list in memory, so "the first one" still means something
    if (results.length) {
      next.filters = f;
      next.shown = results.slice(0, 20).map((p) => p.id);
      next.stats = statsOf(results);
      next.focus = results.length === 1 ? results[0].id : undefined;
    }
    understood = chips(f);

    const qs = toProductQuery(f).toString();
    const what = describe(f);
    const lead = refine ? 'Updated: ' : '';
    return done({
      reply: unchanged
        ? listed.length ? `Here are more ${what}.` : `That's everything I have for ${what}.`
        : results.length
          ? `${lead}${results.length === 1 ? 'here is 1 result' : `here are ${results.length} results`} for ${what}.`.replace(/^./, (c) => c.toUpperCase())
          : `I couldn't find any ${what}. I've opened the catalog so you can adjust the filters.`,
      navigate: `/products${qs ? '?' + qs : ''}`,
      api: { method: 'GET', path: `/api/products${qs ? '?' + qs : ''}` },
      products: listed.slice(0, 4),
      suggestions: results.length ? undefined : refine ? ['start over', 'show me all products'] : ['show me all products', 'what is on sale?'],
    });
  };

  if (SEARCH_INTENTS.has(intent)) return search(intent);

  if (intent === 'product_question') {
    // look the product up by its own words only: "is the rain jacket waterproof" -> "rain jacket"
    const ref = ex.ref.split(' ').filter((w) => w && !QUESTION_WORDS.has(w)).join(' ');
    const product = chosen ?? (await findProduct({ ...ex, ref }, prev, ctx.productId, true));
    if (!product) {
      if (ex.ordinal !== undefined) {
        return done({ reply: prev.shown?.length ? `I only showed ${prev.shown.length} items. Which one do you mean?` : "I haven't shown you a list yet. Which product is your question about?" });
      }
      next.pending = { intent: 'product_question', need: 'product', question };
      return done({ reply: 'Which product is your question about?', suggestions: prev.shown?.length ? ['the first one'] : undefined });
    }
    next.focus = product.id;
    next.asking = true;
    const mentions = ex.spans.filter((s) => s.slot === 'product' || s.slot === 'brand').map((s) => s.text);
    const answer = await answerQuestion(product, questionAbout(question, product.name, chosen && prev.pending ? [] : mentions));
    debug.answer = answer.debug;
    understood = [product.name, ...(answer.aspect ? [`about: ${SPEC_LABELS[answer.aspect].toLowerCase()}`] : []), `source: ${answer.source}`];
    return done({
      reply: answer.reply,
      navigate: `/products/${product.id}`,
      api: { method: 'GET', path: `/api/products/${product.id}` },
      suggestions: answer.source === 'none' ? ['contact support'] : undefined,
    });
  }

  if (PRODUCT_INTENTS.has(intent)) {
    const product = chosen ?? (await findProduct(ex, prev, ctx.productId, true));
    if (!product && ex.ordinal !== undefined) {
      return done(prev.shown?.length
        ? { reply: `I only showed ${prev.shown.length} item${prev.shown.length > 1 ? 's' : ''}. Which one do you mean?` }
        : { reply: "I haven't shown you a list yet. Search for something first, e.g. \"show me headphones\".", suggestions: ['show me headphones'] });
    }
    // "show me the hoodie" with no single matching product is really a catalog search
    if (!product && intent === 'product_details' && (entities.q || entities.category)) return search('search_products');
    if (!product) {
      next.pending = { intent: intent as PendingIntent, need: 'product', ...(quantity ? { quantity } : {}) };
      const several = (prev.shown?.length ?? 0) > 1;
      return done({
        reply: several
          ? `Which one? Say "the first one", "the second one"… or its name.`
          : intent === 'add_to_cart' ? 'Which product would you like to add? Tell me its name, e.g. "the yoga mat".' : 'Which product do you mean? Tell me its name.',
        suggestions: several ? ['the first one', 'the second one'] : ['show me headphones'],
      });
    }
    next.focus = product.id;
    if (intent === 'recommend_similar') {
      const similar = similarProducts(product.id, 12);
      next.shown = similar.map((p) => p.id);
      next.stats = statsOf(similar);
      return done({
        reply: `Here are products similar to ${product.name}.`,
        navigate: `/products?similarTo=${product.id}`,
        api: { method: 'GET', path: `/api/products?similarTo=${product.id}` },
        products: similar.slice(0, 4),
      });
    }
    if (intent === 'product_details') {
      return done({
        reply: `Here's ${product.name}: $${product.price.toFixed(2)}, rated ${product.rating}★${product.stock ? '' : ' (out of stock)'}.`,
        navigate: `/products/${product.id}`,
        api: { method: 'GET', path: `/api/products/${product.id}` },
        suggestions: ['add it to my cart', 'show me something similar'],
      });
    }
    const qty = quantity ?? 1;
    if (product.stock < qty) return done({ reply: `Sorry, only ${product.stock} of ${product.name} left in stock.` });
    return done({
      reply: `Added ${qty > 1 ? qty + ' × ' : ''}${product.name} to your cart.`,
      navigate: '/cart',
      api: { method: 'POST', path: '/api/cart/items', body: { productId: product.id, quantity: qty } },
      suggestions: ['checkout', 'show me something similar'],
    });
  }

  switch (intent) {
    case 'remove_from_cart': {
      const items = ctx.cartId ? cartItems(ctx.cartId) : [];
      if (!items.length) return done({ reply: 'Your cart is empty, so there is nothing to remove.', navigate: '/cart' });
      const ref = ex.ref;
      let target = pickOrdinal(items, ex.ordinal);
      if (!target && !ref && items.length === 1) target = items[0];
      if (!target && !ref) {
        const current = ctx.productId ?? prev.focus;
        target = items.find((i) => i.id === current);
      }
      if (!target && ref) {
        const hit = await resolveProduct(ref, items.map((i) => i.id));
        if (hit && hit.score >= 0.5) target = items.find((i) => i.id === hit.product.id);
      }
      if (!target) {
        next.pending = { intent: 'remove_from_cart', need: 'product' };
        return done({ reply: 'Which item should I remove? Tell me its name.', navigate: '/cart' });
      }
      if (next.focus === target.id) next.focus = undefined;
      return done({
        reply: `Removed ${target.name} from your cart.`,
        navigate: '/cart',
        api: { method: 'DELETE', path: `/api/cart/items/${target.id}` },
      });
    }

    case 'clear_cart':
      return done({ reply: 'Your cart has been emptied.', navigate: '/cart', api: { method: 'DELETE', path: '/api/cart' } });

    case 'view_cart': {
      const items = ctx.cartId ? cartItems(ctx.cartId) : [];
      const n = items.reduce((s, i) => s + i.quantity, 0);
      return done({ reply: n ? `You have ${n} item${n > 1 ? 's' : ''} in your cart.` : 'Your cart is empty.', navigate: '/cart' });
    }

    case 'checkout': {
      const items = ctx.cartId ? cartItems(ctx.cartId) : [];
      if (!items.length) return done({ reply: 'Your cart is empty. Add something first!', navigate: '/products', suggestions: ['show me best rated products'] });
      return done({ reply: 'Taking you to checkout.', navigate: '/checkout' });
    }

    case 'track_order':
      if (!entities.orderId) next.pending = { intent: 'track_order', need: 'orderId' };
      return done({
        reply: entities.orderId ? `Looking up order #${entities.orderId}.` : "What's your order number?",
        navigate: entities.orderId ? `/track?order=${entities.orderId}` : '/track',
      });
    case 'view_orders':
      return done({ reply: ctx.loggedIn ? 'Here are your orders.' : 'Please sign in to see your orders.', navigate: ctx.loggedIn ? '/orders' : '/login?next=/orders' });

    case 'reset':
      for (const k of Object.keys(next) as (keyof ChatState)[]) delete next[k];
      understood = [];
      return done({ reply: "OK, let's start fresh. What are you looking for?", navigate: '/products', suggestions: EXAMPLES });

    case 'shipping_info': return done({ reply: FAQ.shipping, navigate: '/help#shipping' });
    case 'returns_info': return done({ reply: FAQ.returns, navigate: '/help#returns' });
    case 'payment_info': return done({ reply: FAQ.payment, navigate: '/help#payment' });
    case 'contact_support': return done({ reply: FAQ.contact, navigate: '/help#contact' });

    case 'go_home': return done({ reply: 'Heading home.', navigate: '/' });
    case 'go_login': return done({ reply: ctx.loggedIn ? 'You are already signed in.' : 'Opening the sign in page.', navigate: ctx.loggedIn ? '/orders' : '/login' });
    case 'go_register': return done({ reply: 'Opening the sign up page.', navigate: '/register' });

    case 'greeting': return done({ reply: 'Hi! 👋 I can help you find products, manage your cart and track orders. What are you looking for?', suggestions: EXAMPLES });
    case 'thanks': return done({ reply: "You're welcome! Anything else I can help with?" });
    case 'goodbye': return done({ reply: 'Bye! Happy shopping 🛍️' });
    case 'help':
    default:
      return done({
        reply: 'I turn what you type into store actions: search and filter products, add or remove cart items, open checkout, track orders and answer shipping or return questions. Try:',
        suggestions: [...EXAMPLES, 'where is order #12?'],
      });
  }
}

/**
 * Which product the message means, in order:
 *  1. an ordinal into the list shown last ("the second one")
 *  2. "it" / "this" / no description: the open product page, then the product being discussed, then a single result
 *  3. a description ("the red one", "the leather wallet"): first among the products just shown, then the whole catalog
 */
async function findProduct(ex: Extraction, prev: ChatState, pageProductId: number | undefined, allowPointer: boolean): Promise<ProductRow | undefined> {
  const byOrdinal = pickOrdinal(prev.shown, ex.ordinal);
  if (byOrdinal) return getProduct(byOrdinal);
  if (ex.ordinal !== undefined) return undefined;

  const pointer = allowPointer ? (pageProductId ?? prev.focus ?? (prev.shown?.length === 1 ? prev.shown[0] : undefined)) : undefined;
  const ref = ex.ref;
  if (!ref) return pointer ? getProduct(pointer) : undefined;
  // "add this hoodie" on the hoodie's page, "the red one" from the list: the conversation's products win unless
  // the catalog has a clearly better match ("the oxford shoes" while talking about running shoes)
  const near = [...new Set([...(pointer ? [pointer] : []), ...(prev.shown ?? [])])];
  const nearHit = near.length ? await resolveProduct(ref, near) : null;
  const hit = await resolveProduct(ref);
  if (nearHit && nearHit.score >= RESOLVE_MIN && nearHit.score >= (hit?.score ?? 0) - 0.05) return nearHit.product;
  if (hit && hit.score >= RESOLVE_MIN) return hit.product;
  return pointer && POINTS_BACK.test(ex.masked) ? getProduct(pointer) : undefined;
}

/** Picks from the last list by colour, brand or a relative word: "the red one", "the Sonic one", "the cheaper one". */
function pickByAttribute(shown: number[], e: Entities, ex: Extraction): ProductRow | undefined {
  let list = shown.map((id) => getProduct(id)).filter((p): p is ProductRow => !!p);
  if (e.color) list = list.filter((p) => p.color === e.color);
  if (e.brand) list = list.filter((p) => p.brand.toLowerCase() === e.brand!.toLowerCase());
  if (!list.length) return undefined;
  if (ex.relative === 'cheaper') return list.reduce((a, b) => (b.price < a.price ? b : a));
  if (ex.relative === 'pricier') return list.reduce((a, b) => (b.price > a.price ? b : a));
  if (ex.relative === 'better') return list.reduce((a, b) => (b.rating > a.rating ? b : a));
  return list[0];
}

/** The product words of a product, for follow-ups about it: "do you have it in blue?" -> jackets in blue. */
async function subjectOf(p: ProductRow): Promise<SearchFilters> {
  const words = (await extract(p.name)).spans.filter((s) => s.slot === 'product').map((s) => s.value.replace(/ \(.*\)$/, ''));
  return { category: p.category, ...(words.length ? { q: words.join(' ') } : {}) };
}
