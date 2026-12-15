import dotenv from 'dotenv';
import { defineConfig } from 'drizzle-kit';

dotenv.config({ path: '.env' });

// Prefer a direct (unpooled) connection for future migrations when configured,
// falling back to the primary DATABASE_URL.
const databaseUrl =
  process.env.DATABASE_URL_DIRECT || process.env.DATABASE_URL;

if (!databaseUrl) {
  throw new Error(
    'Missing database connection string: set DATABASE_URL (or DATABASE_URL_DIRECT) in the root .env file.'
  );
}

export default defineConfig({
  dialect: 'postgresql',
  schema: './server/db/schema.ts',
  out: './server/db/migrations',
  dbCredentials: {
    url: databaseUrl,
  },
});
