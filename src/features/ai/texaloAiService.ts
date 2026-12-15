import AsyncStorage from '@react-native-async-storage/async-storage';

import {
  fetchAuthenticatedBackend,
  resolveBackendAssetUrl,
  uploadBinaryMedia,
} from '@/services/backend-api';

export type TexaloAiMode =
  | 'talk'
  | 'write_message'
  | 'study'
  | 'image_gen'
  | 'video_gen'
  | 'video_edit'
  | 'notes';

export interface TexaloAiModelOption {
  id: string;
  name: string;
  provider: string;
  category: 'image' | 'video';
  badge?: string;
  pricingHint?: string;
  pricingDesc?: string;
  taskTypes?: string[];
  supportsImageInput?: boolean;
  supportsVideoInput?: boolean;
  featured?: boolean;
}

export interface TexaloAiModelsCatalog {
  configured: boolean;
  featuredImageModels: TexaloAiModelOption[];
  featuredVideoModels: TexaloAiModelOption[];
  catalogImageModels: TexaloAiModelOption[];
  catalogVideoModels: TexaloAiModelOption[];
  error?: unknown;
}

export const DEFAULT_TEXALO_IMAGE_MODELS: TexaloAiModelOption[] = [
  {
    id: 'nano-banana-3',
    name: 'Nano Banana 3',
    provider: 'Google',
    category: 'image',
    badge: 'Fast · Edit',
    pricingHint: '~4 cr',
    supportsImageInput: true,
    featured: true,
  },
  {
    id: 'gpt-image-2-text-to-image',
    name: 'GPT Image 2',
    provider: 'OpenAI',
    category: 'image',
    badge: 'Typography',
    pricingHint: '~6 cr',
    supportsImageInput: true,
    featured: true,
  },
  {
    id: 'flux-3/klein-text-to-image',
    name: 'FLUX 3 Klein',
    provider: 'Black Forest Labs',
    category: 'image',
    badge: 'Best Value',
    pricingHint: '~1.6 cr',
    supportsImageInput: false,
    featured: true,
  },
  {
    id: 'flux-2/pro-text-to-image',
    name: 'FLUX.2 Pro',
    provider: 'Black Forest Labs',
    category: 'image',
    badge: 'Photoreal',
    pricingHint: '~5 cr',
    supportsImageInput: true,
    featured: true,
  },
  {
    id: 'google/imagen4-fast',
    name: 'Imagen 4 Fast',
    provider: 'Google',
    category: 'image',
    badge: 'Sharp',
    pricingHint: '~4 cr',
    supportsImageInput: false,
    featured: true,
  },
  {
    id: 'seedream/5-5-text-to-image',
    name: 'Seedream 5.5',
    provider: 'ByteDance',
    category: 'image',
    badge: 'Creative',
    pricingHint: '~3.6 cr',
    supportsImageInput: true,
    featured: true,
  },
  {
    id: 'grok-imagine-image-2-0/text-to-image',
    name: 'Grok Imagine 2.0',
    provider: 'Grok',
    category: 'image',
    badge: 'Stylized',
    pricingHint: '~4 cr',
    supportsImageInput: true,
    featured: true,
  },
  {
    id: 'qwen3/text-to-image',
    name: 'Qwen Image 3.0',
    provider: 'Qwen',
    category: 'image',
    badge: 'Versatile',
    pricingHint: '~4.8 cr',
    supportsImageInput: true,
    featured: true,
  },
];

export const DEFAULT_TEXALO_VIDEO_MODELS: TexaloAiModelOption[] = [
  {
    id: 'google/gemini-omni-flash-1-2',
    name: 'Gemini Omni 1.2 Flash',
    provider: 'Google',
    category: 'video',
    badge: 'Text · Img · Vid',
    pricingHint: '~4 cr/s',
    supportsImageInput: true,
    supportsVideoInput: true,
    featured: true,
  },
  {
    id: 'bytedance/v1-lite-text-to-video',
    name: 'Seedance V1 Lite',
    provider: 'ByteDance',
    category: 'video',
    badge: 'Best Value',
    pricingHint: '~2 cr/s',
    supportsImageInput: true,
    featured: true,
  },
  {
    id: 'grok-imagine/text-to-video',
    name: 'Grok Imagine Video',
    provider: 'Grok',
    category: 'video',
    badge: 'With Audio',
    pricingHint: '~2.4 cr/s',
    supportsImageInput: true,
    featured: true,
  },
  {
    id: 'pixverse-v6/text-to-video',
    name: 'Pixverse V6',
    provider: 'Pixverse',
    category: 'video',
    badge: 'Smooth',
    pricingHint: '~4 cr/s',
    supportsImageInput: true,
    featured: true,
  },
  {
    id: 'hailuo/02-text-to-video-standard',
    name: 'Hailuo 02 Standard',
    provider: 'Hailuo',
    category: 'video',
    badge: 'Physics',
    pricingHint: '~5 cr/s',
    supportsImageInput: true,
    featured: true,
  },
  {
    id: 'veo-3-1',
    name: 'Veo 3.1 Lite',
    provider: 'Google',
    category: 'video',
    badge: 'Cinema HD',
    pricingHint: '~30 cr',
    supportsImageInput: true,
    featured: true,
  },
  {
    id: 'wan/2-5-text-to-video',
    name: 'Wan 2.5',
    provider: 'Wan',
    category: 'video',
    badge: '720p HD',
    pricingHint: '~12 cr/s',
    supportsImageInput: true,
    featured: true,
  },
  {
    id: 'kling/v2-5-turbo-text-to-video-pro',
    name: 'Kling 2.5 Turbo Pro',
    provider: 'Kling',
    category: 'video',
    badge: 'Pro Motion',
    pricingHint: '~63 cr',
    supportsImageInput: true,
    featured: true,
  },
];

export interface TexaloMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  createdAt: number;
  mode: TexaloAiMode;
  modelLabel?: string;
  attachedImageUri?: string | null;
  attachedVideoUri?: string | null;
  generatedImageUrl?: string | null;
  generatedVideoUrl?: string | null;
  svgMarkup?: string | null;
  note?: string | null;
}

export interface TexaloAiModeOption {
  key: TexaloAiMode;
  label: string;
  subtitle: string;
  starters: string[];
}

export const TEXALO_AI_MODES: TexaloAiModeOption[] = [
  {
    key: 'talk',
    label: 'Talk',
    subtitle: 'Chat, reasoning & advice',
    starters: [
      'Help me plan a productive weekend step by step',
      'Explain why the sky turns orange at sunset',
      'Give me 5 thoughtful conversation starters',
    ],
  },
  {
    key: 'study',
    label: 'Study & Math',
    subtitle: 'Step-by-step math solving & visual diagrams',
    starters: [
      'Solve a right triangle with legs 3 cm and 4 cm and draw a diagram',
      'Plot and explain y = x^2 - 4 with a diagram',
      'Draw a diagram of photosynthesis and explain how it works',
    ],
  },
  {
    key: 'image_gen',
    label: 'Generate Image',
    subtitle: 'Create visuals, art & diagrams',
    starters: [
      'Draw a futuristic neon city skyline over calm water',
      'Create a minimalist geometric mountain badge',
      'Draw a labeled diagram of the water cycle',
    ],
  },
  {
    key: 'video_gen',
    label: 'Generate Video',
    subtitle: 'Create AI video clips from prompts or images',
    starters: [
      'Generate a cinematic sunset flight over calm ocean waves',
      'Create a cozy lantern street with falling glow particles',
      'Animate this photo with smooth cinematic camera motion',
    ],
  },
  {
    key: 'video_edit',
    label: 'Video Edit',
    subtitle: 'Upload a video for edits, pacing & captions',
    starters: [
      'Suggest cinematic edits, music cues, and captions for my video',
      'Break down my video scene-by-scene and suggest cuts',
      'Transform the mood of this clip to warm sunset tones',
    ],
  },
  {
    key: 'write_message',
    label: 'Write Message',
    subtitle: 'Drafts, replies & tone polishing',
    starters: [
      'Write a polite message saying I will be 10 minutes late',
      'Write a warm birthday wish for a close friend',
      'Draft a respectful follow-up message after no reply',
    ],
  },
  {
    key: 'notes',
    label: 'Write & Notes',
    subtitle: 'Essays, emails, summaries & outlines',
    starters: [
      'Write a short professional email requesting feedback',
      'Create a 4-point essay outline on renewable energy',
      'Help me improve grammar in my paragraph',
    ],
  },
];

const HISTORY_STORAGE_PREFIX = '@textlio/texalo_ai_history_';
const MAX_STORED_MESSAGES = 50;

export function createTexaloMessage(params: {
  role: 'user' | 'assistant';
  text: string;
  mode: TexaloAiMode;
  modelLabel?: string;
  attachedImageUri?: string | null;
  attachedVideoUri?: string | null;
  generatedImageUrl?: string | null;
  generatedVideoUrl?: string | null;
  svgMarkup?: string | null;
  note?: string | null;
}): TexaloMessage {
  const now = Date.now();
  return {
    id: `${params.role}-${now}-${Math.random().toString(36).slice(2, 7)}`,
    role: params.role,
    text: params.text,
    createdAt: now,
    mode: params.mode,
    ...(params.modelLabel ? { modelLabel: params.modelLabel } : {}),
    ...(params.attachedImageUri ? { attachedImageUri: params.attachedImageUri } : {}),
    ...(params.attachedVideoUri ? { attachedVideoUri: params.attachedVideoUri } : {}),
    ...(params.generatedImageUrl ? { generatedImageUrl: params.generatedImageUrl } : {}),
    ...(params.generatedVideoUrl ? { generatedVideoUrl: params.generatedVideoUrl } : {}),
    ...(params.svgMarkup ? { svgMarkup: params.svgMarkup } : {}),
    ...(params.note ? { note: params.note } : {}),
  };
}

export async function loadTexaloHistory(
  userId?: string | null
): Promise<TexaloMessage[]> {
  try {
    const key = `${HISTORY_STORAGE_PREFIX}${userId || 'guest'}`;
    const raw = await AsyncStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (m): m is TexaloMessage =>
        Boolean(m) &&
        typeof m === 'object' &&
        typeof (m as TexaloMessage).id === 'string' &&
        ((m as TexaloMessage).role === 'user' ||
          (m as TexaloMessage).role === 'assistant') &&
        typeof (m as TexaloMessage).text === 'string'
    );
  } catch {
    return [];
  }
}

export async function saveTexaloHistory(
  userId: string | null | undefined,
  messages: TexaloMessage[]
): Promise<void> {
  try {
    const key = `${HISTORY_STORAGE_PREFIX}${userId || 'guest'}`;
    await AsyncStorage.setItem(
      key,
      JSON.stringify(messages.slice(-MAX_STORED_MESSAGES))
    );
  } catch {
    // Best-effort local persistence
  }
}

export async function clearTexaloHistory(
  userId?: string | null
): Promise<void> {
  try {
    const key = `${HISTORY_STORAGE_PREFIX}${userId || 'guest'}`;
    await AsyncStorage.removeItem(key);
  } catch {
    // Ignore storage removal issues
  }
}

export interface SendTexaloAiResult {
  reply: string;
  interactionId: string | null;
  engine: string;
  modelLabel: string;
  generatedImageUrl: string | null;
  generatedVideoUrl: string | null;
  svgMarkup: string | null;
  note: string | null;
}

export async function fetchTexaloAiModels(): Promise<TexaloAiModelsCatalog> {
  return fetchAuthenticatedBackend<TexaloAiModelsCatalog>('/ai/models', {
    method: 'GET',
    timeoutMs: 15_000,
    fallbackError: 'Could not load AI models',
  });
}

export async function uploadAiVideoAsset(params: {
  uri: string;
  fileName: string;
  mimeType: string;
}): Promise<string> {
  const uploaded = await uploadBinaryMedia(params);
  return uploaded.url;
}

export async function sendTexaloAiMessage(params: {
  message: string;
  mode: TexaloAiMode;
  selectedModel?: string;
  history?: { role: 'user' | 'assistant'; text: string }[];
  previousInteractionId?: string | null;
  draftText?: string;
  contactName?: string;
  inputImageBase64?: string;
  inputImageMime?: string;
  inputVideoUrl?: string;
  inputVideoMime?: string;
}): Promise<SendTexaloAiResult> {
  const isLongMediaGen =
    params.mode === 'video_gen' || params.mode === 'image_gen' || Boolean(params.selectedModel);
  const data = await fetchAuthenticatedBackend<{
    reply?: string;
    interactionId?: string | null;
    engine?: string;
    modelLabel?: string;
    generatedImageUrl?: string | null;
    generatedVideoUrl?: string | null;
    svgMarkup?: string | null;
    videoEditNote?: string | null;
    imageGenNote?: string | null;
    error?: unknown;
  }>('/ai/chat', {
    method: 'POST',
    timeoutMs: isLongMediaGen ? 220_000 : 90_000,
    body: {
      message: params.message,
      mode: params.mode,
      ...(params.selectedModel ? { selectedModel: params.selectedModel } : {}),
      history: params.history ?? [],
      ...(params.previousInteractionId
        ? { previousInteractionId: params.previousInteractionId }
        : {}),
      ...(params.draftText ? { draftText: params.draftText } : {}),
      ...(params.contactName ? { contactName: params.contactName } : {}),
      ...(params.inputImageBase64
        ? {
            inputImageBase64: params.inputImageBase64,
            inputImageMime: params.inputImageMime || 'image/jpeg',
          }
        : {}),
      ...(params.inputVideoUrl
        ? {
            inputVideoUrl: params.inputVideoUrl,
            inputVideoMime: params.inputVideoMime || 'video/mp4',
          }
        : {}),
    },
    fallbackError: 'Texalo AI could not respond right now',
  });

  const reply =
    typeof data.reply === 'string' && data.reply.trim()
      ? data.reply.trim()
      : 'Here is what I put together for you.';

  return {
    reply,
    interactionId: data.interactionId ?? null,
    engine: data.engine || 'assistant',
    modelLabel: data.modelLabel || 'Texalo AI',
    generatedImageUrl: resolveBackendAssetUrl(data.generatedImageUrl),
    generatedVideoUrl: resolveBackendAssetUrl(data.generatedVideoUrl),
    svgMarkup:
      typeof data.svgMarkup === 'string' && data.svgMarkup.trim()
        ? data.svgMarkup.trim()
        : null,
    note: data.videoEditNote || data.imageGenNote || null,
  };
}
