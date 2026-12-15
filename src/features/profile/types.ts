export interface ProfileData {
  id: string | null;
  name: string;
  username: string;
  about: string;
  phone: string;
  email: string;
  emailVerified: boolean;
  joinedAt: string | null;
  photoUri: string | null;
  hasLocalPhotoPreview: boolean;
  isAuthenticated: boolean;
}

export interface EditProfileValues {
  name: string;
  username: string;
  about: string;
  phone: string;
}

export function formatJoinedDate(value: string | Date | null | undefined): string {
  if (!value) return 'Not available';
  const parsed = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(parsed.getTime())) return 'Not available';

  return parsed.toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
}
