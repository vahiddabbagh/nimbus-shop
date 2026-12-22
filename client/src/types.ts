export interface Product {
  id: number; name: string; description: string; category: string; brand: string; color: string;
  price: number; compareAtPrice: number | null; rating: number; stock: number; tags: string[]; emoji: string;
  /** structured facts, e.g. { warranty: '2 years', water: 'IP67' } */
  specs?: Record<string, string>;
  details?: string;
}
export interface CartItem { product: Product; quantity: number; lineTotal: number }
export interface Cart { id: string | null; items: CartItem[]; count: number; subtotal: number; shipping: number; total: number }
export interface User { id: number; email: string; name: string }
export interface Order {
  id: number; status: string; createdAt: string; total: number; subtotal: number; shipping: number;
  shippingTo: { name: string; email: string; address: string; city: string; postalCode: string; country: string };
  items: { productId: number; name: string; unitPrice: number; quantity: number }[];
}
export interface ChatReply {
  intent: string; confidence: number; reply: string; navigate?: string;
  api?: { method: 'GET' | 'POST' | 'DELETE' | 'PATCH'; path: string; body?: unknown };
  products?: Product[]; suggestions?: string[]; understood?: string[];
  /** the chat's memory; opaque to the client, sent back with the next message */
  state?: unknown;
}
