import { Pool, PoolClient } from 'pg';

// One connection pool for the whole server (kept across hot reloads in development).
const g = globalThis as unknown as { __envedinePool?: Pool };

// Hosted databases (e.g. Supabase) need TLS; their certificate is signed by their own authority.
const url = process.env.DATABASE_URL || '';
const hosted = /supabase\.(co|com)|sslmode=/.test(url);

export const pool: Pool =
  g.__envedinePool ??
  (g.__envedinePool = new Pool({
    connectionString: hosted ? url.replace(/([?&])sslmode=[^&]*&?/, '$1').replace(/[?&]$/, '') : url,
    ssl: hosted ? { rejectUnauthorized: false } : undefined,
    max: Number(process.env.DB_POOL_MAX || (process.env.NETLIFY ? 2 : 10)),
    idleTimeoutMillis: 30_000,
  }));

export async function q<T = Record<string, unknown>>(text: string, params: unknown[] = []): Promise<T[]> {
  const r = await pool.query(text, params);
  return r.rows as T[];
}

export async function one<T = Record<string, unknown>>(text: string, params: unknown[] = []): Promise<T | null> {
  const rows = await q<T>(text, params);
  return rows[0] ?? null;
}

// Runs fn inside a transaction; rolls back on any error.
export async function tx<T>(fn: (c: PoolClient) => Promise<T>): Promise<T> {
  const c = await pool.connect();
  try {
    await c.query('begin');
    const out = await fn(c);
    await c.query('commit');
    return out;
  } catch (e) {
    await c.query('rollback').catch(() => {});
    throw e;
  } finally {
    c.release();
  }
}
