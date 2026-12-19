/** Avatar tint pairs from the redesign: soft background + readable initials. */
const LIGHT: readonly [string, string][] = [
  ['#E9E6FF', '#4A3DE0'], // lilac
  ['#DDF5E8', '#17794A'], // mint
  ['#FFE7D9', '#A4471A'], // peach
  ['#DDEEFF', '#1D5FA8'], // sky
  ['#EEF8C6', '#4F6300'], // lime
  ['#FFE1E6', '#B0263F'], // rose
];

const DARK: readonly [string, string][] = [
  ['#2A2650', '#B4ADFF'],
  ['#173326', '#6FD8A0'],
  ['#3A2418', '#FFB08A'],
  ['#16283D', '#8CC2FF'],
  ['#2A3110', '#D7F25A'],
  ['#3A1A22', '#FF9DB0'],
];

export function getAvatarColors(seed: string, isDark: boolean): { bg: string; fg: string } {
  const palette = isDark ? DARK : LIGHT;
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  }
  const [bg, fg] = palette[Math.abs(hash) % palette.length] ?? palette[0];
  return { bg, fg };
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'T';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase();
}
