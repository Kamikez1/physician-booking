import { useState } from 'react';
import { config } from '../config.js';
import { Button, Container, EmptyState, ErrorState, PageSkeleton } from '../components/ui.jsx';
import useAsync from '../lib/useAsync.js';
import { cancelBooking, getBookingConfig, getMyBookings } from '../lib/bookingApi.js';
import { useToast } from '../context/ToastContext.jsx';
import { formatMoney } from '../utils/money.js';
import useDocumentTitle from '../hooks/useDocumentTitle.js';

export const fmtDate = (date) =>
  new Date(`${date}T12:00:00Z`).toLocaleDateString(config.locale, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

export function BookingRow({ b, onCancel, busy, showUser }) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4">
      <div className="flex items-center gap-3">
        <span className="text-3xl" aria-hidden="true">{b.emoji || config.emoji}</span>
        <div>
          <p className="font-semibold">{b.resourceName}</p>
          <p className="text-sm text-slate-600">{fmtDate(b.date)} · {b.start}–{b.end} · {formatMoney(b.price)}</p>
          {showUser && <p className="text-xs text-slate-500">{b.userName} · {b.userEmail}</p>}
          <p className="text-xs text-slate-400">Ref {b.id}</p>
        </div>
      </div>
      <div className="flex items-center gap-3">
        <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${b.status === 'confirmed' ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>{b.status}</span>
        {b.status === 'confirmed' && onCancel && <Button variant="secondary" disabled={busy} onClick={() => onCancel(b)}>Cancel</Button>}
      </div>
    </li>
  );
}

export default function MyBookings() {
  useDocumentTitle(`My ${config.terms.bookings.toLowerCase()}`);
  const { addToast } = useToast();
  const { data, error, loading, reload } = useAsync(getMyBookings, []);
  const [busyId, setBusyId] = useState(null);

  const cancel = async (b) => {
    if (!window.confirm(`Cancel ${b.resourceName} on ${fmtDate(b.date)} at ${b.start}?`)) return;
    setBusyId(b.id);
    try {
      await cancelBooking(b.id);
      addToast(`${config.terms.booking} cancelled.`);
      reload();
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setBusyId(null);
    }
  };

  // Dates are venue-local strings, so compare against the VENUE's today (from the server), not the browser's clock.
  const { data: cfg } = useAsync(getBookingConfig, []);
  const today = cfg?.first ?? '0000-00-00';
  const upcoming = (data ?? []).filter((b) => b.status === 'confirmed' && b.date >= today).sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start));
  const history = (data ?? []).filter((b) => !upcoming.includes(b));

  return (
    <Container className="max-w-3xl py-10">
      <h1 className="text-2xl font-bold">My {config.terms.bookings.toLowerCase()}</h1>
      {error ? <div className="mt-6"><ErrorState message={error.message} onRetry={reload} /></div> : loading ? <div className="mt-6"><PageSkeleton /></div> : (data ?? []).length === 0 ? (
        <div className="mt-6"><EmptyState emoji="📅" title={`No ${config.terms.bookings.toLowerCase()} yet`} action={<Button to="/">{config.terms.book} now</Button>} /></div>
      ) : (
        <>
          <h2 className="mt-6 font-semibold">Upcoming</h2>
          <ul className="mt-3 space-y-3">
            {upcoming.length ? upcoming.map((b) => <BookingRow key={b.id} b={b} onCancel={cancel} busy={busyId === b.id} />) : <li className="text-sm text-slate-600">Nothing upcoming.</li>}
          </ul>
          {history.length > 0 && (
            <>
              <h2 className="mt-8 font-semibold">History</h2>
              <ul className="mt-3 space-y-3">{history.map((b) => <BookingRow key={b.id} b={b} />)}</ul>
            </>
          )}
        </>
      )}
    </Container>
  );
}
