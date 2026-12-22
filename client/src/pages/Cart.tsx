import { Link } from 'react-router-dom';
import { api, money } from '../api';
import { Thumb } from '../components/ProductCard';
import { useShop } from '../context/Shop';
import type { Cart as CartT } from '../types';

export default function Cart() {
  const { cart, setQuantity, removeFromCart, setCart } = useShop();
  if (!cart) return <p className="muted">Loading…</p>;
  if (cart.items.length === 0) return <div className="empty"><h2>Your cart is empty</h2><Link className="btn" to="/products">Start shopping</Link></div>;
  const guard = (fn: () => Promise<void>) => fn().catch((e) => alert(e.message));
  return (
    <>
      <h1>Your cart</h1>
      <div className="cart-layout">
        <ul className="lines">
          {cart.items.map(({ product: p, quantity, lineTotal }) => (
            <li key={p.id}>
              <Thumb p={p} />
              <div className="grow"><Link to={`/products/${p.id}`}><b>{p.name}</b></Link><div className="muted">{money(p.price)} each</div></div>
              <input type="number" min={1} max={p.stock} value={quantity} aria-label={`Quantity for ${p.name}`}
                onChange={(e) => { const n = Number(e.target.value); if (n >= 1) guard(() => setQuantity(p.id, n)); }} />
              <b className="line-total">{money(lineTotal)}</b>
              <button className="link" onClick={() => guard(() => removeFromCart(p.id))} aria-label={`Remove ${p.name}`}>Remove</button>
            </li>
          ))}
        </ul>
        <aside className="summary">
          <h3>Summary</h3>
          <div><span>Subtotal</span><span>{money(cart.subtotal)}</span></div>
          <div><span>Shipping</span><span>{cart.shipping ? money(cart.shipping) : 'Free'}</span></div>
          <div className="total"><span>Total</span><span>{money(cart.total)}</span></div>
          <Link className="btn block" to="/checkout">Checkout</Link>
          <button className="link" onClick={() => guard(async () => setCart(await api<CartT>('/cart', { method: 'DELETE' })))}>Empty cart</button>
        </aside>
      </div>
    </>
  );
}
