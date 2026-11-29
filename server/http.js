import { fromNodeHeaders } from 'better-auth/node';
import { auth } from './auth.js';
import { HttpError } from './db.js';

/** Reads the session cookie; returns the user or null. Never trusts a user id from the request body. */
export async function getUser(req) {
  const session = await auth.api.getSession({ headers: fromNodeHeaders(req.headers) });
  return session?.user ?? null;
}

/** Route middleware: answers 401 unless signed in. Express 5 forwards async errors to errorHandler. */
export async function requireUser(req, _res, next) {
  const user = await getUser(req);
  if (!user) throw new HttpError(401, 'Please sign in to continue.');
  req.user = user;
  next();
}

export const adminEmails = () =>
  (process.env.ADMIN_EMAILS ?? '').split(',').map((e) => e.trim().toLowerCase()).filter(Boolean);

export const isAdmin = (user) => !!user && adminEmails().includes(String(user.email).toLowerCase());

export async function requireAdmin(req, res, next) {
  await requireUser(req, res, () => {});
  if (!isAdmin(req.user)) throw new HttpError(403, 'Admins only.');
  next();
}

/** Trim + length-cap a string field from untrusted input. */
export const str = (value, max = 200) => String(value ?? '').trim().slice(0, max);

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, _req, res, _next) {
  if (err instanceof HttpError) return res.status(err.status).json({ error: err.message });
  if (err?.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON.' });
  if (err?.type === 'entity.too.large') return res.status(413).json({ error: 'Request too large.' });
  console.error(err);
  res.status(500).json({ error: 'Something went wrong on our side. Please try again.' });
}
