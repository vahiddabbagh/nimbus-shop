const TOKEN = 'shop.token';
const CART = 'shop.cartId';

export const session = {
  get token() { return localStorage.getItem(TOKEN); },
  set token(v: string | null) { v ? localStorage.setItem(TOKEN, v) : localStorage.removeItem(TOKEN); },
  get cartId(): string {
    let id = localStorage.getItem(CART);
    if (!id) { id = crypto.randomUUID(); localStorage.setItem(CART, id); }
    return id;
  },
  set cartId(v: string) { localStorage.setItem(CART, v); },
};

export class ApiError extends Error {
  constructor(message: string, public status: number) { super(message); }
}

export async function api<T>(path: string, opts: { method?: string; body?: unknown } = {}): Promise<T> {
  const headers: Record<string, string> = { 'X-Cart-Id': session.cartId };
  if (opts.body !== undefined) headers['Content-Type'] = 'application/json';
  if (session.token) headers.Authorization = `Bearer ${session.token}`;
  const res = await fetch(path.startsWith('/api') ? path : `/api${path}`, {
    method: opts.method ?? 'GET', headers, body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(data.error ?? `Request failed (${res.status})`, res.status);
  return data as T;
}

export const money = (n: number) => `$${n.toFixed(2)}`;
