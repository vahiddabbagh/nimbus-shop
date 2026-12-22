import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api, session } from '../api';
import type { Cart, User } from '../types';

interface Shop {
  user: User | null;
  cart: Cart | null;
  refreshCart: () => Promise<void>;
  setCart: (c: Cart) => void;
  addToCart: (productId: number, quantity?: number) => Promise<void>;
  setQuantity: (productId: number, quantity: number) => Promise<void>;
  removeFromCart: (productId: number) => Promise<void>;
  authenticate: (kind: 'login' | 'register', body: Record<string, string>) => Promise<void>;
  logout: () => void;
}

const Ctx = createContext<Shop | null>(null);
export const useShop = () => {
  const v = useContext(Ctx);
  if (!v) throw new Error('useShop outside provider');
  return v;
};

export function ShopProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [cart, setCart] = useState<Cart | null>(null);

  const refreshCart = useCallback(async () => setCart(await api<Cart>('/cart')), []);

  useEffect(() => {
    (async () => {
      if (session.token) {
        try { setUser((await api<{ user: User }>('/auth/me')).user); } catch { session.token = null; }
      }
      await refreshCart();
    })();
  }, [refreshCart]);

  const value = useMemo<Shop>(() => ({
    user, cart, refreshCart, setCart,
    addToCart: async (productId, quantity = 1) => setCart(await api<Cart>('/cart/items', { method: 'POST', body: { productId, quantity } })),
    setQuantity: async (productId, quantity) => setCart(await api<Cart>(`/cart/items/${productId}`, { method: 'PATCH', body: { quantity } })),
    removeFromCart: async (productId) => setCart(await api<Cart>(`/cart/items/${productId}`, { method: 'DELETE' })),
    authenticate: async (kind, body) => {
      const r = await api<{ token: string; user: User; cartId: string }>(`/auth/${kind}`, { method: 'POST', body: { ...body, cartId: session.cartId } });
      session.token = r.token;
      session.cartId = r.cartId;
      setUser(r.user);
      await refreshCart();
    },
    logout: () => {
      session.token = null;
      session.cartId = crypto.randomUUID();
      setUser(null);
      setCart(null);
      void refreshCart();
    },
  }), [user, cart, refreshCart]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
