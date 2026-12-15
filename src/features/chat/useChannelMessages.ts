import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Attachment, Channel, EventType, LocalMessage } from 'stream-chat';

import { refreshBlockingState } from '../../services/blocking';
import {
  connectToChat,
  getChatClient,
  useStreamChatConnectionState,
} from '../../services/stream-chat';
import type { ChatAudioAttachment } from './components/AudioRecording';
import type { ChatImageAttachment } from './components/ImageAttachment';
import type { ChatVideoAttachment } from './components/VideoAttachment';
import type { RecordedVideoNote } from './components/VideoNote/VideoNoteRecorderModal';
import { parseStreamTimestampMs } from './presenceUtils';
import type { ChatReminder } from './remindersService';
import {
  getReadReceiptsEnabled,
  hydrateReadReceiptsPreference,
} from './readReceiptsPreference';

export interface RealChatMessage {
  id: string;
  text: string;
  time: string;
  type: 'incoming' | 'outgoing';
  status: 'Sending…' | 'Failed' | 'Read' | 'Sent';
  senderName?: string;
  attachments: Attachment[];
}

export interface ChannelChatInfo {
  isGroup: boolean;
  groupName: string | null;
  memberCount: number;
  onlineCount: number;
  memberIds: string[];
  typingText: string | null;
}

function formatMessageTime(createdAt: unknown): string {
  const ms = parseStreamTimestampMs(createdAt);
  if (ms === null) return '';
  return new Date(ms).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });
}

function resolveOutgoingStatus(
  msg: LocalMessage,
  channel: Channel,
  currentUserId: string
): RealChatMessage['status'] {
  if (msg.status === 'sending') return 'Sending…';
  if (msg.status === 'failed') return 'Failed';

  const msgCreatedMs = parseStreamTimestampMs(msg.created_at);
  if (msgCreatedMs !== null) {
    const readStates = Object.values(channel.state?.read ?? {});
    const isReadByPeer = readStates.some((entry) => {
      if (!entry?.user?.id || entry.user.id === currentUserId) {
        return false;
      }
      const lastReadMs = parseStreamTimestampMs(entry.last_read);
      return lastReadMs !== null && lastReadMs >= msgCreatedMs;
    });

    if (isReadByPeer) {
      return 'Read';
    }
  }

  return 'Sent';
}

function mapChannelMessages(
  channel: Channel,
  currentUserId: string
): RealChatMessage[] {
  const rawItems = channel.messagePaginator.items ?? [];

  const visible = rawItems.filter((m) => !m.deleted_at);
  const sorted = [...visible].sort((a, b) => {
    const aMs = parseStreamTimestampMs(a.created_at) ?? 0;
    const bMs = parseStreamTimestampMs(b.created_at) ?? 0;
    return aMs - bMs;
  });

  return sorted.map((msg) => {
    const isOutgoing = msg.user?.id === currentUserId;
    return {
      id: msg.id,
      text: typeof msg.text === 'string' ? msg.text : '',
      time: formatMessageTime(msg.created_at),
      type: isOutgoing ? 'outgoing' : 'incoming',
      status: isOutgoing
        ? resolveOutgoingStatus(msg, channel, currentUserId)
        : 'Sent',
      senderName:
        typeof msg.user?.name === 'string' && msg.user.name.trim()
          ? msg.user.name.trim()
          : undefined,
      attachments: Array.isArray(msg.attachments) ? msg.attachments : [],
    };
  });
}

export function useChannelMessages({
  channelId,
  peerId,
}: {
  channelId?: string;
  peerId?: string;
}) {
  const connectionState = useStreamChatConnectionState();

  const [messages, setMessages] = useState<RealChatMessage[]>([]);
  const [optimisticMessages, setOptimisticMessages] = useState<RealChatMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [isPeerTyping, setIsPeerTyping] = useState(false);
  const [channelInfo, setChannelInfo] = useState<ChannelChatInfo>({
    isGroup: false,
    groupName: null,
    memberCount: 0,
    onlineCount: 0,
    memberIds: [],
    typingText: null,
  });
  const [error, setError] = useState<string | null>(null);

  const channelRef = useRef<Channel | null>(null);
  const generationRef = useRef(0);

  const syncFromChannel = useCallback((channel: Channel, currentUserId: string) => {
    setMessages(mapChannelMessages(channel, currentUserId));

    const members = Object.values(channel.state?.members ?? {});
    const otherMembers = members.filter(
      (m) => m.user_id && m.user_id !== currentUserId
    );
    const customData = channel.data?.custom as
      | Record<string, unknown>
      | undefined;
    const isGroupChannel =
      customData?.is_group === true || otherMembers.length > 1;
    const customName =
      typeof customData?.name === 'string' && customData.name.trim()
        ? customData.name.trim()
        : null;
    const onlineCount = otherMembers.filter(
      (m) => m.user?.online === true
    ).length;

    const typingEntries = Object.values(channel.state?.typing ?? {}).filter(
      (evt) => evt?.user?.id && evt.user.id !== currentUserId
    );
    const peerTyping = typingEntries.length > 0;
    const typingNames = typingEntries
      .map((evt) =>
        typeof evt.user?.name === 'string' && evt.user.name.trim()
          ? evt.user.name.trim()
          : 'Someone'
      );

    setIsPeerTyping(peerTyping);
    setChannelInfo({
      isGroup: isGroupChannel,
      groupName: customName,
      memberCount: members.length,
      onlineCount,
      memberIds: members
        .map((m) => m.user_id)
        .filter((uid): uid is string => typeof uid === 'string' && uid.length > 0),
      typingText: peerTyping
        ? isGroupChannel
          ? `${typingNames[0]} is typing…`
          : 'typing…'
        : null,
    });
  }, []);

  const ensureWatchedChannel = useCallback(async () => {
    const generation = ++generationRef.current;

    let client = getChatClient();
    if (!client?.userID) {
      client = await connectToChat();
    }

    const currentUserId = client?.userID;
    if (!client || !currentUserId) {
      throw new Error('Chat is not connected yet');
    }

    const normalizedChannelId =
      typeof channelId === 'string' ? channelId.trim() : '';
    const normalizedPeerId = typeof peerId === 'string' ? peerId.trim() : '';

    let channel: Channel;
    if (
      normalizedChannelId &&
      normalizedChannelId !== 'sample-user' &&
      !normalizedChannelId.startsWith('!')
    ) {
      channel = client.channel('messaging', normalizedChannelId);
    } else if (normalizedChannelId && normalizedChannelId !== 'sample-user') {
      channel = client.channel('messaging', normalizedChannelId);
    } else if (normalizedPeerId && normalizedPeerId !== currentUserId) {
      channel = client.channel('messaging', {
        members: [{ user_id: currentUserId }, { user_id: normalizedPeerId }],
      });
    } else {
      throw new Error('Missing valid conversation target');
    }

    await channel.watch({ state: true, presence: true });
    if (generation !== generationRef.current) {
      return null;
    }

    channelRef.current = channel;
    syncFromChannel(channel, currentUserId);
    const receiptsEnabled = await hydrateReadReceiptsPreference();
    if (receiptsEnabled) {
      void channel.markRead().catch(() => {});
    }

    return { client, channel, currentUserId };
  }, [channelId, peerId, syncFromChannel]);

  useEffect(() => {
    let active = true;
    const unsubs: { unsubscribe: () => void }[] = [];
    const generationCounter = generationRef;

    const setup = async () => {
      setLoading(true);
      setError(null);

      try {
        const result = await ensureWatchedChannel();
        if (!active || !result) return;

        const { client, channel, currentUserId } = result;

        const refreshMessages = () => {
          if (!active) return;
          syncFromChannel(channel, currentUserId);
        };

        unsubs.push(
          channel.on('message.new', (event) => {
            refreshMessages();
            if (
              event.user?.id &&
              event.user.id !== currentUserId &&
              getReadReceiptsEnabled()
            ) {
              void channel.markRead().catch(() => {});
            }
          }),
          channel.on('message.updated', refreshMessages),
          channel.on('message.deleted', refreshMessages),
          channel.on('message.read', refreshMessages),
          client.on('notification.mark_read', (event) => {
            if (event.cid === channel.cid) {
              refreshMessages();
            }
          }),
          channel.on('typing.start', refreshMessages),
          channel.on('typing.stop', refreshMessages),
          channel.on('channel.updated', refreshMessages),
          channel.on('member.added', refreshMessages),
          channel.on('member.removed', refreshMessages),
          channel.on(
            'user_block_updated' as unknown as EventType,
            () => {
              void refreshBlockingState();
            }
          ),
          client.on('connection.recovered', () => {
            void channel
              .watch({ state: true, presence: true })
              .then(() => {
                if (active) {
                  syncFromChannel(channel, currentUserId);
                }
              })
              .catch(() => {});
          })
        );
      } catch (err) {
        if (!active) return;
        setError(
          err instanceof Error && err.message
            ? err.message
            : 'Unable to load conversation'
        );
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    void setup();

    return () => {
      active = false;
      generationCounter.current++;
      unsubs.forEach((sub) => sub.unsubscribe());
      const activeChannel = channelRef.current;
      if (activeChannel) {
        void activeChannel.stopTyping().catch(() => {});
      }
      channelRef.current = null;
    };
  }, [connectionState.status, ensureWatchedChannel, syncFromChannel]);

  const getActiveChannelOrConnect = useCallback(async () => {
    const client = getChatClient();
    const currentUserId = client?.userID;
    if (channelRef.current && currentUserId) {
      return { channel: channelRef.current, currentUserId };
    }

    const result = await ensureWatchedChannel();
    if (!result) {
      throw new Error('Conversation is unavailable right now');
    }
    return { channel: result.channel, currentUserId: result.currentUserId };
  }, [ensureWatchedChannel]);

  const sendTextMessage = useCallback(
    async (rawText: string): Promise<boolean> => {
      const text = rawText.trim();
      if (!text || sending) return false;

      setSending(true);
      setError(null);

      try {
        const { channel, currentUserId } = await getActiveChannelOrConnect();
        await channel.sendMessage({
          message: { text },
        });
        void channel.stopTyping().catch(() => {});
        syncFromChannel(channel, currentUserId);
        return true;
      } catch (err) {
        setError(
          err instanceof Error && err.message
            ? err.message
            : 'Failed to send message. Please try again.'
        );
        return false;
      } finally {
        setSending(false);
      }
    },
    [getActiveChannelOrConnect, sending, syncFromChannel]
  );

  const sendImageAttachments = useCallback(
    async (
      images: ChatImageAttachment[],
      caption: string
    ): Promise<boolean> => {
      if (images.length === 0 || sending) return false;

      const trimmedCaption = caption.trim();
      const tempId = `optimistic-img-${Date.now()}`;
      const nowTime = new Date().toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      });

      // Render local compressed image(s) immediately so sending feels instantaneous
      setOptimisticMessages((prev) => [
        ...prev,
        {
          id: tempId,
          text: trimmedCaption,
          time: nowTime,
          type: 'outgoing',
          status: 'Sending…',
          attachments: images.map((img) => ({
            type: 'image',
            image_url: img.uri,
            asset_url: img.uri,
            fallback: img.fileName,
            original_width: img.width,
            original_height: img.height,
            custom: {},
          })),
        },
      ]);

      setSending(true);
      setError(null);

      try {
        const { channel, currentUserId } = await getActiveChannelOrConnect();

        // Upload all images concurrently instead of one-by-one
        const uploadedAttachments: Attachment[] = await Promise.all(
          images.map(async (img) => {
            const uploaded = await channel.uploadImage({
              file: {
                uri: img.uri,
                name: img.fileName,
                type: img.mimeType,
              },
            });

            return {
              type: 'image',
              image_url: uploaded.file,
              asset_url: uploaded.file,
              fallback: img.fileName,
              original_width: img.width,
              original_height: img.height,
              custom: {},
            } satisfies Attachment;
          })
        );

        await channel.sendMessage({
          message: {
            text: trimmedCaption,
            attachments: uploadedAttachments,
          },
        });
        syncFromChannel(channel, currentUserId);
        return true;
      } catch (err) {
        setError(
          err instanceof Error && err.message
            ? err.message
            : 'Failed to send image attachment'
        );
        return false;
      } finally {
        setOptimisticMessages((prev) => prev.filter((m) => m.id !== tempId));
        setSending(false);
      }
    },
    [getActiveChannelOrConnect, sending, syncFromChannel]
  );

  const sendVideoAttachment = useCallback(
    async (video: ChatVideoAttachment, caption: string): Promise<boolean> => {
      if (sending) return false;

      setSending(true);
      setError(null);

      try {
        const { channel, currentUserId } = await getActiveChannelOrConnect();
        const uploaded = await channel.uploadFile({
          file: {
            uri: video.uri,
            name: video.fileName,
            type: video.mimeType,
          },
        });

        await channel.sendMessage({
          message: {
            text: caption.trim(),
            attachments: [
              {
                type: 'video',
                asset_url: uploaded.file,
                title: video.fileName,
                original_width: video.width,
                original_height: video.height,
                custom: { mime_type: video.mimeType },
              },
            ],
          },
        });
        syncFromChannel(channel, currentUserId);
        return true;
      } catch (err) {
        setError(
          err instanceof Error && err.message
            ? err.message
            : 'Failed to send video attachment'
        );
        return false;
      } finally {
        setSending(false);
      }
    },
    [getActiveChannelOrConnect, sending, syncFromChannel]
  );

  const sendAudioMessage = useCallback(
    async (audio: ChatAudioAttachment): Promise<boolean> => {
      if (sending) return false;

      setSending(true);
      setError(null);

      try {
        const { channel, currentUserId } = await getActiveChannelOrConnect();
        const uploaded = await channel.uploadFile({
          file: {
            uri: audio.uri,
            name: audio.fileName,
            type: audio.mimeType,
          },
        });

        await channel.sendMessage({
          message: {
            text: '',
            attachments: [
              {
                type: 'audio',
                asset_url: uploaded.file,
                title: audio.fileName,
                custom: {
                  mime_type: audio.mimeType,
                  duration_ms: audio.durationMs,
                } as Attachment['custom'],
              },
            ],
          },
        });
        syncFromChannel(channel, currentUserId);
        return true;
      } catch (err) {
        setError(
          err instanceof Error && err.message
            ? err.message
            : 'Failed to send voice message'
        );
        return false;
      } finally {
        setSending(false);
      }
    },
    [getActiveChannelOrConnect, sending, syncFromChannel]
  );

  const sendVideoNote = useCallback(
    async (note: RecordedVideoNote): Promise<boolean> => {
      if (sending) return false;

      setSending(true);
      setError(null);

      try {
        const { channel, currentUserId } = await getActiveChannelOrConnect();
        const uploaded = await channel.uploadFile({
          file: {
            uri: note.uri,
            name: note.fileName,
            type: note.mimeType,
          },
        });

        await channel.sendMessage({
          message: {
            text: '',
            attachments: [
              {
                type: 'video',
                asset_url: uploaded.file,
                title: note.fileName,
                custom: {
                  video_note: true,
                  mime_type: note.mimeType,
                  duration_ms: note.durationMs,
                } as Attachment['custom'],
              },
            ],
          },
        });
        syncFromChannel(channel, currentUserId);
        return true;
      } catch (err) {
        setError(
          err instanceof Error && err.message
            ? err.message
            : 'Failed to send circular video note'
        );
        return false;
      } finally {
        setSending(false);
      }
    },
    [getActiveChannelOrConnect, sending, syncFromChannel]
  );

  const sendReminderMessage = useCallback(
    async (reminder: ChatReminder): Promise<boolean> => {
      try {
        const { channel, currentUserId } = await getActiveChannelOrConnect();
        const kindLabel =
          reminder.reminderType === 'book' ? 'Book reminder' : 'Event reminder';
        await channel.sendMessage({
          message: {
            text: `${kindLabel}: ${reminder.title}`,
            attachments: [
              {
                type: 'reminder',
                title: reminder.title,
                custom: {
                  reminder: {
                    id: reminder.id,
                    reminderType: reminder.reminderType,
                    title: reminder.title,
                    notes: reminder.notes,
                    remindAt: reminder.remindAt,
                  },
                } as Attachment['custom'],
              },
            ],
          },
        });
        syncFromChannel(channel, currentUserId);
        return true;
      } catch (err) {
        setError(
          err instanceof Error && err.message
            ? err.message
            : 'Failed to share reminder in chat'
        );
        return false;
      }
    },
    [getActiveChannelOrConnect, syncFromChannel]
  );

  const notifyTyping = useCallback((text: string) => {
    const channel = channelRef.current;
    if (!channel) return;
    if (text.trim().length > 0) {
      void channel.keystroke().catch(() => {});
    } else {
      void channel.stopTyping().catch(() => {});
    }
  }, []);

  const clearError = useCallback(() => {
    setError(null);
  }, []);

  const combinedMessages = useMemo(
    () =>
      optimisticMessages.length > 0
        ? [...messages, ...optimisticMessages]
        : messages,
    [messages, optimisticMessages]
  );

  return {
    messages: combinedMessages,
    loading,
    sending,
    isPeerTyping,
    channelInfo,
    error,
    sendTextMessage,
    sendImageAttachments,
    sendVideoAttachment,
    sendAudioMessage,
    sendVideoNote,
    sendReminderMessage,
    notifyTyping,
    clearError,
    reload: ensureWatchedChannel,
  };
}
