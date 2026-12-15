import { useEffect, useState } from 'react';

const MINUTE_MS = 60_000;
const HOUR_MS = 3_600_000;

/**
 * Converts Stream Chat v10 timestamps (nanosecond numbers, millisecond numbers,
 * Date instances, or ISO strings) into Unix epoch milliseconds.
 * Never fabricates or defaults to the current time.
 */
export function parseStreamTimestampMs(value: unknown): number | null {
  if (value === null || value === undefined) {
    return null;
  }

  if (value instanceof Date) {
    const ms = value.getTime();
    return Number.isFinite(ms) && ms > 0 ? ms : null;
  }

  if (typeof value === 'number') {
    if (!Number.isFinite(value) || value <= 0) {
      return null;
    }
    // Stream Chat TimestampNS uses Unix nanoseconds (~1.7e18).
    if (value >= 1e16) {
      return Math.floor(value / 1_000_000);
    }
    // Microseconds (~1.7e15)
    if (value >= 1e14) {
      return Math.floor(value / 1_000);
    }
    // Milliseconds (~1.7e12)
    if (value >= 1e10) {
      return Math.floor(value);
    }
    // Seconds (~1.7e9)
    return Math.floor(value * 1_000);
  }

  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) return null;

    if (/^\d+$/.test(trimmed)) {
      return parseStreamTimestampMs(Number(trimmed));
    }

    const parsed = Date.parse(trimmed);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
  }

  return null;
}

/**
 * Formats a real Stream conversation timestamp for chat list rows.
 */
export function formatConversationTime(value: unknown): string | null {
  const ms = parseStreamTimestampMs(value);
  if (ms === null) return null;

  const date = new Date(ms);
  const now = new Date();
  const isSameDay =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();

  if (isSameDay) {
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }

  return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

function getLocalDayStartMs(ms: number): number {
  const d = new Date(ms);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}

/**
 * Formats genuine Stream presence into a clean user-facing status string.
 * Never fabricates timestamps: returns "Offline" when `lastActiveMs` is unavailable.
 */
export function formatLastSeenStatus(params: {
  online: boolean;
  lastActiveMs: number | null;
  nowMs?: number;
}): { isOnline: boolean; label: string } {
  const { online, lastActiveMs, nowMs = Date.now() } = params;

  if (online) {
    return { isOnline: true, label: 'Online' };
  }

  if (lastActiveMs === null || !Number.isFinite(lastActiveMs)) {
    return { isOnline: false, label: 'Offline' };
  }

  const diffMs = Math.max(0, nowMs - lastActiveMs);
  const activeDayStart = getLocalDayStartMs(lastActiveMs);
  const nowDayStart = getLocalDayStartMs(nowMs);
  const calendarDayDiff = Math.round(
    (nowDayStart - activeDayStart) / 86_400_000
  );

  if (calendarDayDiff <= 0) {
    if (diffMs < MINUTE_MS) {
      return { isOnline: false, label: 'Last seen just now' };
    }

    if (diffMs < HOUR_MS) {
      const minutes = Math.floor(diffMs / MINUTE_MS);
      return {
        isOnline: false,
        label: `Last seen ${minutes} ${minutes === 1 ? 'minute' : 'minutes'} ago`,
      };
    }

    const hours = Math.floor(diffMs / HOUR_MS);
    return {
      isOnline: false,
      label: `Last seen ${hours} ${hours === 1 ? 'hour' : 'hours'} ago`,
    };
  }

  if (calendarDayDiff === 1) {
    return { isOnline: false, label: 'Last seen yesterday' };
  }

  const activeDate = new Date(lastActiveMs);
  const nowDate = new Date(nowMs);
  const formattedDate = activeDate.toLocaleDateString([], {
    month: 'short',
    day: 'numeric',
    ...(activeDate.getFullYear() !== nowDate.getFullYear()
      ? { year: 'numeric' }
      : {}),
  });

  return { isOnline: false, label: `Last seen ${formattedDate}` };
}

/**
 * Provides a lightweight UI clock tick every 30 seconds while relative
 * last-seen labels are displayed so "Last seen just now" advances naturally
 * without making network requests.
 */
export function usePresenceClock(enabled = true, intervalMs = 30_000): number {
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (!enabled) {
      return undefined;
    }

    const timer = setInterval(() => {
      setNowMs(Date.now());
    }, intervalMs);

    return () => {
      clearInterval(timer);
    };
  }, [enabled, intervalMs]);

  return nowMs;
}
