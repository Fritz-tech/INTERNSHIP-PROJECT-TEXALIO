function isNetworkOrTimeoutError(message: string, name?: unknown): boolean {
  if (name === 'AbortError' || name === 'TimeoutError') return true;
  const lower = message.toLowerCase();
  return (
    lower.includes('network request failed') ||
    lower.includes('failed to fetch') ||
    lower.includes('timeout') ||
    lower.includes('timed out') ||
    lower.includes('aborted') ||
    lower.includes('could not connect')
  );
}

export function getAuthErrorMessage(error: unknown, fallback: string): string {
  if (error && typeof error === 'object') {
    const record = error as { message?: unknown; name?: unknown; status?: unknown };
    const message =
      typeof record.message === 'string' ? record.message.trim() : '';

    if (
      isNetworkOrTimeoutError(message, record.name) ||
      record.status === 0
    ) {
      return 'Could not reach Textlio. Check your internet connection and try again.';
    }

    if (message.length > 0) {
      return message;
    }
  }
  return fallback;
}

export function getAuthErrorCode(error: unknown): string | undefined {
  if (error && typeof error === 'object' && 'code' in error) {
    const code = (error as { code?: unknown }).code;
    if (typeof code === 'string') {
      return code;
    }
  }
  return undefined;
}
