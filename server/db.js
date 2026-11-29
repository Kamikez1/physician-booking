import { Pool, neonConfig } from '@neondatabase/serverless';
import ws from 'ws';

// Neon's driver speaks to Postgres over WebSockets; Node needs a constructor.
neonConfig.webSocketConstructor = ws;

if (!process.env.DATABASE_URL) {
  console.error('DATABASE_URL is not set. Copy .env.example to .env and paste your Neon pooled connection string.');
  process.exit(1);
}

export const pool = new Pool({ connectionString: process.env.DATABASE_URL });
// An idle connection dropped by Neon must not crash the process.
pool.on('error', (err) => console.error('Postgres pool error:', err.message));

/** Error that carries an HTTP status for the API layer. */
export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

/** Runs `fn(client)` inside a transaction; rolls back on any error. */
export async function withTransaction(fn) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

export const closeDb = () => pool.end();
