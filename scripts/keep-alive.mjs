#!/usr/bin/env node
/**
 * Keeps the Textlio backend awake by calling its health check on a schedule.
 *
 * The backend runs on an instabox sandbox, which pauses after 30 idle minutes
 * on the free plan. Requests to its public port count as activity and also
 * wake a sandbox that paused itself, so pinging every few minutes keeps it up.
 * (It cannot get past the free plan's max-run cap and cooldown.)
 *
 * Usage:
 *   node scripts/keep-alive.mjs https://your-backend.example.com
 *   KEEPALIVE_URL=https://... node scripts/keep-alive.mjs --interval 4
 *   node scripts/keep-alive.mjs --once https://...      # single check (CI)
 */

const HEALTH_PATH = '/api/auth/ok';
const REQUEST_TIMEOUT_MS = 60_000; // waking a paused box can take a while
const RETRIES = 3;
const RETRY_DELAY_MS = 15_000;

function parseArgs(argv) {
  const opts = { once: false, intervalMinutes: 4, url: process.env.KEEPALIVE_URL || '' };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--once') opts.once = true;
    else if (arg === '--interval') opts.intervalMinutes = Number(argv[++i]);
    else if (arg === '-h' || arg === '--help') opts.help = true;
    else if (!arg.startsWith('-')) opts.url = arg;
  }
  return opts;
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const stamp = () => new Date().toISOString();

async function ping(base) {
  const url = `${base.replace(/\/+$/, '')}${HEALTH_PATH}`;
  for (let attempt = 1; attempt <= RETRIES; attempt += 1) {
    const started = Date.now();
    try {
      const res = await fetch(url, {
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        headers: { 'user-agent': 'textlio-keep-alive' },
      });
      const ms = Date.now() - started;
      if (res.ok) {
        console.log(`${stamp()} ok ${res.status} in ${ms} ms`);
        return true;
      }
      console.warn(`${stamp()} attempt ${attempt}: HTTP ${res.status} in ${ms} ms`);
    } catch (err) {
      const reason = err instanceof Error ? err.message : String(err);
      console.warn(`${stamp()} attempt ${attempt}: ${reason}`);
    }
    if (attempt < RETRIES) await sleep(RETRY_DELAY_MS);
  }
  console.error(`${stamp()} backend did not answer after ${RETRIES} attempts`);
  return false;
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help || !opts.url) {
    console.log('Usage: node scripts/keep-alive.mjs [--once] [--interval MINUTES] <backend-url>');
    console.log('       (or set KEEPALIVE_URL)');
    process.exit(opts.help ? 0 : 2);
  }
  if (!/^https?:\/\//.test(opts.url)) {
    console.error('The backend URL must start with http:// or https://');
    process.exit(2);
  }

  if (opts.once) {
    process.exit((await ping(opts.url)) ? 0 : 1);
  }

  const minutes = Number.isFinite(opts.intervalMinutes) && opts.intervalMinutes > 0
    ? opts.intervalMinutes
    : 4;
  console.log(`${stamp()} keeping the backend awake every ${minutes} min (Ctrl+C to stop)`);
  for (;;) {
    await ping(opts.url);
    await sleep(minutes * 60_000);
  }
}

main();
