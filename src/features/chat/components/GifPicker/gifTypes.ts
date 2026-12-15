/**
 * GIF types, provider adapter, and Stream Chat attachment helper.
 *
 * Provider resolution order:
 * 1. Backend proxy URL (`EXPO_PUBLIC_GIF_PROXY_URL`) — RECOMMENDED so GIPHY/Tenor
 *    API keys stay on your Node server and are never bundled into the mobile app.
 *    Expected endpoints:
 *      GET <PROXY_URL>/trending
 *      GET <PROXY_URL>/search?q=<query>
 *    Returning `{ gifs: GifItem[] }`.
 * 2. Local placeholder GIF data when no provider is configured yet.
 */

export type GifSource = 'giphy' | 'tenor' | 'proxy' | 'placeholder';

export interface GifItem {
  id: string;
  title: string;
  /** Full animated GIF URL (undefined when using local placeholder cards). */
  url?: string;
  /** Lighter preview URL for the grid. */
  previewUrl?: string;
  width: number;
  height: number;
  keywords: string[];
  /** Fallback visual card colors/emoji used before a GIF API is connected. */
  placeholderColor?: string;
  placeholderEmoji?: string;
  source: GifSource;
}

/**
 * Shape expected by Stream Chat message `attachments` when integrating
 * real GIF messages later (`channel.sendMessage({ text: '', attachments: [toStreamGifAttachment(gif)] })`).
 */
export interface StreamGifAttachment {
  type: 'gif';
  title: string;
  image_url?: string;
  thumb_url?: string;
  original_width: number;
  original_height: number;
}

export function toStreamGifAttachment(gif: GifItem): StreamGifAttachment {
  return {
    type: 'gif',
    title: gif.title,
    image_url: gif.url,
    thumb_url: gif.previewUrl ?? gif.url,
    original_width: gif.width,
    original_height: gif.height,
  };
}

export const GIF_QUICK_FILTERS = [
  { id: 'trending', label: 'Trending', query: '' },
  { id: 'reactions', label: 'Reactions', query: 'wow' },
  { id: 'happy', label: 'Happy', query: 'happy' },
  { id: 'laugh', label: 'Laugh', query: 'lol' },
  { id: 'celebrate', label: 'Celebrate', query: 'party' },
] as const;

export const PLACEHOLDER_TRENDING_GIFS: GifItem[] = [
  {
    id: 'gif-placeholder-celebrate',
    title: 'Party Celebration',
    width: 320,
    height: 220,
    keywords: ['party', 'celebrate', 'confetti', 'yay', 'happy'],
    placeholderColor: '#EDE9FE',
    placeholderEmoji: '🥳',
    source: 'placeholder',
  },
  {
    id: 'gif-placeholder-mindblown',
    title: 'Mind Blown',
    width: 320,
    height: 220,
    keywords: ['wow', 'shock', 'mindblown', 'reactions'],
    placeholderColor: '#DBEAFE',
    placeholderEmoji: '🤯',
    source: 'placeholder',
  },
  {
    id: 'gif-placeholder-laugh',
    title: 'Cracking Up',
    width: 320,
    height: 220,
    keywords: ['lol', 'haha', 'laugh', 'funny'],
    placeholderColor: '#FEF3C7',
    placeholderEmoji: '🤣',
    source: 'placeholder',
  },
  {
    id: 'gif-placeholder-thumbs',
    title: 'Big Thumbs Up',
    width: 320,
    height: 220,
    keywords: ['ok', 'yes', 'nice', 'approve', 'wow'],
    placeholderColor: '#DCFCE7',
    placeholderEmoji: '👍',
    source: 'placeholder',
  },
  {
    id: 'gif-placeholder-cat',
    title: 'Typing Cat',
    width: 320,
    height: 220,
    keywords: ['cat', 'typing', 'work', 'funny', 'happy'],
    placeholderColor: '#FCE7F3',
    placeholderEmoji: '🐱',
    source: 'placeholder',
  },
  {
    id: 'gif-placeholder-rocket',
    title: 'Rocket Launch',
    width: 320,
    height: 220,
    keywords: ['rocket', 'fast', 'ship', 'party', 'celebrate'],
    placeholderColor: '#E0E7FF',
    placeholderEmoji: '🚀',
    source: 'placeholder',
  },
  {
    id: 'gif-placeholder-coffee',
    title: 'Morning Coffee',
    width: 320,
    height: 220,
    keywords: ['coffee', 'morning', 'happy', 'chill'],
    placeholderColor: '#F3E8E2',
    placeholderEmoji: '☕',
    source: 'placeholder',
  },
  {
    id: 'gif-placeholder-fire',
    title: 'Pure Fire',
    width: 320,
    height: 220,
    keywords: ['fire', 'lit', 'awesome', 'wow'],
    placeholderColor: '#FFEDD5',
    placeholderEmoji: '🔥',
    source: 'placeholder',
  },
];

const GIF_PROXY_URL = process.env.EXPO_PUBLIC_GIF_PROXY_URL?.trim();

export function isGifProviderConfigured(): boolean {
  return Boolean(GIF_PROXY_URL);
}

/**
 * Fetches trending or searched GIFs from your backend GIF proxy when configured,
 * or filters local placeholder GIFs otherwise.
 */
export async function fetchGifs(
  query: string,
  signal?: AbortSignal
): Promise<{ items: GifItem[]; isPlaceholder: boolean }> {
  const trimmed = query.trim().toLowerCase();

  if (GIF_PROXY_URL) {
    const base = GIF_PROXY_URL.replace(/\/+$/, '');
    const endpoint = trimmed
      ? `${base}/search?q=${encodeURIComponent(trimmed)}`
      : `${base}/trending`;

    const response = await fetch(endpoint, { signal });
    if (!response.ok) {
      throw new Error(`GIF request failed (${response.status})`);
    }
    const data = (await response.json()) as { gifs?: GifItem[] };
    return {
      items: Array.isArray(data.gifs) ? data.gifs : [],
      isPlaceholder: false,
    };
  }

  // Local fallback when no backend GIF proxy is configured.
  const items = trimmed
    ? PLACEHOLDER_TRENDING_GIFS.filter(
        (gif) =>
          gif.title.toLowerCase().includes(trimmed) ||
          gif.keywords.some((kw) => kw.toLowerCase().includes(trimmed))
      )
    : PLACEHOLDER_TRENDING_GIFS;

  return { items, isPlaceholder: true };
}
