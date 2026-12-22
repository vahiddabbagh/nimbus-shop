import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api, money } from '../api';
import { useShop } from '../context/Shop';
import type { Order } from '../types';

export default function Checkout() {
  const { cart, user, refreshCart } = useShop();
  const navigate = useNavigate();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  if (!cart) return <p className="muted">Loading…</p>;
  if (cart.items.length === 0) return <div className="empty"><h2>Your cart is empty</h2><Link className="btn" to="/products">Start shopping</Link></div>;

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setBusy(true); setError('');
    const body = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    try {
      const { order } = await api<{ order: Order }>('/orders', { method: 'POST', body });
      await refreshCart();
      navigate(`/orders/${order.id}/confirmation?email=${encodeURIComponent(order.shippingTo.email)}`);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  };

  return (
    <>
      <h1>Checkout</h1>
      <div className="cart-layout">
        <form className="form" onSubmit={submit}>
          <h3>Shipping details</h3>
          <label>Full name<input name="name" required defaultValue={user?.name} autoComplete="name" /></label>
          <label>Email<input name="email" type="email" required defaultValue={user?.email} autoComplete="email" /></label>
          <label>Address<input name="address" required minLength={3} autoComplete="street-address" /></label>
          <div className="row2">
            <label>City<input name="city" required autoComplete="address-level2" /></label>
            <label>Postal code<input name="postalCode" required minLength={2} autoComplete="postal-code" /></label>
          </div>
          <label>Country<input name="country" required minLength={2} autoComplete="country-name" /></label>
          <p className="muted">No payment is required: this is a demo store.</p>
          {error && <p className="error" role="alert">{error}</p>}
          <button className="btn" disabled={busy}>{busy ? 'Placing order…' : `Place order · ${money(cart.total)}`}</button>
        </form>
        <aside className="summary">
          <h3>Order summary</h3>
          {cart.items.map((i) => <div key={i.product.id}><span>{i.quantity} × {i.product.name}</span><span>{money(i.lineTotal)}</span></div>)}
          <div><span>Shipping</span><span>{cart.shipping ? money(cart.shipping) : 'Free'}</span></div>
          <div className="total"><span>Total</span><span>{money(cart.total)}</span></div>
        </aside>
      </div>
    </>
  );
}
