import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { Container, PageSkeleton } from './ui.jsx';
import { authClient } from '../lib/auth-client.js';

/** Route wrapper: signed-out visitors are sent to /login and returned here afterwards. */
export default function RequireAuth() {
  const { data: session, isPending } = authClient.useSession();
  const location = useLocation();

  if (isPending) return <Container className="py-10"><PageSkeleton /></Container>;
  if (!session) {
    const next = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={`/login?next=${next}`} replace />;
  }
  return <Outlet />;
}
