import { useState } from 'react';
import { config } from '../config.js';
import { Container, EmptyState, ErrorState, PageSkeleton } from '../components/ui.jsx';
import useAsync from '../lib/useAsync.js';
import { cancelBooking, getAllBookings } from '../lib/bookingApi.js';
import { useToast } from '../context/ToastContext.jsx';
import useDocumentTitle from '../hooks/useDocumentTitle.js';
import { BookingRow } from './MyBookings.jsx';

/** Visible to everyone in the nav, but the API answers 403 unless the email is in ADMIN_EMAILS. */
export default function AdminBookings() {
  useDocumentTitle('Admin');
  const { addToast } = useToast();
  const { data, error, loading, reload } = useAsync(getAllBookings, []);
  const [busyId, setBusyId] = useState(null);

  const cancel = async (b) => {
    if (!window.confirm(`Cancel ${b.id} for ${b.userEmail}?`)) return;
    setBusyId(b.id);
    try { await cancelBooking(b.id); addToast('Cancelled.'); reload(); }
    catch (err) { addToast(err.message, 'error'); }
    finally { setBusyId(null); }
  };

  return (
    <Container className="max-w-4xl py-10">
      <h1 className="text-2xl font-bold">All {config.terms.bookings.toLowerCase()}</h1>
      {error?.status === 403 ? (
        <div className="mt-6"><EmptyState emoji="🔒" title="Admins only">Add your email to the ADMIN_EMAILS environment variable and restart to get access.</EmptyState></div>
      ) : error ? <div className="mt-6"><ErrorState message={error.message} onRetry={reload} /></div> : loading ? <div className="mt-6"><PageSkeleton /></div> : (
        <ul className="mt-6 space-y-3">{data.map((b) => <BookingRow key={b.id} b={b} showUser onCancel={cancel} busy={busyId === b.id} />)}</ul>
      )}
    </Container>
  );
}
