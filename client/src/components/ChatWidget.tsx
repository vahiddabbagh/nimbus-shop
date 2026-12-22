import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useMatch, useNavigate } from 'react-router-dom';
import { api, money } from '../api';
import { useShop } from '../context/Shop';
import type { ChatReply, Product } from '../types';

interface Msg { from: 'me' | 'bot'; text: string; products?: Product[]; suggestions?: string[]; understood?: string[]; mapped?: string; error?: boolean }

/** The conversation and its memory last for this browser tab only (sessionStorage), not across visits. */
const STORE = 'chat';
function loadChat(): { msgs: Msg[]; state?: unknown } {
  try {
    const saved = JSON.parse(sessionStorage.getItem(STORE) ?? 'null');
    if (Array.isArray(saved?.msgs) && saved.msgs.length) return saved;
  } catch { /* ignore a corrupt entry */ }
  return { msgs: [WELCOME] };
}

const WELCOME: Msg = {
  from: 'bot',
  text: 'Hi! Ask me for anything, like “red running shoes under $80”, then I’ll take you straight to the right page.',
  suggestions: ['cheapest wireless headphones', 'what is on sale?', 'show my cart'],
};

export function ChatWidget() {
  const [open, setOpen] = useState(false);
  const [initial] = useState(loadChat);
  const [msgs, setMsgs] = useState<Msg[]>(initial.msgs);
  const memory = useRef<unknown>(initial.state);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const { refreshCart, setCart } = useShop();
  const productMatch = useMatch('/products/:id');

  useEffect(() => { end.current?.scrollIntoView({ behavior: 'smooth' }); }, [msgs, open]);
  useEffect(() => { sessionStorage.setItem(STORE, JSON.stringify({ msgs: msgs.slice(-50), state: memory.current })); }, [msgs]);

  const newChat = () => {
    memory.current = undefined;
    setMsgs([WELCOME]);
  };

  const send = async (raw: string) => {
    const message = raw.trim();
    if (!message || busy) return;
    setText('');
    setMsgs((m) => [...m, { from: 'me', text: message }]);
    setBusy(true);
    try {
      const productId = productMatch ? Number(productMatch.params.id) : undefined;
      const r = await api<ChatReply>('/chat', { method: 'POST', body: { message, context: { productId }, state: memory.current } });
      memory.current = r.state;
      const bot: Msg = {
        from: 'bot', text: r.reply, products: r.products, suggestions: r.suggestions, understood: r.understood,
        mapped: r.api ? `${r.api.method} ${decodeURIComponent(r.api.path)}` : undefined,
      };
      // Mutating requests are executed here, with the shopper's own session; GETs are run by the destination page.
      if (r.api && r.api.method !== 'GET') {
        try {
          const cart = await api<any>(r.api.path, { method: r.api.method, body: r.api.body });
          if (cart && typeof cart.count === 'number') setCart(cart); else await refreshCart();
        } catch (e) {
          bot.text = (e as Error).message;
          bot.error = true;
          r.navigate = undefined;
        }
      }
      setMsgs((m) => [...m, bot]);
      if (r.navigate) navigate(r.navigate);
    } catch {
      setMsgs((m) => [...m, { from: 'bot', text: 'Sorry, I could not reach the server.', error: true }]);
    } finally {
      setBusy(false);
    }
  };

  const submit = (e: FormEvent) => { e.preventDefault(); void send(text); };

  return (
    <>
      <button className="chat-fab" onClick={() => setOpen((o) => !o)} aria-label={open ? 'Close assistant' : 'Open assistant'}>{open ? '✕' : '💬'}</button>
      {open && (
        <section className="chat" aria-label="Shopping assistant">
          <header>
            <b>Shopping assistant</b>
            <span><small>runs locally · no LLM</small><button className="new-chat" onClick={newChat} disabled={busy} title="Forget this conversation">New chat</button></span>
          </header>
          <div className="chat-log" aria-live="polite">
            {msgs.map((m, i) => (
              <div key={i} className={`bubble ${m.from} ${m.error ? 'err' : ''}`}>
                <p>{m.text}</p>
                {m.understood && (
                  <div className="understood" aria-label="What I understood">{m.understood.map((u) => <span key={u}>{u}</span>)}</div>
                )}
                {m.mapped && <code title="Request the assistant mapped your message to">{m.mapped}</code>}
                {m.products && m.products.length > 0 && (
                  <ul className="chat-products">
                    {m.products.map((p) => (
                      <li key={p.id}><Link to={`/products/${p.id}`}>{p.emoji} {p.name}</Link><span>{money(p.price)}</span></li>
                    ))}
                  </ul>
                )}
                {m.suggestions && (
                  <div className="chips">{m.suggestions.map((s) => <button key={s} onClick={() => send(s)}>{s}</button>)}</div>
                )}
              </div>
            ))}
            {busy && <div className="bubble bot"><p className="typing">…</p></div>}
            <div ref={end} />
          </div>
          <form onSubmit={submit}>
            <input value={text} onChange={(e) => setText(e.target.value)} placeholder="e.g. blue hoodies under $60" maxLength={300} autoFocus />
            <button className="btn" disabled={busy || !text.trim()}>Send</button>
          </form>
        </section>
      )}
    </>
  );
}
