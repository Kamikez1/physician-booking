import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { config } from '../config.js';
import { Container, EmptyState, ErrorState, Skeleton } from '../components/ui.jsx';
import useAsync from '../lib/useAsync.js';
import { getResources } from '../lib/bookingApi.js';
import { formatMoney } from '../utils/money.js';
import useDocumentTitle from '../hooks/useDocumentTitle.js';

export default function Home() {
  useDocumentTitle('');
  const { data, error, loading, reload } = useAsync(getResources, []);
  const [category, setCategory] = useState('All');
  const shown = useMemo(() => (data ?? []).filter((r) => category === 'All' || r.category === category), [data, category]);

  return (
    <>
      <section className="bg-gradient-to-br from-brand-600 to-brand-800 py-14 text-white">
        <Container>
          <h1 className="text-3xl font-extrabold sm:text-4xl">{config.emoji} {config.title}</h1>
          <p className="mt-3 max-w-xl text-brand-100">{config.tagline}</p>
        </Container>
      </section>
      <Container className="py-10">
        <h2 className="text-xl font-bold">Choose {/^[aeiou]/i.test(config.terms.resource) ? 'an' : 'a'} {config.terms.resource.toLowerCase()}</h2>
        {config.categories.length > 1 && (
          <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Filter by category">
            {['All', ...config.categories].map((c) => (
              <button
                key={c}
                type="button"
                aria-pressed={category === c}
                onClick={() => setCategory(c)}
                className={`min-h-10 rounded-full px-4 text-sm font-medium ${category === c ? 'bg-brand-600 text-white' : 'bg-white text-slate-700 ring-1 ring-slate-300 hover:bg-slate-50'}`}
              >
                {c}
              </button>
            ))}
          </div>
        )}
        <div className="mt-6">
          {error ? <ErrorState message={error.message} onRetry={reload} /> : loading ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-44" />)}</div>
          ) : shown.length === 0 ? (
            <EmptyState title={`No ${config.terms.resources.toLowerCase()} found`}>Try a different category.</EmptyState>
          ) : (
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {shown.map((r) => (
                <li key={r.id}>
                  <Link to={`/resource/${r.id}`} className="block h-full rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
                    <div className="flex items-start justify-between">
                      <span className="text-4xl" aria-hidden="true">{r.emoji || config.emoji}</span>
                      {r.category && <span className="rounded-full bg-brand-50 px-2.5 py-1 text-xs font-medium text-brand-700">{r.category}</span>}
                    </div>
                    <h3 className="mt-3 font-semibold">{r.name}</h3>
                    <p className="mt-1 line-clamp-2 text-sm text-slate-600">{r.description}</p>
                    <p className="mt-3 text-sm"><span className="text-lg font-bold">{formatMoney(r.price)}</span> <span className="text-slate-500">/ {config.booking.slotMinutes} min</span></p>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </Container>
    </>
  );
}
