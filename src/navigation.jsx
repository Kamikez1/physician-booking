import { NavLink } from 'react-router-dom';
import { config } from './config.js';
import { authClient } from './lib/auth-client.js';

export const navLinks = [
  { to: '/', label: config.terms.resources },
  { to: '/bookings', label: `My ${config.terms.bookings.toLowerCase()}` },
];

/** Extra nav items that depend on the session (admin link). Admin-ness is enforced by the server too. */
export function NavExtras() {
  const { data: session } = authClient.useSession();
  if (!session) return null;
  return (
    <NavLink to="/admin" className={({ isActive }) => `rounded-lg px-3 py-2 text-sm font-medium ${isActive ? 'bg-brand-50 text-brand-700' : 'text-slate-500 hover:bg-slate-100'}`}>
      Admin
    </NavLink>
  );
}
