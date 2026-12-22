import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { db, tx, type ProductRow } from '../db.js';
import { authOptional, authRequired, signToken, userOf } from '../auth.js';
import { cartIdFor, cartView, mergeGuestCart, round } from '../cart.js';
import { getProduct, searchProducts, similarProducts, toDto, type ProductQuery } from '../catalog.js';
import { CATEGORIES } from '../seed.js';
import { COLORS } from '../chat/vocab.js';

export const api = Router();
api.use(authOptional);

const bad = (message: string) => ({ error: message });

// ---------- auth ----------
const credentials = z.object({
  email: z.string().email().max(200).transform((s) => s.toLowerCase()),
  password: z.string().min(8).max(100),
});

api.post('/auth/register', (req, res) => {
  const body = credentials.extend({ name: z.string().trim().min(1).max(100), cartId: z.string().optional() }).safeParse(req.body);
  if (!body.success) return res.status(400).json(bad(body.error.issues[0].message));
  const { email, password, name, cartId } = body.data;
  if (db.prepare('SELECT 1 FROM users WHERE email = ?').get(email)) return res.status(409).json(bad('Email already registered'));
  const r = db.prepare('INSERT INTO users (email, name, password_hash) VALUES (?,?,?)').run(email, name, bcrypt.hashSync(password, 10));
  const user = { id: Number(r.lastInsertRowid), email, name };
  res.status(201).json({ token: signToken(user), user, cartId: mergeGuestCart(user.id, cartId) });
});

api.post('/auth/login', (req, res) => {
  const body = credentials.extend({ cartId: z.string().optional() }).safeParse(req.body);
  if (!body.success) return res.status(400).json(bad(body.error.issues[0].message));
  const row = db.prepare('SELECT * FROM users WHERE email = ?').get(body.data.email) as
    | { id: number; email: string; name: string; password_hash: string }
    | undefined;
  if (!row || !bcrypt.compareSync(body.data.password, row.password_hash)) return res.status(401).json(bad('Invalid email or password'));
  const user = { id: row.id, email: row.email, name: row.name };
  res.json({ token: signToken(user), user, cartId: mergeGuestCart(user.id, body.data.cartId) });
});

api.get('/auth/me', authRequired, (_req, res) => res.json({ user: userOf(res) }));

// ---------- catalog ----------
const productQuery = z.object({
  q: z.string().max(200).optional(),
  category: z.string().optional(),
  color: z.string().optional(),
  brand: z.string().optional(),
  minPrice: z.coerce.number().min(0).optional(),
  maxPrice: z.coerce.number().min(0).optional(),
  minRating: z.coerce.number().min(0).max(5).optional(),
  onSale: z.enum(['true', 'false']).optional(),
  sort: z.enum(['price_asc', 'price_desc', 'rating', 'newest']).optional(),
  similarTo: z.coerce.number().int().optional(),
});

api.get('/products', async (req, res) => {
  const parsed = productQuery.safeParse(req.query);
  if (!parsed.success) return res.status(400).json(bad(parsed.error.issues[0].message));
  const { onSale, similarTo, ...rest } = parsed.data;
  if (similarTo) return res.json({ products: similarProducts(similarTo, 12), total: 12, filters: parsed.data });
  const products = await searchProducts({ ...rest, onSale: onSale === 'true' } as ProductQuery);
  res.json({ products, total: products.length, filters: parsed.data });
});

api.get('/products/:id', (req, res) => {
  const p = getProduct(Number(req.params.id));
  if (!p) return res.status(404).json(bad('Product not found'));
  res.json({ product: toDto(p), similar: similarProducts(p.id, 4) });
});

api.get('/meta', (_req, res) => {
  const counts = db.prepare('SELECT category, COUNT(*) n FROM products GROUP BY category').all() as { category: string; n: number }[];
  const price = db.prepare('SELECT MIN(price) lo, MAX(price) hi FROM products').get() as { lo: number; hi: number };
  const brands = (db.prepare('SELECT DISTINCT brand FROM products ORDER BY brand').all() as { brand: string }[]).map((b) => b.brand);
  res.json({
    categories: CATEGORIES.map((c) => ({ name: c, count: counts.find((x) => x.category === c)?.n ?? 0 })),
    colors: COLORS,
    brands,
    price,
  });
});

// ---------- cart ----------
const qty = z.coerce.number().int().min(1).max(99);

api.get('/cart', (req, res) => res.json(cartView(cartIdFor(req, res))));

api.post('/cart/items', (req, res) => {
  const body = z.object({ productId: z.coerce.number().int(), quantity: qty.default(1) }).safeParse(req.body);
  if (!body.success) return res.status(400).json(bad(body.error.issues[0].message));
  const cartId = cartIdFor(req, res);
  if (!cartId) return res.status(400).json(bad('Missing X-Cart-Id header'));
  const p = getProduct(body.data.productId);
  if (!p) return res.status(404).json(bad('Product not found'));
  const existing = db.prepare('SELECT quantity FROM cart_items WHERE cart_id = ? AND product_id = ?').get(cartId, p.id) as { quantity: number } | undefined;
  const next = (existing?.quantity ?? 0) + body.data.quantity;
  if (next > p.stock) return res.status(409).json(bad(`Only ${p.stock} of "${p.name}" in stock`));
  db.prepare(
    `INSERT INTO cart_items (cart_id, product_id, quantity) VALUES (?,?,?)
     ON CONFLICT(cart_id, product_id) DO UPDATE SET quantity = excluded.quantity`,
  ).run(cartId, p.id, next);
  res.status(201).json(cartView(cartId));
});

api.patch('/cart/items/:productId', (req, res) => {
  const body = z.object({ quantity: qty }).safeParse(req.body);
  if (!body.success) return res.status(400).json(bad(body.error.issues[0].message));
  const cartId = cartIdFor(req, res);
  const p = getProduct(Number(req.params.productId));
  if (!cartId || !p) return res.status(404).json(bad('Not found'));
  if (body.data.quantity > p.stock) return res.status(409).json(bad(`Only ${p.stock} in stock`));
  db.prepare('UPDATE cart_items SET quantity = ? WHERE cart_id = ? AND product_id = ?').run(body.data.quantity, cartId, p.id);
  res.json(cartView(cartId));
});

api.delete('/cart/items/:productId', (req, res) => {
  const cartId = cartIdFor(req, res);
  if (cartId) db.prepare('DELETE FROM cart_items WHERE cart_id = ? AND product_id = ?').run(cartId, Number(req.params.productId));
  res.json(cartView(cartId));
});

api.delete('/cart', (req, res) => {
  const cartId = cartIdFor(req, res);
  if (cartId) db.prepare('DELETE FROM cart_items WHERE cart_id = ?').run(cartId);
  res.json(cartView(cartId));
});

// ---------- orders (no payment) ----------
const checkout = z.object({
  name: z.string().trim().min(1).max(100),
  email: z.string().email().max(200).transform((s) => s.toLowerCase()),
  address: z.string().trim().min(3).max(200),
  city: z.string().trim().min(1).max(100),
  postalCode: z.string().trim().min(2).max(20),
  country: z.string().trim().min(2).max(100),
});

interface OrderRow {
  id: number; user_id: number | null; email: string; name: string; address: string; city: string;
  postal_code: string; country: string; status: string; total: number; created_at: string;
}

function orderDto(o: OrderRow) {
  const items = db.prepare('SELECT product_id, name, unit_price, quantity FROM order_items WHERE order_id = ?').all(o.id) as {
    product_id: number; name: string; unit_price: number; quantity: number;
  }[];
  const subtotal = round(items.reduce((s, i) => s + i.unit_price * i.quantity, 0));
  return {
    id: o.id, status: o.status, createdAt: o.created_at, total: o.total, subtotal, shipping: round(o.total - subtotal),
    shippingTo: { name: o.name, email: o.email, address: o.address, city: o.city, postalCode: o.postal_code, country: o.country },
    items: items.map((i) => ({ productId: i.product_id, name: i.name, unitPrice: i.unit_price, quantity: i.quantity })),
  };
}

api.post('/orders', (req, res) => {
  const body = checkout.safeParse(req.body);
  if (!body.success) return res.status(400).json(bad(body.error.issues[0].message));
  const cartId = cartIdFor(req, res);
  const view = cartView(cartId);
  if (!cartId || view.items.length === 0) return res.status(400).json(bad('Your cart is empty'));
  const user = userOf(res);
  try {
    const orderId = tx(() => {
      for (const it of view.items) {
        const fresh = getProduct(it.product.id) as ProductRow;
        if (fresh.stock < it.quantity) throw new Error(`"${fresh.name}" only has ${fresh.stock} left in stock`);
      }
      const d = body.data;
      const r = db
        .prepare('INSERT INTO orders (user_id, email, name, address, city, postal_code, country, total) VALUES (?,?,?,?,?,?,?,?)')
        .run(user?.id ?? null, d.email, d.name, d.address, d.city, d.postalCode, d.country, view.total);
      const id = Number(r.lastInsertRowid);
      const ins = db.prepare('INSERT INTO order_items (order_id, product_id, name, unit_price, quantity) VALUES (?,?,?,?,?)');
      const dec = db.prepare('UPDATE products SET stock = stock - ? WHERE id = ?');
      for (const it of view.items) {
        ins.run(id, it.product.id, it.product.name, it.product.price, it.quantity);
        dec.run(it.quantity, it.product.id);
      }
      db.prepare('DELETE FROM cart_items WHERE cart_id = ?').run(cartId);
      return id;
    });
    res.status(201).json({ order: orderDto(db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId) as unknown as OrderRow) });
  } catch (e) {
    res.status(409).json(bad((e as Error).message));
  }
});

api.get('/orders', authRequired, (_req, res) => {
  const rows = db.prepare('SELECT * FROM orders WHERE user_id = ? ORDER BY id DESC').all(userOf(res)!.id) as unknown as OrderRow[];
  res.json({ orders: rows.map(orderDto) });
});

/** Owner can read by id; guests must also supply the order email. */
api.get('/orders/:id', (req, res) => {
  const o = db.prepare('SELECT * FROM orders WHERE id = ?').get(Number(req.params.id)) as unknown as OrderRow | undefined;
  const user = userOf(res);
  const email = typeof req.query.email === 'string' ? req.query.email.toLowerCase() : '';
  const allowed = o && ((user && o.user_id === user.id) || (email && o.email === email));
  if (!o || !allowed) return res.status(404).json(bad('Order not found. Check the number and email.'));
  res.json({ order: orderDto(o) });
});
