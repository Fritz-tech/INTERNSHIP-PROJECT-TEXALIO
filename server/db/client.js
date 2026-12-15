import dotenv from 'dotenv';
import { drizzle } from 'drizzle-orm/node-postgres';
import dns from 'node:dns';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

import * as schema from './schema.ts';

// Prefer IPv4 DNS results first on Windows/Node 24 to reduce Neon TLS connect stalls.
if (typeof dns.setDefaultResultOrder === 'function') {
  dns.setDefaultResultOrder('ipv4first');
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootEnvPath = path.resolve(__dirname, '../../.env');

dotenv.config({ path: rootEnvPath, quiet: true });

const rawConnectionString = process.env.DATABASE_URL;

if (!rawConnectionString || !rawConnectionString.trim()) {
  throw new Error(
    'DATABASE_URL is not configured in the root .env file.'
  );
}

function normalizePostgresUrl(urlString) {
  try {
    const parsed = new URL(urlString);
    const sslmode = parsed.searchParams.get('sslmode');
    const compat = parsed.searchParams.get('uselibpqcompat');
    if (
      !compat &&
      (sslmode === 'require' || sslmode === 'prefer' || sslmode === 'verify-ca')
    ) {
      parsed.searchParams.set('sslmode', 'verify-full');
    }
    return parsed.toString();
  } catch {
    return urlString;
  }
}

const connectionString = normalizePostgresUrl(rawConnectionString.trim());

const TRANSIENT_PG_CODES = new Set([
  'ECONNRESET',
  'ETIMEDOUT',
  'EPIPE',
  'EAI_AGAIN',
  'ENOTFOUND',
  'ECONNREFUSED',
  '57P01', // admin_shutdown
  '57P02', // crash_shutdown
  '57P03', // cannot_connect_now
]);

function isTransientConnectionError(err, isSelectQuery) {
  if (!err || typeof err !== 'object') return false;
  const code = err.code || err.cause?.code;
  const msg = String(err.message || err.cause?.message || '');

  // Always safe to retry when TCP/TLS connection failed before reaching Postgres.
  if (
    code === 'ENOTFOUND' ||
    code === 'EAI_AGAIN' ||
    code === 'ECONNREFUSED' ||
    msg.includes('Connection terminated due to connection timeout') ||
    msg.includes('timeout exceeded when trying to connect')
  ) {
    return true;
  }

  // Only retry post-write socket drops for read queries to avoid duplicate writes.
  if (isSelectQuery && (TRANSIENT_PG_CODES.has(code) || msg.includes('Connection terminated'))) {
    return true;
  }

  return false;
}

const { Pool } = pg;

export const pool = new Pool({
  connectionString,
  max: 5,
  // Allow enough time for Neon scale-to-zero cold starts + TLS handshake.
  connectionTimeoutMillis: 25000,
  // Evict idle sockets quickly so stale Neon proxy connections aren't reused.
  idleTimeoutMillis: 15000,
  keepAlive: true,
  keepAliveInitialDelayMillis: 5000,
});

// Prevent idle Neon socket resets (ECONNRESET) from crashing the Node process.
pool.on('error', (err) => {
  console.error(
    '[PostgreSQL pool] Idle client error (connection dropped):',
    err?.code || err?.message || err
  );
});

pool.on('connect', (client) => {
  client.on('error', (err) => {
    console.error(
      '[PostgreSQL client] Connection error:',
      err?.code || err?.message || err
    );
  });
});

const rawPoolQuery = pool.query.bind(pool);
pool.query = async function resilientQuery(...args) {
  const firstArg = args[0];
  const queryText =
    typeof firstArg === 'string'
      ? firstArg
      : typeof firstArg?.text === 'string'
        ? firstArg.text
        : '';
  const isSelectQuery = /^\s*select\b/i.test(queryText);

  let lastError;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      return await rawPoolQuery(...args);
    } catch (err) {
      lastError = err;
      if (attempt < 2 && isTransientConnectionError(err, isSelectQuery)) {
        const delayMs = 350 * (attempt + 1);
        await new Promise((resolve) => setTimeout(resolve, delayMs));
        continue;
      }
      throw err;
    }
  }
  throw lastError;
};

export const db = drizzle({ client: pool, schema });
