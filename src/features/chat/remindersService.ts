import { fetchAuthenticatedBackend } from '@/services/backend-api';

export type ReminderType = 'event' | 'book';

export interface ChatReminder {
  id: string;
  channelCid: string;
  creatorId: string;
  reminderType: ReminderType;
  title: string;
  notes: string | null;
  remindAt: string;
  completed: boolean;
  createdAt: string;
}

export async function fetchChannelReminders(
  channelCid: string
): Promise<ChatReminder[]> {
  const data = await fetchAuthenticatedBackend<{
    reminders?: ChatReminder[];
    error?: string;
  }>(`/reminders?channelCid=${encodeURIComponent(channelCid)}`, {
    method: 'GET',
    fallbackError: 'Could not load reminders',
  });

  return Array.isArray(data.reminders) ? data.reminders : [];
}

/** Every reminder the signed-in user created, across all chats. */
export async function fetchMyReminders(): Promise<ChatReminder[]> {
  const data = await fetchAuthenticatedBackend<{
    reminders?: ChatReminder[];
    error?: string;
  }>('/reminders', {
    method: 'GET',
    fallbackError: 'Could not load reminders',
  });

  return Array.isArray(data.reminders) ? data.reminders : [];
}

export async function createChatReminder(params: {
  channelCid: string;
  reminderType: ReminderType;
  title: string;
  notes?: string;
  remindAt: string;
}): Promise<ChatReminder> {
  const data = await fetchAuthenticatedBackend<{
    reminder?: ChatReminder;
    error?: string;
  }>('/reminders', {
    method: 'POST',
    body: params,
    fallbackError: 'Could not save reminder',
  });

  if (!data.reminder) {
    throw new Error('Could not save reminder');
  }
  return data.reminder;
}

export async function toggleReminderCompleted(
  id: string,
  completed: boolean
): Promise<ChatReminder> {
  const data = await fetchAuthenticatedBackend<{
    reminder?: ChatReminder;
    error?: string;
  }>(`/reminders/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: { completed },
    fallbackError: 'Could not update reminder',
  });

  if (!data.reminder) {
    throw new Error('Could not update reminder');
  }
  return data.reminder;
}

export async function deleteChatReminder(id: string): Promise<void> {
  await fetchAuthenticatedBackend<{ deleted?: boolean; error?: string }>(
    `/reminders/${encodeURIComponent(id)}`,
    {
      method: 'DELETE',
      fallbackError: 'Could not delete reminder',
    }
  );
}

export function formatReminderWhen(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';

  const now = new Date();
  const timeText = d.toLocaleTimeString([], {
    hour: 'numeric',
    minute: '2-digit',
  });

  if (
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate()
  ) {
    return `Today · ${timeText}`;
  }

  const tomorrow = new Date(now);
  tomorrow.setDate(now.getDate() + 1);
  if (
    d.getFullYear() === tomorrow.getFullYear() &&
    d.getMonth() === tomorrow.getMonth() &&
    d.getDate() === tomorrow.getDate()
  ) {
    return `Tomorrow · ${timeText}`;
  }

  const dateText = d.toLocaleDateString([], {
    month: 'short',
    day: 'numeric',
  });
  return `${dateText} · ${timeText}`;
}
