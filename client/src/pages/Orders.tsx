import { useEffect, useState, type FormEvent } from 'react';
import { Link, Navigate, useParams, useSearchParams } from 'react-router-dom';
import { api, money } from '../api';
import { useShop } from '../context/Shop';
import type { Order } from '../types';

function OrderView({ order }: { order: Order }) {
  const s = order.shippingTo;
  return (
    <div className="order">
      <div className="order-head">
        <b>Order #{order.id}</b>
        <span className={`status ${order.status}`}>{order.status}</span>
        <span className="muted">{new Date(order.createdAt.replace(' ', 'T') + 'Z').toLocaleString()}</span>
      </div>
      <ul className="plain">
        {order.items.map((i) => (
          <li key={i.productId}><Link to={`/products/${i.productId}`}>{i.quantity} × {i.name}</Link><span>{money(i.unitPrice * i.quantity)}</span></li>
        ))}
        <li><span>Shipping</span><span>{order.shipping ? money(order.shipping) : 'Free'}</span></li>
        <li className="total"><span>Total</span><span>{money(order.total)}</span></li>
      </ul>
      <p className="muted">Ships to {s.name}, {s.address}, {s.city} {s.postalCode}, {s.country}</p>
    </div>
  );
}

export function Orders() {
  const { user } = useShop();
  const [orders, setOrders] = useState<Order[] | null>(null);
  useEffect(() => { if (user) api<{ orders: Order[] }>('/orders').then((r) => setOrders(r.orders)); }, [user]);
  if (!user) return <Navigate to="/login?next=/orders" replace />;
  return (
    <>
      <h1>My orders</h1>
      {!orders && <p className="muted">Loading…</p>}
      {orders?.length === 0 && <div className="empty"><p>No orders yet.</p><Link className="btn" to="/products">Start shopping</Link></div>}
      {orders?.map((o) => <OrderView key={o.id} order={o} />)}
    </>
  );
}

export function OrderConfirmation() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const [order, setOrder] = useState<Order | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    api<{ order: Order }>(`/orders/${id}?email=${encodeURIComponent(params.get('email') ?? '')}`).then((r) => setOrder(r.order)).catch((e) => setError(e.message));
  }, [id, params]);
  if (error) return <p className="error">{error}</p>;
  if (!order) return <p className="muted">Loading…</p>;
  return (
    <>
      <div className="success"><h1>🎉 Thank you, {order.shippingTo.name.split(' ')[0]}!</h1><p>Your order #{order.id} is placed. Keep the number to track it.</p></div>
      <OrderView order={order} />
      <Link className="btn" to="/products">Continue shopping</Link>
    </>
  );
}

export function Track() {
  const { user } = useShop();
  const [params] = useSearchParams();
  const [orderId, setOrderId] = useState(params.get('order') ?? '');
  const [email, setEmail] = useState(params.get('email') ?? '');
  const [order, setOrder] = useState<Order | null>(null);
  const [error, setError] = useState('');

  const lookup = async (id: string, mail: string) => {
    setError(''); setOrder(null);
    try { setOrder((await api<{ order: Order }>(`/orders/${encodeURIComponent(id)}?email=${encodeURIComponent(mail)}`)).order); }
    catch (e) { setError((e as Error).message); }
  };
  // Opened from the assistant ("track order 12"): look it up straight away when we already know who the user is.
  useEffect(() => {
    const o = params.get('order');
    if (o && (user || params.get('email'))) void lookup(o, params.get('email') ?? '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, params]);

  const submit = (e: FormEvent) => { e.preventDefault(); void lookup(orderId.trim(), email.trim()); };
  return (
    <>
      <h1>Track your order</h1>
      <form className="form narrow" onSubmit={submit}>
        <label>Order number<input value={orderId} onChange={(e) => setOrderId(e.target.value)} required inputMode="numeric" pattern="\d+" /></label>
        {!user && <label>Email used at checkout<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></label>}
        <button className="btn">Find order</button>
      </form>
      {error && <p className="error" role="alert">{error}</p>}
      {order && <OrderView order={order} />}
    </>
  );
}
