import dotenv from 'dotenv';
import { sql } from 'drizzle-orm';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { db, pool } from './client.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootEnvPath = path.resolve(__dirname, '../../.env');

dotenv.config({ path: rootEnvPath, quiet: true });

function getSafeErrorExplanation(error) {
  const code =
    error && typeof error === 'object' && 'code' in error && error.code
      ? String(error.code)
      : 'UNKNOWN';

  switch (code) {
    case 'ENOTFOUND':
    case 'EAI_AGAIN':
      return {
        code,
        reason: 'Database host could not be resolved. Check network connectivity or endpoint configuration.',
      };
    case 'ECONNREFUSED':
      return {
        code,
        reason: 'Connection was refused by the database endpoint.',
      };
    case 'ETIMEDOUT':
      return {
        code,
        reason: 'Connection timed out while reaching PostgreSQL.',
      };
    case '28P01':
    case '28000':
      return {
        code,
        reason: 'PostgreSQL authentication failed. Verify database credentials in .env.',
      };
    case '3D000':
      return {
        code,
        reason: 'Target database name was not found on the PostgreSQL server.',
      };
    default:
      return {
        code,
        reason: 'PostgreSQL connection check failed. Verify DATABASE_URL and network access.',
      };
  }
}

async function runConnectionTest() {
  try {
    const result = await db.execute(sql`SELECT 1 AS connected`);
    const row = result.rows?.[0];

    if (row && Number(row.connected) === 1) {
      console.log('PostgreSQL connection test succeeded (SELECT 1 returned 1).');
    } else {
      console.log('PostgreSQL connection test succeeded.');
    }
  } catch (error) {
    const safeError = getSafeErrorExplanation(error);
    console.error(
      `PostgreSQL connection test failed (code: ${safeError.code}): ${safeError.reason}`
    );
    process.exitCode = 1;
  } finally {
    await pool.end().catch(() => {});
  }
}

await runConnectionTest();
