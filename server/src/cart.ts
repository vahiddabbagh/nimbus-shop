import type { Request, Response } from 'express';
import { db, tx, type ProductRow } from './db.js';
import { userOf } from './auth.js';
import { toDto } from './catalog.js';

export const FREE_SHIPPING_OVER = 100;
export const SHIPPING_FEE = 7.99;

/** Resolves (creating if needed) the cart for this request: the user's cart, or the guest cart named by X-Cart-Id. */
export function cartIdFor(req: Request, res: Response): string | null {
  const user = userOf(res);
  if (user) {
    const row = db.prepare('SELECT id FROM carts WHERE user_id = ?').get(user.id) as { id: string } | undefined;
    if (row) return row.id;
    const id = crypto.randomUUID();
    db.prepare('INSERT INTO carts (id, user_id) VALUES (?, ?)').run(id, user.id);
    return id;
  }
  const header = req.header('x-cart-id');
  if (!header || !/^[A-Za-z0-9-]{8,64}$/.test(header)) return null;
  const row = db.prepare('SELECT id, user_id FROM carts WHERE id = ?').get(header) as { id: string; user_id: number | null } | undefined;
  if (row?.user_id) return null; // never let a guest header address a user's cart
  if (!row) db.prepare('INSERT INTO carts (id) VALUES (?)').run(header);
  return header;
}

export function cartItems(cartId: string) {
  return db
    .prepare(
      `SELECT p.*, ci.quantity FROM cart_items ci JOIN products p ON p.id = ci.product_id WHERE ci.cart_id = ? ORDER BY p.name`,
    )
    .all(cartId) as unknown as (ProductRow & { quantity: number })[];
}

export function cartView(cartId: string | null) {
  const rows = cartId ? cartItems(cartId) : [];
  const items = rows.map((r) => ({ product: toDto(r), quantity: r.quantity, lineTotal: round(r.price * r.quantity) }));
  const subtotal = round(items.reduce((s, i) => s + i.lineTotal, 0));
  const shipping = items.length === 0 || subtotal >= FREE_SHIPPING_OVER ? 0 : SHIPPING_FEE;
  return {
    id: cartId,
    items,
    count: items.reduce((s, i) => s + i.quantity, 0),
    subtotal,
    shipping,
    total: round(subtotal + shipping),
  };
}

export const round = (n: number) => Math.round(n * 100) / 100;

/** Moves a guest cart's items into the user's cart. Returns the user's cart id. */
export function mergeGuestCart(userId: number, guestCartId?: string): string {
  return tx(() => {
    let mine = (db.prepare('SELECT id FROM carts WHERE user_id = ?').get(userId) as { id: string } | undefined)?.id;
    if (!mine) {
      mine = crypto.randomUUID();
      db.prepare('INSERT INTO carts (id, user_id) VALUES (?, ?)').run(mine, userId);
    }
    if (guestCartId && /^[A-Za-z0-9-]{8,64}$/.test(guestCartId) && guestCartId !== mine) {
      const guest = db.prepare('SELECT id, user_id FROM carts WHERE id = ?').get(guestCartId) as { id: string; user_id: number | null } | undefined;
      if (guest && !guest.user_id) {
        db.prepare(
          `INSERT INTO cart_items (cart_id, product_id, quantity)
           SELECT ?, product_id, quantity FROM cart_items WHERE cart_id = ?
           ON CONFLICT(cart_id, product_id) DO UPDATE SET quantity = MIN(cart_items.quantity + excluded.quantity, 99)`,
        ).run(mine, guest.id);
        db.prepare('DELETE FROM carts WHERE id = ?').run(guest.id);
      }
    }
    return mine;
  });
}
