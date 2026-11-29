import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { config } from '../config.js';
import { navLinks, NavExtras } from '../navigation.jsx';
import { authClient } from '../lib/auth-client.js';
import { Button, Container } from './ui.jsx';
import { signOutAndCleanUp } from '../utils/signOut.js';

function linkClass({ isActive }) {
  return `rounded-lg px-3 py-2 text-sm font-medium ${isActive ? 'bg-brand-50 text-brand-700' : 'text-slate-700 hover:bg-slate-100'}`;
}

export default function Layout() {
  const [open, setOpen] = useState(false);
  const { data: session } = authClient.useSession();
  const navigate = useNavigate();
  const close = () => setOpen(false);

  const signOut = async () => {
    close();
    await signOutAndCleanUp();
    navigate('/');
  };

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/90 backdrop-blur">
        <Container className="flex h-16 items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-2 text-lg font-bold text-brand-700" onClick={close}>
            <span aria-hidden="true">{config.emoji}</span> {config.title}
          </Link>
          <nav className="hidden items-center gap-1 md:flex" aria-label="Main">
            {navLinks.map((l) => <NavLink key={l.to} to={l.to} end={l.to === '/'} className={linkClass}>{l.label}</NavLink>)}
            <NavExtras />
            {session ? (
              <>
                <NavLink to="/account" className={linkClass}>{session.user.name?.split(' ')[0] || 'Account'}</NavLink>
                <Button variant="ghost" onClick={signOut}>Sign out</Button>
              </>
            ) : (
              <>
                <NavLink to="/login" className={linkClass}>Sign in</NavLink>
                <Button to="/register">Create account</Button>
              </>
            )}
          </nav>
          <button
            type="button"
            className="inline-flex size-11 items-center justify-center rounded-lg hover:bg-slate-100 md:hidden"
            aria-label={open ? 'Close menu' : 'Open menu'}
            aria-expanded={open}
            onClick={() => setOpen((o) => !o)}
          >
            {open ? <X /> : <Menu />}
          </button>
        </Container>
        {open && (
          <nav className="border-t border-slate-200 bg-white px-4 py-3 md:hidden" aria-label="Mobile">
            <div className="flex flex-col gap-1" onClick={close}>
              {navLinks.map((l) => <NavLink key={l.to} to={l.to} end={l.to === '/'} className={linkClass}>{l.label}</NavLink>)}
              <NavExtras />
              {session ? (
                <>
                  <NavLink to="/account" className={linkClass}>My account</NavLink>
                  <button type="button" className="rounded-lg px-3 py-2 text-left text-sm font-medium text-slate-700 hover:bg-slate-100" onClick={signOut}>Sign out</button>
                </>
              ) : (
                <>
                  <NavLink to="/login" className={linkClass}>Sign in</NavLink>
                  <NavLink to="/register" className={linkClass}>Create account</NavLink>
                </>
              )}
            </div>
          </nav>
        )}
      </header>
      <main className="flex-1"><Outlet /></main>
      <footer className="border-t border-slate-200 bg-white py-8 text-center text-sm text-slate-500">
        <Container>© {new Date().getFullYear()} {config.title}. {config.tagline}</Container>
      </footer>
    </div>
  );
}
