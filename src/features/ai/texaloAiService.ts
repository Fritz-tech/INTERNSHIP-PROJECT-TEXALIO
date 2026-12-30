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

/** Where app versions before saved chats kept their single conversation. */
const LEGACY_HISTORY_PREFIX = '@textlio/texalo_ai_history_';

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

export interface AiConversation {
  id: string;
  title: string;
  updatedAt: string;
}

/** Lists saved chats, newest first. With a query, matches words and meaning. */
export async function fetchAiConversations(query = ''): Promise<AiConversation[]> {
  const q = query.trim();
  const data = await fetchAuthenticatedBackend<{
    conversations?: AiConversation[];
    error?: unknown;
  }>(`/ai/conversations${q ? `?q=${encodeURIComponent(q)}` : ''}`, {
    fallbackError: 'Could not load your chats',
  });
  return data.conversations ?? [];
}

export async function fetchAiConversation(id: string): Promise<TexaloMessage[]> {
  const data = await fetchAuthenticatedBackend<{
    messages?: TexaloMessage[];
    error?: unknown;
  }>(`/ai/conversations/${encodeURIComponent(id)}`, {
    fallbackError: 'Could not open this chat',
  });
  return (data.messages ?? []).map((message) => ({
    ...message,
    generatedImageUrl: resolveBackendAssetUrl(message.generatedImageUrl),
    generatedVideoUrl: resolveBackendAssetUrl(message.generatedVideoUrl),
  }));
}

export async function renameAiConversation(id: string, title: string): Promise<AiConversation> {
  const data = await fetchAuthenticatedBackend<{
    conversation: AiConversation;
    error?: unknown;
  }>(`/ai/conversations/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: { title },
    fallbackError: 'Could not rename this chat',
  });
  return data.conversation;
}

export async function deleteAiConversation(id: string): Promise<void> {
  await fetchAuthenticatedBackend<{ error?: unknown }>(
    `/ai/conversations/${encodeURIComponent(id)}`,
    { method: 'DELETE', fallbackError: 'Could not delete this chat' }
  );
}

/**
 * Moves the one chat older versions kept on this phone into the account, then
 * removes the local copy. The copy stays if the upload fails, for a later try.
 */
export async function importLegacyHistory(userId: string): Promise<void> {
  try {
    const key = `${LEGACY_HISTORY_PREFIX}${userId}`;
    const raw = await AsyncStorage.getItem(key);
    if (!raw) return;
    const messages = JSON.parse(raw) as unknown;
    if (Array.isArray(messages) && messages.length > 0) {
      await fetchAuthenticatedBackend<{ error?: unknown }>('/ai/conversations/import', {
        method: 'POST',
        body: { messages },
        fallbackError: 'Could not import your chat',
      });
    }
    await AsyncStorage.removeItem(key);
  } catch {
    // Tried again the next time Texalo opens.
  }
}

export interface SendTexaloAiResult {
  reply: string;
  conversationId: string | null;
  saveFailed: boolean;
  modelLabel: string;
  generatedImageUrl: string | null;
  generatedVideoUrl: string | null;
  svgMarkup: string | null;
  note: string | null;
}

export async function uploadAiVideoAsset(params: {
  uri: string;
  fileName: string;
  mimeType: string;
}): Promise<string> {
  const uploaded = await uploadBinaryMedia(params);
  return uploaded.url;
}

export interface TexaloAiModel {
  id: string;
  name: string;
  provider: string;
}

/** The image and video models the server currently allows. */
export async function fetchTexaloAiModels(): Promise<{
  image: TexaloAiModel[];
  video: TexaloAiModel[];
}> {
  const data = await fetchAuthenticatedBackend<{
    featuredImageModels?: TexaloAiModel[];
    featuredVideoModels?: TexaloAiModel[];
    error?: unknown;
  }>('/ai/models', {
    method: 'GET',
    timeoutMs: 15_000,
    fallbackError: 'Could not load AI models',
  });
  return {
    image: data.featuredImageModels ?? [],
    video: data.featuredVideoModels ?? [],
  };
}

export async function sendTexaloAiMessage(params: {
  message: string;
  mode: TexaloAiMode;
  /** Model id from fetchTexaloAiModels, for images and videos. */
  selectedModel?: string;
  /** Saves the exchange to the account. Leave off for one-off helpers. */
  saveChat?: boolean;
  /** Continues this saved chat; a new one is created when empty. */
  conversationId?: string | null;
  draftText?: string;
  contactName?: string;
  inputImageBase64?: string;
  inputImageMime?: string;
  inputVideoUrl?: string;
  inputVideoMime?: string;
}): Promise<SendTexaloAiResult> {
  const isLongMediaGen =
    params.mode === 'video_gen' || params.mode === 'image_gen';
  const data = await fetchAuthenticatedBackend<{
    reply?: string;
    conversationId?: string | null;
    saveFailed?: boolean;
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
      ...(params.saveChat
        ? { saveChat: true, conversationId: params.conversationId ?? undefined }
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
  // Slow answers start before their result is known, so an error can arrive here.
  if (typeof data.error === 'string' && data.error) throw new Error(data.error);

  const reply =
    typeof data.reply === 'string' && data.reply.trim()
      ? data.reply.trim()
      : 'Here is what I put together for you.';

  return {
    reply,
    conversationId: data.conversationId ?? null,
    saveFailed: data.saveFailed === true,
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
