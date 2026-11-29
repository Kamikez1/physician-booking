/**
 * Single entry point for the whole app: Express serves the JSON API under /api
 * and the React app on everything else.
 *   dev  (`npm run dev`)   – Vite runs inside Express with hot reload
 *   prod (`npm start`)     – Express serves the built files from dist/
 */
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { toNodeHandler } from 'better-auth/node';
import { closeDb } from './db.js';
import { auth, migrateAuth } from './auth.js';
import { errorHandler } from './http.js';
import { initDomain, domainRouter } from './domain/index.js';

const isProd = process.env.NODE_ENV === 'production';
const port = Number(process.env.PORT) || 3000;
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

try {
  await migrateAuth(); // Better Auth tables first: domain tables reference "user"
  await initDomain();
} catch (err) {
  console.error(`Could not start. Check DATABASE_URL in .env (${err?.message || err?.error?.message || 'connection failed'}).`);
  process.exit(1);
}

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1); // behind Render's proxy: real client IP for rate limiting, correct https detection
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

// Better Auth reads the raw request itself, so it must come before express.json().
app.all('/api/auth/*splat', toNodeHandler(auth));
app.get('/api/health', (_req, res) => res.json({ ok: true }));
app.use('/api', express.json({ limit: '100kb' }), domainRouter);
// Unknown /api routes are JSON 404s, never the SPA's index.html.
app.use('/api', (_req, res) => res.status(404).json({ error: 'Not found.' }));
app.use('/api', errorHandler);

if (isProd) {
  const dist = path.join(root, 'dist');
  app.use(express.static(dist, { index: false, maxAge: '1y', setHeaders: (res, file) => {
    if (file.endsWith('.html')) res.setHeader('Cache-Control', 'no-cache');
  } }));
  // Client-side routing: any other GET returns the app shell (but a missing /assets/x.js is a real 404).
  app.use((req, res) => {
    if (path.extname(req.path)) return res.status(404).end();
    res.sendFile(path.join(dist, 'index.html'), { headers: { 'Cache-Control': 'no-cache' } });
  });
} else {
  const { createServer } = await import('vite');
  const vite = await createServer({ root, server: { middlewareMode: true }, appType: 'spa' });
  app.use(vite.middlewares);
}

const server = app.listen(port, () => {
  console.log(`PhysicianBook running at http://localhost:${port} (${isProd ? 'production' : 'development'})`);
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => server.close(() => closeDb().finally(() => process.exit(0))));
}
