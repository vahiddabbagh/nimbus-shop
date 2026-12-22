import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../api';
import { ProductCard } from '../components/ProductCard';
import type { Product } from '../types';

interface Meta { categories: { name: string; count: number }[]; colors: string[]; brands: string[]; price: { lo: number; hi: number } }

export default function Products() {
  const [params, setParams] = useSearchParams();
  const [meta, setMeta] = useState<Meta | null>(null);
  const [products, setProducts] = useState<Product[] | null>(null);
  const [error, setError] = useState('');
  const query = params.toString();
  const similarTo = params.get('similarTo');

  useEffect(() => { api<Meta>('/meta').then(setMeta).catch(() => {}); }, []);
  useEffect(() => {
    let cancelled = false;
    setProducts(null);
    setError('');
    api<{ products: Product[] }>(`/products${query ? '?' + query : ''}`)
      .then((r) => !cancelled && setProducts(r.products))
      .catch((e) => !cancelled && setError(e.message));
    return () => { cancelled = true; };
  }, [query]);

  const set = (k: string, v: string) => {
    const next = new URLSearchParams(params);
    v ? next.set(k, v) : next.delete(k);
    next.delete('similarTo');
    setParams(next);
  };
  const active = [...params.keys()].filter((k) => k !== 'similarTo');

  return (
    <div className="shop-layout">
      <aside className="filters" aria-label="Filters">
        <h3>Filters</h3>
        <label>Search<input defaultValue={params.get('q') ?? ''} key={params.get('q') ?? ''} placeholder="Keyword…" onKeyDown={(e) => e.key === 'Enter' && set('q', e.currentTarget.value.trim())} /></label>
        <label>Category
          <select value={params.get('category') ?? ''} onChange={(e) => set('category', e.target.value)}>
            <option value="">All</option>
            {meta?.categories.map((c) => <option key={c.name} value={c.name}>{c.name} ({c.count})</option>)}
          </select>
        </label>
        <label>Colour
          <select value={params.get('color') ?? ''} onChange={(e) => set('color', e.target.value)}>
            <option value="">Any</option>
            {meta?.colors.map((c) => <option key={c}>{c}</option>)}
          </select>
        </label>
        <label>Brand
          <select value={params.get('brand') ?? ''} onChange={(e) => set('brand', e.target.value)}>
            <option value="">Any</option>
            {meta?.brands.map((b) => <option key={b}>{b}</option>)}
          </select>
        </label>
        <div className="row2">
          <label>Min $<input type="number" min={0} value={params.get('minPrice') ?? ''} onChange={(e) => set('minPrice', e.target.value)} /></label>
          <label>Max $<input type="number" min={0} value={params.get('maxPrice') ?? ''} onChange={(e) => set('maxPrice', e.target.value)} /></label>
        </div>
        <label>Min rating
          <select value={params.get('minRating') ?? ''} onChange={(e) => set('minRating', e.target.value)}>
            <option value="">Any</option><option value="3">3★ & up</option><option value="4">4★ & up</option><option value="4.5">4.5★ & up</option>
          </select>
        </label>
        <label className="check"><input type="checkbox" checked={params.get('onSale') === 'true'} onChange={(e) => set('onSale', e.target.checked ? 'true' : '')} /> On sale only</label>
        {active.length > 0 && <button className="btn ghost" onClick={() => setParams({})}>Clear all</button>}
      </aside>

      <section>
        <div className="list-head">
          <h1>{similarTo ? 'Similar products' : params.get('onSale') ? 'Deals' : 'Products'}</h1>
          <label>Sort
            <select value={params.get('sort') ?? ''} onChange={(e) => set('sort', e.target.value)}>
              <option value="">Relevance / top rated</option><option value="price_asc">Price: low to high</option>
              <option value="price_desc">Price: high to low</option><option value="rating">Best rated</option><option value="newest">Newest</option>
            </select>
          </label>
        </div>
        {active.length > 0 && (
          <div className="tags">{active.map((k) => <button key={k} className="tag" onClick={() => set(k, '')}>{k}: {params.get(k)} ✕</button>)}</div>
        )}
        {error && <p className="error">{error}</p>}
        {!products && !error && <p className="muted">Loading…</p>}
        {products && <p className="muted">{products.length} result{products.length === 1 ? '' : 's'}</p>}
        {products && products.length === 0 && <div className="empty"><h3>No products match</h3><p>Try removing a filter.</p></div>}
        <div className="grid">{products?.map((p) => <ProductCard key={p.id} p={p} />)}</div>
      </section>
    </div>
  );
}
