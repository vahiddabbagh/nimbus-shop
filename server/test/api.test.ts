import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Server } from 'node:http';

process.env.DB_FILE = ':memory:';
const { seedIfEmpty } = await import('../src/seed.js');
const { indexProducts } = await import('../src/catalog.js');
const { createApp } = await import('../src/app.js');

let server: Server;
let base = '';
const cart = 'guest-cart-0001';
const call = async (path: string, init: RequestInit = {}, headers: Record<string, string> = {}) => {
  const r = await fetch(base + path, {
    ...init,
    headers: { 'content-type': 'application/json', 'x-cart-id': cart, ...headers },
  });
  return { status: r.status, body: (await r.json()) as any };
};

beforeAll(async () => {
  process.env.EMBEDDER = 'hash'; // keep API tests fast and offline
  seedIfEmpty();
  await indexProducts();
  await new Promise<void>((res) => (server = createApp().listen(0, res)));
  base = `http://localhost:${(server.address() as { port: number }).port}`;
}, 60_000);
afterAll(() => server.close());

describe('shop API', () => {
  it('filters products', async () => {
    const { body } = await call('/api/products?category=shoes&maxPrice=60&sort=price_asc');
    expect(body.products.length).toBeGreaterThan(0);
    expect(body.products.every((p: any) => p.category === 'shoes' && p.price <= 60)).toBe(true);
    const prices = body.products.map((p: any) => p.price);
    expect(prices).toEqual([...prices].sort((a, b) => a - b));
  });

  it('runs the guest cart -> order flow without payment', async () => {
    let r = await call('/api/cart/items', { method: 'POST', body: JSON.stringify({ productId: 1, quantity: 2 }) });
    expect(r.status).toBe(201);
    expect(r.body.count).toBe(2);
    r = await call('/api/orders', { method: 'POST', body: JSON.stringify({ name: 'Ann', email: 'Ann@Example.com', address: '1 Main St', city: 'Paris', postalCode: '75001', country: 'France' }) });
    expect(r.status).toBe(201);
    const id = r.body.order.id;
    expect((await call('/api/cart')).body.count).toBe(0);
    expect((await call(`/api/orders/${id}`)).status).toBe(404);
    expect((await call(`/api/orders/${id}?email=ann@example.com`)).status).toBe(200);
  });

  it('rejects an empty checkout and over-stock quantities', async () => {
    const e = await call('/api/orders', { method: 'POST', body: JSON.stringify({ name: 'A', email: 'a@b.co', address: '123', city: 'X', postalCode: '123', country: 'XX' }) }, { 'x-cart-id': 'empty-cart-0001' });
    expect(e.status).toBe(400);
    const s = await call('/api/cart/items', { method: 'POST', body: JSON.stringify({ productId: 1, quantity: 99 }) }, { 'x-cart-id': 'empty-cart-0001' });
    expect(s.status).toBe(409);
  });

  it('registers, merges the guest cart and lists orders', async () => {
    await call('/api/cart/items', { method: 'POST', body: JSON.stringify({ productId: 5 }) }, { 'x-cart-id': 'merge-cart-0001' });
    const reg = await call('/api/auth/register', { method: 'POST', body: JSON.stringify({ name: 'Bob', email: 'bob@example.com', password: 'secret123', cartId: 'merge-cart-0001' }) });
    expect(reg.status).toBe(201);
    const auth = { authorization: `Bearer ${reg.body.token}` };
    expect((await call('/api/cart', {}, auth)).body.count).toBe(1);
    expect((await call('/api/auth/login', { method: 'POST', body: JSON.stringify({ email: 'bob@example.com', password: 'wrong-pass' }) })).status).toBe(401);
    expect((await call('/api/orders')).status).toBe(401);
    expect((await call('/api/orders', {}, auth)).status).toBe(200);
  });
});
