import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { ProductCard } from '../components/ProductCard';
import type { Product } from '../types';

const CATS = [['shoes', '👟'], ['clothing', '👕'], ['electronics', '🎧'], ['home', '🛋️'], ['sports', '🏋️'], ['accessories', '🎒']];

export default function Home() {
  const [top, setTop] = useState<Product[]>([]);
  const [sale, setSale] = useState<Product[]>([]);
  useEffect(() => {
    api<{ products: Product[] }>('/products?sort=rating').then((r) => setTop(r.products.slice(0, 4)));
    api<{ products: Product[] }>('/products?onSale=true').then((r) => setSale(r.products.slice(0, 4)));
  }, []);
  return (
    <>
      <section className="hero">
        <h1>Find it by just asking.</h1>
        <p>Open the chat bubble and type what you need, e.g. <i>“cheapest blue hoodie under $60”</i>.</p>
        <Link className="btn" to="/products">Browse all products</Link>
      </section>
      <div className="cats">{CATS.map(([c, e]) => <Link key={c} to={`/products?category=${c}`} className="cat"><span>{e}</span>{c}</Link>)}</div>
      <h2>Top rated</h2>
      <div className="grid">{top.map((p) => <ProductCard key={p.id} p={p} />)}</div>
      <h2>On sale <Link className="more" to="/products?onSale=true">see all →</Link></h2>
      <div className="grid">{sale.map((p) => <ProductCard key={p.id} p={p} />)}</div>
    </>
  );
}
