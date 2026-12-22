import { beforeAll, describe, expect, it } from 'vitest';

process.env.DB_FILE = ':memory:';
const { seedIfEmpty } = await import('../src/seed.js');
const { indexProducts, brands } = await import('../src/catalog.js');
const { initChat, handleMessage } = await import('../src/chat/router.js');

const ctx = { cartId: null, loggedIn: false };

beforeAll(async () => {
  seedIfEmpty();
  await indexProducts();
  await initChat(brands());
}, 120_000);

// Phrasings deliberately different from the generated templates.
const cases: [string, string][] = [
  ['got any red sneakers for under fifty bucks?', 'search_products'],
  ['I would love a pair of hiking boots', 'search_products'],
  ['headphones sorted cheapest first', 'search_products'],
  ['are there any discounts today', 'deals'],
  ['whats new', 'new_arrivals'],
  ['throw the yoga mat in my cart', 'add_to_cart'],
  ['I changed my mind about the hoodie, take it out', 'remove_from_cart'],
  ['whats in my basket', 'view_cart'],
  ['ready to pay', 'checkout'],
  ['where is my parcel', 'track_order'],
  ['can I get my money back', 'returns_info'],
  ['how long until it arrives', 'shipping_info'],
  ['hey', 'greeting'],
  ['thx', 'thanks'],
  ['show me all phones max price 200', 'search_products'],
  ['cellphones 500 tops', 'search_products'],
  ['do you have a notebook under 1000?', 'search_products'],
  ['kicks for running', 'search_products'],
  ['tell me about the rain jacket', 'product_details'],
  ['similar to the yoga mat', 'recommend_similar'],
  ['take the sneakers out of my cart', 'remove_from_cart'],
  ['drop the sneakers in my cart', 'add_to_cart'],
  ['add 3 of those mugs', 'add_to_cart'],
  ['where is order 37', 'track_order'],
];

describe('intent routing', () => {
  it.each(cases)('%s -> %s', async (text, intent) => {
    expect((await handleMessage(text, ctx)).intent).toBe(intent);
  });

  it('rejects off-topic text', async () => {
    expect((await handleMessage("what's the capital of France", ctx)).intent).toBe('unknown');
  });

  it('maps a search to a products API request and runs it', async () => {
    const r = await handleMessage('red running shoes under $100', ctx);
    expect(r.navigate).toContain('/products?');
    expect(r.navigate).toContain('maxPrice=100');
    expect(r.navigate).toContain('color=red');
    expect(r.products?.every((p) => p.color === 'red' && p.price <= 100)).toBe(true);
  });

  it('turns the reported example into the right API call', async () => {
    const r = await handleMessage('show me all phones max price 200', ctx);
    expect(r.api?.path).toBe('/api/products?q=phone&category=electronics&maxPrice=200');
    expect(r.understood).toContain('max $200');
  });

  it('picks up "it" from the product the chat was talking about', async () => {
    const a = await handleMessage('tell me about the rain jacket', ctx);
    const b = await handleMessage('add it to my cart', { ...ctx, state: a.state });
    expect(b.api?.body).toMatchObject({ productId: a.state.focus });
  });

  it('resolves a product name to a cart API call', async () => {
    const r = await handleMessage('add 2 yoga mats to my cart', ctx);
    expect(r.api).toMatchObject({ method: 'POST', path: '/api/cart/items', body: { quantity: 2 } });
  });
});

/** Runs a conversation, passing each reply's state into the next message, as the chat widget does. */
async function talk(...messages: string[]) {
  const replies = [];
  let state;
  for (const m of messages) {
    const r = await handleMessage(m, { ...ctx, state });
    state = r.state;
    replies.push(r);
  }
  return replies;
}

describe('conversation memory', () => {
  it('refines the previous search with a colour, a budget and a new subject', async () => {
    const [, b, c, d] = await talk('show me sneakers', 'only the red ones', 'under 100 instead', 'what about hoodies?');
    expect(b.intent).toBe('refine_search');
    expect(b.api?.path).toBe('/api/products?q=sneakers&category=shoes&color=red');
    expect(c.api?.path).toBe('/api/products?q=sneakers&category=shoes&color=red&maxPrice=100');
    // a new subject keeps the budget but drops the colour of the old one
    expect(d.api?.path).toBe('/api/products?q=hoodie&category=clothing&maxPrice=100');
  });

  it('reads a bare value as a follow-up only when there is something to follow', async () => {
    const [, b] = await talk('electronics under 300', 'black');
    expect(b.api?.path).toContain('category=electronics&color=black&maxPrice=300');
    const [fresh] = await talk('under 50');
    expect(fresh.api?.path).toBe('/api/products?maxPrice=50');
  });

  it('makes "cheaper" and "better rated" relative to the results shown', async () => {
    const [a, b] = await talk('electronics', 'cheaper');
    expect(b.state.filters?.maxPrice).toBe(a.state.stats?.medianPrice);
    expect(b.products?.every((p) => p.price <= a.state.stats!.medianPrice)).toBe(true);
    const [, d] = await talk('running shoes', 'better rated');
    expect(d.state.filters).toMatchObject({ minRating: 4.5, sort: 'rating' });
  });

  it('resolves "the second one", "the last one" and "the cheaper one" against the list shown', async () => {
    const [a, b, c] = await talk('headphones', 'tell me about the second one', 'add the last one');
    expect(b.intent).toBe('product_details');
    expect(b.api?.path).toBe(`/api/products/${a.state.shown![1]}`);
    expect(c.api?.body).toMatchObject({ productId: a.state.shown!.at(-1) });
    const [d, e] = await talk('headphones', 'the cheaper one');
    const cheapest = d.products!.reduce((x, y) => (y.price < x.price ? y : x));
    expect(e.api?.path).toBe(`/api/products/${cheapest.id}`);
  });

  it('uses "it" and "them" for the product being discussed', async () => {
    const [, , c] = await talk('headphones', 'the first one', 'add two of them');
    expect(c.api).toMatchObject({ method: 'POST', body: { quantity: 2 } });
  });

  it('answers its own question on the next turn', async () => {
    const [a, b] = await talk('add to cart', 'the yoga mat');
    expect(a.state.pending).toMatchObject({ intent: 'add_to_cart', need: 'product' });
    expect(b.intent).toBe('add_to_cart');
    expect(b.api?.method).toBe('POST');
    const [, d] = await talk('track my order', '37');
    expect(d.navigate).toBe('/track?order=37');
  });

  it('forgets on "start over" and says so when there is no list to point at', async () => {
    const [, b, c] = await talk('show me sneakers', 'start over', 'the first one');
    expect(b.intent).toBe('reset');
    expect(b.state).toEqual({});
    expect(c.reply).toMatch(/haven't shown/);
  });

  it('keeps the last list when a refinement finds nothing', async () => {
    const [a, b] = await talk('headphones', 'under 5');
    expect(b.products).toHaveLength(0);
    expect(b.state.shown).toEqual(a.state.shown);
  });
});

describe('product questions', () => {
  const ask = async (...messages: string[]) => (await talk(...messages)).at(-1)!;

  it('answers from a spec, about the product being discussed', async () => {
    const r = await ask('tell me about the rain jacket', 'does it have a warranty?');
    expect(r.intent).toBe('product_question');
    expect(r.reply).toMatch(/2 years/);
    expect(r.understood).toContain('source: spec');
  });

  it('quotes the details when there is no spec for it', async () => {
    expect((await ask('does the studio wireless headphones have a guarantee?')).reply).toMatch(/2-year limited warranty/);
    expect((await ask('does the bike come with pedals?')).reply).toMatch(/Pedals are not included/);
    expect((await ask('is the power bank allowed on a plane?')).reply).toMatch(/airplane cabin/);
    expect((await ask('are the oxford shoes made in portugal?')).reply).toMatch(/Portugal/);
  });

  it('falls back to store policy for warranty, and admits when it does not know', async () => {
    const p = await ask('does the foam roller have a warranty?');
    expect(p.understood).toContain('source: policy');
    expect(p.reply).toMatch(/store policy/);
    const n = await ask('is the baseball cap waterproof?');
    expect(n.understood).toContain('source: none');
    expect(n.reply).toMatch(/don't mention/);
  });

  it('works with list positions and follow-ups', async () => {
    const [list, a, b] = await talk('headphones', 'does the second one have a warranty?', 'is it waterproof?');
    expect(a.navigate).toBe(`/products/${list.state.shown![1]}`);
    expect(b.navigate).toBe(a.navigate);
    const c = await ask('tell me about the rain jacket', 'is it waterproof?', 'what about the battery?');
    expect(c.intent).toBe('product_question');
  });

  it('asks which product when it cannot tell, then answers', async () => {
    const [a, b] = await talk('is it dishwasher safe?', 'the coffee mugs');
    expect(a.state.pending).toMatchObject({ intent: 'product_question', need: 'product' });
    expect(b.reply).toMatch(/Dishwasher and microwave safe/);
  });

  it('uses the open product page', async () => {
    const { db } = await import('../src/db.js');
    const { id } = db.prepare('SELECT id FROM products WHERE name = ?').get('Minimalist Analog Watch') as { id: number };
    const r = await handleMessage('can I take it swimming?', { ...ctx, productId: id });
    expect(r.intent).toBe('product_question');
    expect(r.reply).toMatch(/swim safe/);
  });
});
