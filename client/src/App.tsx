import { useEffect } from 'react';
import { Link, NavLink, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { ChatWidget } from './components/ChatWidget';
import { useShop } from './context/Shop';
import Cart from './pages/Cart';
import Checkout from './pages/Checkout';
import Help from './pages/Help';
import Home from './pages/Home';
import { Login, Register } from './pages/Auth';
import { OrderConfirmation, Orders, Track } from './pages/Orders';
import ProductDetail from './pages/ProductDetail';
import Products from './pages/Products';

function Header() {
  const { cart, user, logout } = useShop();
  return (
    <header className="header">
      <div className="container header-in">
        <Link to="/" className="logo">☁️ Nimbus<span>Shop</span></Link>
        <nav>
          <NavLink to="/products">Shop</NavLink>
          <NavLink to="/products?onSale=true">Deals</NavLink>
          <NavLink to="/track">Track order</NavLink>
          <NavLink to="/help">Help</NavLink>
        </nav>
        <div className="header-right">
          {user ? (
            <>
              <Link to="/orders">Hi, {user.name.split(' ')[0]}</Link>
              <button className="link" onClick={logout}>Sign out</button>
            </>
          ) : (
            <Link to="/login">Sign in</Link>
          )}
          <Link to="/cart" className="cart-link" aria-label="Cart">🛒{cart && cart.count > 0 && <b>{cart.count}</b>}</Link>
        </div>
      </div>
    </header>
  );
}

function ScrollToTop() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView();
    else window.scrollTo(0, 0);
  }, [pathname, hash]);
  return null;
}

export default function App() {
  const navigate = useNavigate();
  return (
    <>
      <ScrollToTop />
      <Header />
      <main className="container">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/products" element={<Products />} />
          <Route path="/products/:id" element={<ProductDetail />} />
          <Route path="/cart" element={<Cart />} />
          <Route path="/checkout" element={<Checkout />} />
          <Route path="/orders" element={<Orders />} />
          <Route path="/orders/:id/confirmation" element={<OrderConfirmation />} />
          <Route path="/track" element={<Track />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/help" element={<Help />} />
          <Route path="*" element={<div className="empty"><h2>Page not found</h2><button className="btn" onClick={() => navigate('/')}>Go home</button></div>} />
        </Routes>
      </main>
      <footer className="footer"><div className="container">Demo store · no payment is taken · orders are not real</div></footer>
      <ChatWidget />
    </>
  );
}
