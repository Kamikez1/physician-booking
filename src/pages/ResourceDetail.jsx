import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { config } from '../config.js';
import { Button, Container, EmptyState, ErrorState, Skeleton } from '../components/ui.jsx';
import useAsync from '../lib/useAsync.js';
import { createBookings, getAvailability, getBookingConfig, getResources } from '../lib/bookingApi.js';
import { authClient } from '../lib/auth-client.js';
import { useToast } from '../context/ToastContext.jsx';
import { formatMoney } from '../utils/money.js';
import useDocumentTitle from '../hooks/useDocumentTitle.js';

const addDays = (date, n) => {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
const dayLabel = (date) => new Date(`${date}T12:00:00Z`).toLocaleDateString(config.locale, { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });

const slotStyles = {
  free: 'bg-white text-slate-900 ring-1 ring-slate-300 hover:ring-brand-500',
  selected: 'bg-brand-600 text-white ring-1 ring-brand-600',
  taken: 'cursor-not-allowed bg-slate-100 text-slate-400 line-through',
  past: 'cursor-not-allowed bg-slate-100 text-slate-300',
  mine: 'cursor-not-allowed bg-emerald-50 text-emerald-700 ring-1 ring-emerald-300',
};

export default function ResourceDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const { addToast } = useToast();
  const { data: session } = authClient.useSession();

  const { data: cfg } = useAsync(getBookingConfig, []);
  const { data: resources, error: listError } = useAsync(getResources, []);
  const resource = resources?.find((r) => r.id === Number(id));
  useDocumentTitle(resource?.name);

  const date = params.get('date') || cfg?.first;
  const { data: avail, error, loading, reload } = useAsync(
    () => (date ? getAvailability(id, date) : Promise.resolve(null)),
    [id, date],
  );
  const [selected, setSelected] = useState([]);
  const [busy, setBusy] = useState(false);
  useEffect(() => setSelected([]), [date, id]); // a new day starts with a clean selection

  const days = useMemo(() => (cfg ? Array.from({ length: cfg.daysAhead + 1 }, (_, i) => addDays(cfg.first, i)) : []), [cfg]);

  const toggle = (slot) => {
    if (slot.status !== 'free') return;
    setSelected((s) => {
      if (s.includes(slot.start)) return s.filter((x) => x !== slot.start);
      if (s.length >= config.booking.maxSlotsPerBooking) {
        addToast(`You can book up to ${config.booking.maxSlotsPerBooking} slots at a time.`, 'error');
        return s;
      }
      return [...s, slot.start].sort();
    });
  };

  const book = async () => {
    if (!session) return navigate(`/login?next=${encodeURIComponent(`/resource/${id}?date=${date}`)}`);
    setBusy(true);
    try {
      await createBookings({ resourceId: Number(id), date, slots: selected });
      addToast(`${config.terms.booking} confirmed!`);
      navigate('/bookings');
    } catch (err) {
      addToast(err.message, 'error');
      setSelected([]);
      reload(); // somebody may have taken the slot: show the fresh grid
    } finally {
      setBusy(false);
    }
  };

  if (listError) return <Container className="py-10"><ErrorState message={listError.message} /></Container>;
  if (resources && !resource)
    return <Container className="py-16"><EmptyState emoji="🔎" title={`${config.terms.resource} not found`} action={<Button to="/">Browse all</Button>} /></Container>;

  const total = (avail?.price ?? resource?.price ?? 0) * selected.length;

  return (
    <Container className="py-8">
      {resource && (
        <div className="flex items-center gap-4">
          <span className="text-5xl" aria-hidden="true">{resource.emoji || config.emoji}</span>
          <div>
            <h1 className="text-2xl font-bold">{resource.name}</h1>
            <p className="text-slate-600">{resource.description}</p>
          </div>
        </div>
      )}

      <h2 className="mt-8 font-semibold">1. Pick a day</h2>
      <div className="mt-3 flex gap-2 overflow-x-auto pb-2" role="group" aria-label="Choose a day">
        {days.map((d) => (
          <button
            key={d}
            type="button"
            aria-pressed={d === date}
            onClick={() => setParams({ date: d }, { replace: true })}
            className={`min-h-11 shrink-0 rounded-xl px-4 text-sm font-medium ${d === date ? 'bg-brand-600 text-white' : 'bg-white ring-1 ring-slate-300 hover:ring-brand-500'}`}
          >
            {dayLabel(d)}
          </button>
        ))}
      </div>

      <h2 className="mt-6 font-semibold">2. Pick {config.booking.maxSlotsPerBooking > 1 ? `up to ${config.booking.maxSlotsPerBooking} times` : 'a time'}</h2>
      <div className="mt-3">
        {error ? <ErrorState message={error.message} onRetry={reload} /> : loading || !avail ? (
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-6">{Array.from({ length: 12 }, (_, i) => <Skeleton key={i} className="h-14" />)}</div>
        ) : (
          <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-6">
            {avail.slots.map((s) => {
              const state = selected.includes(s.start) ? 'selected' : s.status;
              return (
                <li key={s.start}>
                  <button
                    type="button"
                    disabled={s.status !== 'free'}
                    aria-pressed={state === 'selected'}
                    onClick={() => toggle(s)}
                    className={`min-h-14 w-full rounded-xl px-2 text-sm font-medium transition ${slotStyles[state]}`}
                  >
                    {s.start}
                    <span className="block text-xs font-normal opacity-80">{s.status === 'mine' ? 'Yours' : s.status === 'taken' ? 'Booked' : s.status === 'past' ? '—' : `–${s.end}`}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div className="sticky bottom-0 mt-8 flex items-center justify-between gap-4 border-t border-slate-200 bg-slate-50/95 py-4 backdrop-blur">
        <p className="text-sm text-slate-700" aria-live="polite">
          {selected.length === 0 ? 'No time selected' : <><strong>{selected.length}</strong> slot{selected.length > 1 ? 's' : ''} · <strong>{formatMoney(total)}</strong></>}
        </p>
        <Button disabled={selected.length === 0 || busy} onClick={book}>
          {busy ? 'Booking…' : session ? `${config.terms.book} now` : 'Sign in to book'}
        </Button>
      </div>
    </Container>
  );
}
