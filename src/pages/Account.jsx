import { useCallback, useEffect, useState } from 'react';
import { Button, Container, PageSkeleton, TextField } from '../components/ui.jsx';
import { authClient } from '../lib/auth-client.js';
import { useToast } from '../context/ToastContext.jsx';
import useDocumentTitle from '../hooks/useDocumentTitle.js';

export default function Account() {
  useDocumentTitle('My account');
  const { addToast } = useToast();
  const { data: session } = authClient.useSession();
  const [sessions, setSessions] = useState(null);
  const [pw, setPw] = useState({ current: '', next: '' });
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const { data } = await authClient.listSessions();
    setSessions(data ?? []);
  }, []);
  useEffect(() => { load(); }, [load]);

  const revokeOthers = async () => {
    await authClient.revokeOtherSessions();
    addToast('Signed out of your other devices.');
    load();
  };

  const changePassword = async (e) => {
    e.preventDefault();
    if (pw.next.length < 8) return addToast('New password must be at least 8 characters.', 'error');
    setBusy(true);
    const { error } = await authClient.changePassword({ currentPassword: pw.current, newPassword: pw.next, revokeOtherSessions: true });
    setBusy(false);
    if (error) return addToast(error.message || 'Could not change password.', 'error');
    setPw({ current: '', next: '' });
    addToast('Password changed. Other devices were signed out.');
    load();
  };

  return (
    <Container className="max-w-2xl space-y-8 py-10">
      <div>
        <h1 className="text-2xl font-bold">My account</h1>
        <p className="mt-1 text-slate-600">{session?.user.name} · {session?.user.email}</p>
      </div>

      <section className="rounded-2xl border border-slate-200 bg-white p-6">
        <h2 className="font-semibold">Where you're signed in</h2>
        {sessions === null ? <PageSkeleton /> : (
          <ul className="mt-3 divide-y divide-slate-100 text-sm">
            {sessions.map((s) => (
              <li key={s.token} className="flex items-center justify-between gap-4 py-2">
                <span className="truncate text-slate-700">{s.userAgent || 'Unknown device'}{s.token === session?.session.token && ' (this device)'}</span>
                <span className="shrink-0 text-slate-500">{new Date(s.createdAt).toLocaleDateString()}</span>
              </li>
            ))}
          </ul>
        )}
        {sessions?.length > 1 && <Button variant="secondary" className="mt-4" onClick={revokeOthers}>Sign out other devices</Button>}
      </section>

      <form onSubmit={changePassword} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6">
        <h2 className="font-semibold">Change password</h2>
        <TextField id="cur" type="password" label="Current password" autoComplete="current-password" value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} />
        <TextField id="new" type="password" label="New password (8+ characters)" autoComplete="new-password" value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} />
        <Button type="submit" disabled={busy || !pw.current || !pw.next}>{busy ? 'Saving…' : 'Change password'}</Button>
      </form>
    </Container>
  );
}
