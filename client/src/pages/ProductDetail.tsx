import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../api';
import { Price, ProductCard, Thumb } from '../components/ProductCard';
import { useShop } from '../context/Shop';
import type { Product } from '../types';

const SPEC_LABELS: Record<string, string> = {
  warranty: 'Warranty', material: 'Material', dimensions: 'Dimensions', weight: 'Weight', battery: 'Battery',
  water: 'Water resistance', care: 'Care', inBox: 'In the box', sizes: 'Sizes & fit', compatibility: 'Compatibility', capacity: 'Capacity',
};

export default function ProductDetail() {
  const { id } = useParams();
  const { addToCart } = useShop();
  const [data, setData] = useState<{ product: Product; similar: Product[] } | null>(null);
  const [error, setError] = useState('');
  const [qty, setQty] = useState(1);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    setData(null); setError(''); setQty(1); setMsg('');
    api<{ product: Product; similar: Product[] }>(`/products/${id}`).then(setData).catch((e) => setError(e.message));
  }, [id]);

  if (error) return <div className="empty"><h2>{error}</h2><Link className="btn" to="/products">Back to shop</Link></div>;
  if (!data) return <p className="muted">Loading…</p>;
  const { product: p, similar } = data;
  const add = async () => {
    try { await addToCart(p.id, qty); setMsg(`Added ${qty} to your cart ✓`); } catch (e) { setMsg((e as Error).message); }
  };
  return (
    <>
      <p className="crumbs"><Link to="/products">Shop</Link> / <Link to={`/products?category=${p.category}`}>{p.category}</Link></p>
      <div className="detail">
        <Thumb p={p} size="lg" />
        <div>
          <small className="muted">{p.brand}</small>
          <h1>{p.name}</h1>
          <p className="muted">★ {p.rating.toFixed(1)} · {p.color}</p>
          <p className="big"><Price p={p} /></p>
          <p>{p.description}</p>
          <div className="tags">{p.tags.map((t) => <Link key={t} className="tag" to={`/products?q=${encodeURIComponent(t)}`}>{t}</Link>)}</div>
          <p className={p.stock > 5 ? 'ok' : 'warn'}>{p.stock === 0 ? 'Out of stock' : p.stock > 5 ? 'In stock' : `Only ${p.stock} left`}</p>
          <div className="qty-row">
            <label>Qty<input type="number" min={1} max={Math.max(1, p.stock)} value={qty} onChange={(e) => setQty(Math.max(1, Number(e.target.value) || 1))} /></label>
            <button className="btn" onClick={add} disabled={p.stock === 0}>Add to cart</button>
            <Link className="btn ghost" to={`/products?similarTo=${p.id}`}>Show similar</Link>
          </div>
          {msg && <p role="status">{msg}</p>}
        </div>
      </div>
      {(p.details || Object.keys(p.specs ?? {}).length > 0) && (
        <section className="product-info">
          <div>
            <h2>Details</h2>
            {p.details && <p>{p.details}</p>}
            <p className="muted hint">Questions? Ask the assistant, e.g. “does it have a warranty?”</p>
          </div>
          {Object.keys(p.specs ?? {}).length > 0 && (
            <dl className="specs">
              {Object.entries(p.specs!).map(([k, v]) => (
                <div key={k}><dt>{SPEC_LABELS[k] ?? k}</dt><dd>{v}</dd></div>
              ))}
            </dl>
          )}
        </section>
      )}
      <h2>You may also like</h2>
      <div className="grid">{similar.map((s) => <ProductCard key={s.id} p={s} />)}</div>
    </>
  );
}
