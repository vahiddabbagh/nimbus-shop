import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useShop } from '../context/Shop';

function AuthForm({ kind }: { kind: 'login' | 'register' }) {
  const { authenticate } = useShop();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const next = params.get('next');
  const safeNext = next && next.startsWith('/') && !next.startsWith('//') ? next : '/';

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setBusy(true); setError('');
    try {
      await authenticate(kind, Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>);
      navigate(safeNext, { replace: true });
    } catch (err) { setError((err as Error).message); setBusy(false); }
  };
  return (
    <form className="form narrow" onSubmit={submit}>
      <h1>{kind === 'login' ? 'Sign in' : 'Create account'}</h1>
      {kind === 'register' && <label>Name<input name="name" required autoComplete="name" /></label>}
      <label>Email<input name="email" type="email" required autoComplete="email" /></label>
      <label>Password<input name="password" type="password" required minLength={8} autoComplete={kind === 'login' ? 'current-password' : 'new-password'} /></label>
      {error && <p className="error" role="alert">{error}</p>}
      <button className="btn" disabled={busy}>{kind === 'login' ? 'Sign in' : 'Sign up'}</button>
      <p className="muted">{kind === 'login' ? <>New here? <Link to="/register">Create an account</Link></> : <>Have an account? <Link to="/login">Sign in</Link></>}</p>
    </form>
  );
}
export const Login = () => <AuthForm kind="login" />;
export const Register = () => <AuthForm kind="register" />;
