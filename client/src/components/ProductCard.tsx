import { useState } from 'react';
import { Link } from 'react-router-dom';
import { money } from '../api';
import { useShop } from '../context/Shop';
import type { Product } from '../types';

const HUES: Record<string, number> = { red: 0, orange: 28, yellow: 48, green: 140, blue: 215, purple: 270, pink: 330, brown: 25, beige: 40, black: 220, white: 210, gray: 215, silver: 210 };

export function Thumb({ p, size = 'md' }: { p: Product; size?: 'md' | 'lg' }) {
  const h = HUES[p.color] ?? 210;
  const dull = ['black', 'white', 'gray', 'silver', 'beige', 'brown'].includes(p.color);
  const bg = `linear-gradient(135deg, hsl(${h} ${dull ? 8 : 70}% ${p.color === 'black' ? 28 : 88}%), hsl(${h} ${dull ? 10 : 60}% ${p.color === 'black' ? 18 : 74}%))`;
  return <div className={`thumb ${size}`} style={{ background: bg }} role="img" aria-label={`${p.color} ${p.name}`}>{p.emoji}</div>;
}

export function Price({ p }: { p: Product }) {
  return (
    <span className="price">
      {money(p.price)}
      {p.compareAtPrice && <><s>{money(p.compareAtPrice)}</s><em>-{Math.round((1 - p.price / p.compareAtPrice) * 100)}%</em></>}
    </span>
  );
}

export function ProductCard({ p }: { p: Product }) {
  const { addToCart } = useShop();
  const [state, setState] = useState<'idle' | 'busy' | 'done'>('idle');
  const add = async () => {
    setState('busy');
    try { await addToCart(p.id); setState('done'); setTimeout(() => setState('idle'), 1200); } catch (e) { alert((e as Error).message); setState('idle'); }
  };
  return (
    <article className="card">
      <Link to={`/products/${p.id}`}><Thumb p={p} /></Link>
      <div className="card-body">
        <small className="muted">{p.brand} · {p.category}</small>
        <Link to={`/products/${p.id}`} className="card-title">{p.name}</Link>
        <div className="muted">★ {p.rating.toFixed(1)} · {p.color}</div>
        <div className="card-foot">
          <Price p={p} />
          <button className="btn small" onClick={add} disabled={state === 'busy' || p.stock === 0}>{p.stock === 0 ? 'Sold out' : state === 'done' ? 'Added ✓' : 'Add'}</button>
        </div>
      </div>
    </article>
  );
}
