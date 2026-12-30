import {
  fetchAuthenticatedBackend,
  resolveBackendAssetUrl,
  uploadBinaryMedia,
} from '@/services/backend-api';
import { compressImageForChat } from '@/utils/imageCompression';

export type StatusMediaType = 'text' | 'image' | 'video';
export type StatusDurationHours = 24 | 48 | 72;

export interface UserStatusItem {
  id: string;
  userId: string;
  userName: string;
  userImage: string | null;
  mediaType: StatusMediaType;
  textContent: string | null;
  mediaUrl: string | null;
  bgColor: string | null;
  musicTitle: string | null;
  musicArtist: string | null;
  musicUrl: string | null;
  durationHours: StatusDurationHours;
  expiresAt: string;
  createdAt: string;
}

export interface UserStatusGroup {
  userId: string;
  userName: string;
  userImage: string | null;
  isMine: boolean;
  items: UserStatusItem[];
}

export async function fetchActiveStatuses(): Promise<UserStatusItem[]> {
  const data = await fetchAuthenticatedBackend<{
    statuses?: UserStatusItem[];
    error?: string;
  }>('/statuses', {
    method: 'GET',
    fallbackError: 'Could not load status updates',
  });

  const rows = Array.isArray(data.statuses) ? data.statuses : [];
  return rows.map((row) => ({
    ...row,
    userImage: resolveBackendAssetUrl(row.userImage),
    mediaUrl: resolveBackendAssetUrl(row.mediaUrl),
    musicUrl: resolveBackendAssetUrl(row.musicUrl),
  }));
}

export async function createUserStatus(params: {
  mediaType: StatusMediaType;
  durationHours: StatusDurationHours;
  textContent?: string;
  localFileUri?: string;
  fileName?: string;
  mimeType?: string;
  width?: number;
  height?: number;
  bgColor?: string;
  musicTitle?: string | null;
  musicArtist?: string | null;
  musicUrl?: string | null;
  onProgress?: (percent: number, stage: string) => void;
}): Promise<UserStatusItem> {
  let uploadedMediaUrl: string | undefined;

  if (
    (params.mediaType === 'image' || params.mediaType === 'video') &&
    params.localFileUri
  ) {
    let uploadUri = params.localFileUri;
    let uploadName =
      params.fileName ||
      `status-${Date.now()}.${params.mediaType === 'video' ? 'mp4' : 'jpg'}`;
    let uploadMime =
      params.mimeType ||
      (params.mediaType === 'video' ? 'video/mp4' : 'image/jpeg');

    if (params.mediaType === 'image') {
      params.onProgress?.(8, 'Optimizing image…');
      const compressed = await compressImageForChat({
        uri: uploadUri,
        fileName: uploadName,
        mimeType: uploadMime,
        width: params.width ?? 1440,
        height: params.height ?? 1440,
        maxDimension: 1440,
        compress: 0.8,
      });
      uploadUri = compressed.uri;
      uploadName = compressed.fileName;
      uploadMime = compressed.mimeType;
    }

    params.onProgress?.(15, `Uploading ${params.mediaType}…`);
    const uploaded = await uploadBinaryMedia({
      uri: uploadUri,
      fileName: uploadName,
      mimeType: uploadMime,
      onProgress: (fraction) => {
        const pct = Math.min(92, Math.round(15 + fraction * 77));
        params.onProgress?.(pct, `Uploading ${params.mediaType} (${pct}%)…`);
      },
    });
    uploadedMediaUrl = uploaded.url;
  }

  params.onProgress?.(95, 'Publishing status…');
  const data = await fetchAuthenticatedBackend<{
    status?: UserStatusItem;
    error?: string;
  }>('/statuses', {
    method: 'POST',
    body: {
      mediaType: params.mediaType,
      durationHours: params.durationHours,
      textContent: params.textContent,
      mediaUrl: uploadedMediaUrl,
      bgColor: params.bgColor,
      musicTitle: params.musicTitle ?? null,
      musicArtist: params.musicArtist ?? null,
      musicUrl: params.musicUrl ?? null,
    },
    fallbackError: 'Could not publish status',
  });

  if (!data.status) {
    throw new Error('Could not publish status');
  }

  params.onProgress?.(100, 'Published');
  return {
    ...data.status,
    userImage: resolveBackendAssetUrl(data.status.userImage),
    mediaUrl: resolveBackendAssetUrl(data.status.mediaUrl),
    musicUrl: resolveBackendAssetUrl(data.status.musicUrl),
  };
}

export async function deleteUserStatus(statusId: string): Promise<void> {
  await fetchAuthenticatedBackend<{ deleted?: boolean; error?: string }>(
    `/statuses/${encodeURIComponent(statusId)}`,
    {
      method: 'DELETE',
      fallbackError: 'Could not delete status',
    }
  );
}

export function groupStatusesByUser(
  statuses: UserStatusItem[],
  currentUserId: string | null
): UserStatusGroup[] {
  const byUser = new Map<string, UserStatusGroup>();

  for (const item of statuses) {
    const existing = byUser.get(item.userId);
    if (existing) {
      existing.items.push(item);
    } else {
      byUser.set(item.userId, {
        userId: item.userId,
        userName: item.userName,
        userImage: item.userImage,
        isMine: Boolean(currentUserId && item.userId === currentUserId),
        items: [item],
      });
    }
  }

  const groups = Array.from(byUser.values());
  groups.sort((a, b) => Number(b.isMine) - Number(a.isMine));
  return groups;
}

/** "Just now", "12 min ago", "3 h ago", "Yesterday", "2 days ago". */
export function formatStatusAge(iso: string): string {
  const ms = Date.now() - Date.parse(iso);
  if (!Number.isFinite(ms) || ms < 60_000) return 'Just now';
  const mins = Math.floor(ms / 60_000);
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} h ago`;
  return hours < 48 ? 'Yesterday' : `${Math.floor(hours / 24)} days ago`;
}

/** "expires in 23 h" */
export function formatStatusExpiry(iso: string): string {
  const mins = Math.ceil((Date.parse(iso) - Date.now()) / 60_000);
  if (!Number.isFinite(mins) || mins <= 0) return 'expiring';
  return mins < 60 ? `expires in ${mins} min` : `expires in ${Math.floor(mins / 60)} h`;
}
