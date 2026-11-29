import { betterAuth } from 'better-auth';
import { getMigrations } from 'better-auth/db/migration';
import { pool } from './db.js';

const isProd = process.env.NODE_ENV === 'production';
// On Render, RENDER_EXTERNAL_URL is the service's public https URL.
const baseURL = process.env.BETTER_AUTH_URL || process.env.RENDER_EXTERNAL_URL || `http://localhost:${process.env.PORT || 3000}`;

if (!process.env.BETTER_AUTH_SECRET || process.env.BETTER_AUTH_SECRET.length < 32) {
  console.error('BETTER_AUTH_SECRET must be a random string of 32+ characters (generate one with: openssl rand -base64 32).');
  process.exit(1);
}
if (isProd && !baseURL.startsWith('https://')) {
  console.warn('BETTER_AUTH_URL is not https – session cookies will not be marked Secure. Set it to your public https URL.');
}

export const auth = betterAuth({
  baseURL,
  secret: process.env.BETTER_AUTH_SECRET,
  database: pool, // same Neon pool as the app; tables: user, session, account, verification
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    maxPasswordLength: 128,
    autoSignIn: true,
    revokeSessionsOnPasswordReset: true,
  },
  session: {
    expiresIn: 60 * 60 * 24 * 7,
    updateAge: 60 * 60 * 24,
    // No cookie cache: revoking a session ("sign out everywhere") takes effect immediately.
  },
  // httpOnly + SameSite=Lax cookies, Secure when baseURL is https. Rate limiting is on in production.
});

/** Creates / updates Better Auth's tables. Safe to run on every start. */
export async function migrateAuth() {
  const { toBeCreated, toBeAdded, runMigrations } = await getMigrations(auth.options);
  if (toBeCreated.length || toBeAdded.length) {
    await runMigrations();
    console.log('Auth tables ready:', [...toBeCreated, ...toBeAdded].map((t) => t.table).join(', '));
  }
}
