import { useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { Button, Container, PageSkeleton, TextField } from '../components/ui.jsx';
import { authClient } from '../lib/auth-client.js';
import useDocumentTitle from '../hooks/useDocumentTitle.js';

/** Only allow same-site relative redirects (blocks `//evil.com` and `https://…`). */
export function safeNext(value) {
  return typeof value === 'string' && value.startsWith('/') && !value.startsWith('//') && !value.startsWith('/\\') ? value : '/';
}

/** Shared sign-in / create-account page. */
export default function Auth({ mode }) {
  const isRegister = mode === 'register';
  useDocumentTitle(isRegister ? 'Create account' : 'Sign in');
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const next = safeNext(searchParams.get('next'));
  const { data: session, isPending } = authClient.useSession();

  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (isPending) return <Container className="py-10"><PageSkeleton /></Container>;
  if (session) return <Navigate to={next} replace />;

  const update = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    const email = form.email.trim();
    const name = form.name.trim();
    if (isRegister && !name) return setError('Please enter your name.');
    if (!/^\S+@\S+\.\S+$/.test(email)) return setError('Please enter a valid email address.');
    if (isRegister && form.password.length < 8) return setError('Your password must be at least 8 characters.');
    if (!form.password) return setError('Please enter your password.');

    setBusy(true);
    const { error: authError } = isRegister
      ? await authClient.signUp.email({ name, email, password: form.password })
      : await authClient.signIn.email({ email, password: form.password });
    setBusy(false);
    if (authError) return setError(authError.message || 'Something went wrong. Please try again.');
    navigate(next, { replace: true });
  };

  const other = `${isRegister ? '/login' : '/register'}${next !== '/' ? `?next=${encodeURIComponent(next)}` : ''}`;

  return (
    <Container className="py-10">
      <form onSubmit={submit} noValidate className="mx-auto max-w-md space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h1 className="text-2xl font-bold">{isRegister ? 'Create your account' : 'Welcome back'}</h1>
        {isRegister && <TextField id="name" name="name" label="Name" autoComplete="name" value={form.name} onChange={update} />}
        <TextField id="email" name="email" type="email" label="Email" autoComplete="email" value={form.email} onChange={update} />
        <TextField id="password" name="password" type="password" label="Password" autoComplete={isRegister ? 'new-password' : 'current-password'} value={form.password} onChange={update} />
        {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
        <Button type="submit" className="w-full" disabled={busy}>{busy ? 'Please wait…' : isRegister ? 'Create account' : 'Sign in'}</Button>
        <p className="text-center text-sm text-slate-600">
          {isRegister ? 'Already have an account?' : 'New here?'}{' '}
          <Link to={other} className="font-semibold text-brand-700 hover:underline">{isRegister ? 'Sign in' : 'Create an account'}</Link>
        </p>
      </form>
    </Container>
  );
}
