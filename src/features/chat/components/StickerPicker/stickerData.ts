import type { ImageSource } from 'expo-image';

/**
 * Static sticker pack definitions.
 * Kept separate from UI so real PNG/WebP/Lottie sticker assets can be dropped
 * into `image` later without changing StickerPicker or chat screen logic.
 */

export type StickerCategoryId = 'reactions' | 'cute' | 'greetings' | 'celebrate';

export interface StickerItem {
  id: string;
  label: string;
  category: StickerCategoryId;
  keywords: string[];
  /** Placeholder sticker artwork rendered when `image` is not yet provided. */
  emoji: string;
  /** Subtle tint behind the placeholder sticker card. */
  badgeColor: string;
  /** Optional real sticker image asset (e.g. `require(...)` or `{ uri }`). */
  image?: ImageSource | number;
}

export interface StickerCategory {
  id: StickerCategoryId;
  label: string;
  icon: string;
  stickers: StickerItem[];
}

export const STICKER_CATEGORIES: StickerCategory[] = [
  {
    id: 'reactions',
    label: 'Reactions',
    icon: '🔥',
    stickers: [
      {
        id: 'rx-thumbs-up',
        label: 'Nice!',
        category: 'reactions',
        keywords: ['like', 'ok', 'yes', 'good', 'approve'],
        emoji: '👍',
        badgeColor: '#E5E1FA',
      },
      {
        id: 'rx-fire',
        label: 'On Fire',
        category: 'reactions',
        keywords: ['lit', 'hot', 'awesome', 'amazing'],
        emoji: '🔥',
        badgeColor: '#FFE8D6',
      },
      {
        id: 'rx-lol',
        label: 'Haha!',
        category: 'reactions',
        keywords: ['laugh', 'funny', 'rofl', 'lol'],
        emoji: '🤣',
        badgeColor: '#FFF3CC',
      },
      {
        id: 'rx-heart-eyes',
        label: 'Love It',
        category: 'reactions',
        keywords: ['love', 'adore', 'heart', 'crush'],
        emoji: '😍',
        badgeColor: '#FFE0E9',
      },
      {
        id: 'rx-mindblown',
        label: 'Whoa!',
        category: 'reactions',
        keywords: ['shock', 'mindblown', 'wow'],
        emoji: '🤯',
        badgeColor: '#E2F3FF',
      },
      {
        id: 'rx-clap',
        label: 'Bravo',
        category: 'reactions',
        keywords: ['applause', 'clap', 'congrats'],
        emoji: '👏',
        badgeColor: '#E0F7EB',
      },
      {
        id: 'rx-100',
        label: '100%',
        category: 'reactions',
        keywords: ['perfect', 'agree', 'facts'],
        emoji: '💯',
        badgeColor: '#FFE3E3',
      },
      {
        id: 'rx-think',
        label: 'Hmm...',
        category: 'reactions',
        keywords: ['thinking', 'curious', 'wonder'],
        emoji: '🤔',
        badgeColor: '#EDE9FE',
      },
    ],
  },
  {
    id: 'cute',
    label: 'Cute',
    icon: '🐱',
    stickers: [
      {
        id: 'cute-cat',
        label: 'Meow',
        category: 'cute',
        keywords: ['cat', 'kitty', 'pet'],
        emoji: '🐱',
        badgeColor: '#FFF0D6',
      },
      {
        id: 'cute-puppy',
        label: 'Woof!',
        category: 'cute',
        keywords: ['dog', 'puppy', 'pet'],
        emoji: '🐶',
        badgeColor: '#FCE8D5',
      },
      {
        id: 'cute-panda',
        label: 'Cozy',
        category: 'cute',
        keywords: ['panda', 'bear', 'chill'],
        emoji: '🐼',
        badgeColor: '#E6F4EA',
      },
      {
        id: 'cute-bunny',
        label: 'Hoppy',
        category: 'cute',
        keywords: ['rabbit', 'bunny', 'happy'],
        emoji: '🐰',
        badgeColor: '#FFE5EC',
      },
      {
        id: 'cute-fox',
        label: 'Clever',
        category: 'cute',
        keywords: ['fox', 'smart', 'animal'],
        emoji: '🦊',
        badgeColor: '#FFE8D6',
      },
      {
        id: 'cute-frog',
        label: 'Ribbit',
        category: 'cute',
        keywords: ['frog', 'green', 'chill'],
        emoji: '🐸',
        badgeColor: '#DCFCE7',
      },
      {
        id: 'cute-unicorn',
        label: 'Magic',
        category: 'cute',
        keywords: ['unicorn', 'sparkle', 'dream'],
        emoji: '🦄',
        badgeColor: '#F3E8FF',
      },
      {
        id: 'cute-bee',
        label: 'Busy Bee',
        category: 'cute',
        keywords: ['bee', 'work', 'buzz'],
        emoji: '🐝',
        badgeColor: '#FEF9C3',
      },
    ],
  },
  {
    id: 'greetings',
    label: 'Greetings',
    icon: '👋',
    stickers: [
      {
        id: 'greet-wave',
        label: 'Hey!',
        category: 'greetings',
        keywords: ['hello', 'hi', 'wave', 'hey'],
        emoji: '👋',
        badgeColor: '#E5E1FA',
      },
      {
        id: 'greet-morning',
        label: 'Morning!',
        category: 'greetings',
        keywords: ['sun', 'good morning', 'day'],
        emoji: '☀️',
        badgeColor: '#FEF3C7',
      },
      {
        id: 'greet-coffee',
        label: 'Coffee?',
        category: 'greetings',
        keywords: ['coffee', 'tea', 'break', 'morning'],
        emoji: '☕',
        badgeColor: '#F3E8E2',
      },
      {
        id: 'greet-salute',
        label: 'On It!',
        category: 'greetings',
        keywords: ['salute', 'roger', 'yes', 'ready'],
        emoji: '🫡',
        badgeColor: '#DCFCE7',
      },
      {
        id: 'greet-hug',
        label: 'Hugs',
        category: 'greetings',
        keywords: ['hug', 'care', 'warm'],
        emoji: '🫂',
        badgeColor: '#E0E7FF',
      },
      {
        id: 'greet-heart-hands',
        label: 'Thanks!',
        category: 'greetings',
        keywords: ['love', 'thank you', 'appreciate'],
        emoji: '🫶',
        badgeColor: '#FCE7F3',
      },
      {
        id: 'greet-sleep',
        label: 'Goodnight',
        category: 'greetings',
        keywords: ['night', 'sleep', 'bye'],
        emoji: '😴',
        badgeColor: '#E0E7FF',
      },
      {
        id: 'greet-peace',
        label: 'See Ya',
        category: 'greetings',
        keywords: ['peace', 'bye', 'later'],
        emoji: '✌️',
        badgeColor: '#E0F2FE',
      },
    ],
  },
  {
    id: 'celebrate',
    label: 'Celebrate',
    icon: '🎉',
    stickers: [
      {
        id: 'cel-party',
        label: 'Party!',
        category: 'celebrate',
        keywords: ['party', 'celebrate', 'congrats'],
        emoji: '🥳',
        badgeColor: '#FEF3C7',
      },
      {
        id: 'cel-popper',
        label: 'Congrats!',
        category: 'celebrate',
        keywords: ['confetti', 'celebration', 'yay'],
        emoji: '🎉',
        badgeColor: '#FFE4E6',
      },
      {
        id: 'cel-trophy',
        label: 'Winner',
        category: 'celebrate',
        keywords: ['win', 'award', 'best', 'champion'],
        emoji: '🏆',
        badgeColor: '#FEF9C3',
      },
      {
        id: 'cel-rocket',
        label: 'Launch!',
        category: 'celebrate',
        keywords: ['rocket', 'ship', 'fast', 'go'],
        emoji: '🚀',
        badgeColor: '#E0E7FF',
      },
      {
        id: 'cel-sparkles',
        label: 'Shine',
        category: 'celebrate',
        keywords: ['sparkle', 'magic', 'star'],
        emoji: '✨',
        badgeColor: '#F3E8FF',
      },
      {
        id: 'cel-cake',
        label: 'Birthday!',
        category: 'celebrate',
        keywords: ['cake', 'birthday', 'sweet'],
        emoji: '🎂',
        badgeColor: '#FCE7F3',
      },
      {
        id: 'cel-toast',
        label: 'Cheers!',
        category: 'celebrate',
        keywords: ['cheers', 'toast', 'drink'],
        emoji: '🥂',
        badgeColor: '#FEF3C7',
      },
      {
        id: 'cel-bullseye',
        label: 'Nailed It',
        category: 'celebrate',
        keywords: ['target', 'goal', 'exact'],
        emoji: '🎯',
        badgeColor: '#FFE4E6',
      },
    ],
  },
];

export const ALL_STICKERS: StickerItem[] = STICKER_CATEGORIES.flatMap(
  (category) => category.stickers
);

const STICKER_BY_ID = new Map<string, StickerItem>(
  ALL_STICKERS.map((sticker) => [sticker.id, sticker])
);

/** Resolves a persisted sticker ID back to its full StickerItem definition. */
export function getStickerById(id: string): StickerItem | undefined {
  return STICKER_BY_ID.get(id);
}
