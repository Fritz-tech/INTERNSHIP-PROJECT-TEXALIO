import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Loads backend configuration.
 *
 * Backend secrets live in server/.env so they never sit in the Expo project's
 * root .env, which Expo tooling (e.g. `eas deploy`) reads and uploads. The root
 * .env is still loaded as a fallback for older checkouts; values already set
 * (by the process environment or server/.env) are never overwritten.
 */
const __dirname = path.dirname(fileURLToPath(import.meta.url));

dotenv.config({ path: path.resolve(__dirname, '.env'), quiet: true });
dotenv.config({ path: path.resolve(__dirname, '../.env'), quiet: true });
