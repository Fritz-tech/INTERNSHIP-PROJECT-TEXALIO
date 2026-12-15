import type {
  Call,
  StreamVideoClient,
} from '@stream-io/video-react-native-sdk';
import { useSyncExternalStore } from 'react';

import { authClient } from './auth-client';
import {
  fetchAuthenticatedStreamToken,
  resolveBackendAssetUrl,
} from './backend-api';
import {
  isWebRTCNativeModuleAvailable,
  loadStreamVideoSDK,
} from './stream-video-sdk';

export type StreamVideoConnectionStatus =
  | 'disconnected'
  | 'connecting'
  | 'connected'
  | 'error';

export interface StreamVideoConnectionState {
  status: StreamVideoConnectionStatus;
  userId: string | null;
  client: StreamVideoClient | null;
  error: string | null;
}

let videoClientInstance: StreamVideoClient | null = null;
let inFlightConnect: Promise<StreamVideoClient | null> | null = null;
let inFlightUserId: string | null = null;
let connectionGeneration = 0;

let connectionState: StreamVideoConnectionState = {
  status: 'disconnected',
  userId: null,
  client: null,
  error: null,
};

const stateListeners = new Set<() => void>();

function setConnectionState(next: StreamVideoConnectionState) {
  connectionState = next;
  stateListeners.forEach((listener) => listener());
}

function subscribeConnectionState(listener: () => void) {
  stateListeners.add(listener);
  return () => {
    stateListeners.delete(listener);
  };
}

export function getStreamVideoConnectionState(): StreamVideoConnectionState {
  return connectionState;
}

export function useStreamVideoConnectionState(): StreamVideoConnectionState {
  return useSyncExternalStore(
    subscribeConnectionState,
    getStreamVideoConnectionState,
    getStreamVideoConnectionState
  );
}

export function getVideoClient(): StreamVideoClient | null {
  return videoClientInstance;
}

/**
 * Generates a unique Stream Video call identifier for 1-to-1 calls.
 */
export function generateOneToOneCallId(): string {
  const timestamp = Date.now().toString(36);
  const entropy = Math.random().toString(36).slice(2, 10);
  return `textlio-${timestamp}-${entropy}`;
}

/**
 * Connects Stream Video using the verified Better Auth user identity and
 * server-issued `/token`. Reuses active/in-flight connections for the same user.
 */
export async function connectToVideo(): Promise<StreamVideoClient | null> {
  const sdk = loadStreamVideoSDK();
  if (!sdk || !isWebRTCNativeModuleAvailable()) {
    setConnectionState({
      status: 'disconnected',
      userId: null,
      client: null,
      error: null,
    });
    return null;
  }

  const sessionResult = await authClient.getSession();
  const sessionUserId = sessionResult?.data?.user?.id;

  if (!sessionResult?.data?.session || !sessionUserId) {
    await disconnectFromVideo();
    return null;
  }

  if (
    videoClientInstance &&
    videoClientInstance.state.connectedUser?.id === sessionUserId &&
    connectionState.status === 'connected'
  ) {
    return videoClientInstance;
  }

  if (inFlightConnect && inFlightUserId === sessionUserId) {
    return inFlightConnect;
  }

  const myGeneration = ++connectionGeneration;

  const task = (async (): Promise<StreamVideoClient | null> => {
    setConnectionState({
      status: 'connecting',
      userId: sessionUserId,
      client: videoClientInstance,
      error: null,
    });

    try {
      if (
        videoClientInstance &&
        videoClientInstance.state.connectedUser?.id !== sessionUserId
      ) {
        await videoClientInstance.disconnectUser();
        videoClientInstance = null;
      }

      if (myGeneration !== connectionGeneration) {
        return null;
      }

      const { apiKey, token, user } = await fetchAuthenticatedStreamToken(
        '/token',
        'Video'
      );

      if (user.id !== sessionUserId) {
        throw new Error(
          'Authenticated Better Auth user does not match Stream Video token user'
        );
      }

      if (myGeneration !== connectionGeneration) {
        return null;
      }

      const tokenProvider = async () => {
        const refreshed = await fetchAuthenticatedStreamToken('/token', 'Video');
        if (refreshed.user.id !== sessionUserId) {
          throw new Error('Session changed during Stream Video token refresh');
        }
        return refreshed.token;
      };

      const client = sdk.StreamVideoClient.getOrCreateInstance({
        apiKey,
        user: {
          id: user.id,
          ...(user.name ? { name: user.name } : {}),
          ...(user.image ? { image: user.image } : {}),
        },
        token,
        tokenProvider,
        options: {
          rejectCallWhenBusy: true,
        },
      });

      if (client.state.connectedUser?.id !== user.id) {
        await client.connectUser(
          {
            id: user.id,
            ...(user.name ? { name: user.name } : {}),
            ...(user.image ? { image: user.image } : {}),
          },
          tokenProvider
        );
      }

      if (myGeneration !== connectionGeneration) {
        if (client.state.connectedUser) {
          await client.disconnectUser();
        }
        return null;
      }

      videoClientInstance = client;

      setConnectionState({
        status: 'connected',
        userId: user.id,
        client,
        error: null,
      });

      return client;
    } catch (error) {
      const message =
        error instanceof Error && error.message
          ? error.message
          : 'Stream Video connection failed';

      if (myGeneration === connectionGeneration) {
        setConnectionState({
          status: 'error',
          userId: null,
          client: null,
          error: message,
        });
      }

      throw error;
    } finally {
      if (myGeneration === connectionGeneration) {
        inFlightConnect = null;
        inFlightUserId = null;
      }
    }
  })();

  inFlightConnect = task;
  inFlightUserId = sessionUserId;
  return task;
}

/**
 * Disconnects the Stream Video client, leaves any live calls, and clears state.
 */
export async function disconnectFromVideo(): Promise<void> {
  connectionGeneration++;
  inFlightConnect = null;
  inFlightUserId = null;

  const client = videoClientInstance;
  videoClientInstance = null;

  try {
    if (client) {
      const sdk = loadStreamVideoSDK();
      const activeCalls = client.state.calls ?? [];
      await Promise.all(
        activeCalls.map(async (call) => {
          const cs = call.state.callingState;
          const isStopped = sdk
            ? cs === sdk.CallingState.LEFT || cs === sdk.CallingState.IDLE
            : cs === 'left' || cs === 'idle';
          if (!isStopped) {
            await call.leave().catch(() => {});
          }
        })
      );
      await client.disconnectUser();
    }
  } finally {
    setConnectionState({
      status: 'disconnected',
      userId: null,
      client: null,
      error: null,
    });
  }
}

/**
 * Creates a real 1-to-1 ringing call inviting `recipientId`.
 */
export async function createOutgoingOneToOneCall(params: {
  recipientId: string;
  recipientName: string;
  recipientImage?: string | null;
  video: boolean;
}): Promise<Call> {
  const client = getVideoClient() ?? (await connectToVideo());
  const currentUserId = client?.state.connectedUser?.id;

  if (!client || !currentUserId) {
    throw new Error('Video service is not connected');
  }

  const targetId = params.recipientId.trim();
  if (!targetId || targetId === currentUserId) {
    throw new Error('Invalid call recipient');
  }

  const callId = generateOneToOneCallId();
  const call = client.call('default', callId);

  await call.getOrCreate({
    ring: true,
    video: params.video,
    data: {
      members: [{ user_id: currentUserId }, { user_id: targetId }],
      custom: {
        isOneToOne: true,
        video: params.video,
        recipientId: targetId,
        recipientName: params.recipientName,
        ...(params.recipientImage
          ? { recipientImage: params.recipientImage }
          : {}),
      },
    },
  });

  return call;
}

export function generateGroupCallId(): string {
  const timestamp = Date.now().toString(36);
  const entropy = Math.random().toString(36).slice(2, 10);
  return `textlio-group-${timestamp}-${entropy}`;
}

/**
 * Resolves display metadata for a 1-to-1 or Group Stream Call.
 */
export function resolveCallPeerInfo(
  call: Call,
  currentUserId?: string | null
): {
  peerId: string | null;
  peerName: string;
  peerImage: string | null;
  isVideoCall: boolean;
  isGroupCall: boolean;
} {
  const custom = (call.state.custom ?? {}) as Record<string, unknown>;
  const isVideoCall = custom.video !== false && call.state.settings?.video?.enabled !== false;

  const members = call.state.members ?? [];
  const otherMembers = members.filter(
    (m) => m.user_id && m.user_id !== currentUserId
  );
  const isGroupCall =
    custom.isGroupCall === true || otherMembers.length > 1;
  const groupName =
    typeof custom.groupName === 'string' && custom.groupName.trim()
      ? custom.groupName.trim()
      : null;

  const otherMember = otherMembers[0];

  const createdBy = call.state.createdBy;
  const callerIfIncoming =
    createdBy && createdBy.id && createdBy.id !== currentUserId
      ? createdBy
      : undefined;

  const peerId =
    otherMember?.user_id ??
    callerIfIncoming?.id ??
    (typeof custom.recipientId === 'string' && custom.recipientId !== currentUserId
      ? custom.recipientId
      : null);

  const memberName =
    typeof otherMember?.user?.name === 'string' && otherMember.user.name.trim()
      ? otherMember.user.name.trim()
      : null;
  const creatorName =
    typeof callerIfIncoming?.name === 'string' && callerIfIncoming.name.trim()
      ? callerIfIncoming.name.trim()
      : null;
  const customName =
    typeof custom.recipientName === 'string' &&
    custom.recipientId !== currentUserId &&
    custom.recipientName.trim()
      ? custom.recipientName.trim()
      : null;

  const peerName = isGroupCall
    ? groupName ?? (creatorName ? `${creatorName} · Group` : 'Group Call')
    : memberName ?? creatorName ?? customName ?? 'Textlio User';

  const memberImage = resolveBackendAssetUrl(
    typeof otherMember?.user?.image === 'string' && otherMember.user.image.trim()
      ? otherMember.user.image.trim()
      : null
  );
  const creatorImage = resolveBackendAssetUrl(
    typeof callerIfIncoming?.image === 'string' && callerIfIncoming.image.trim()
      ? callerIfIncoming.image.trim()
      : null
  );
  const customImage = resolveBackendAssetUrl(
    typeof custom.recipientImage === 'string' &&
      custom.recipientId !== currentUserId &&
      custom.recipientImage.trim()
      ? custom.recipientImage.trim()
      : null
  );

  const peerImage = memberImage ?? creatorImage ?? customImage ?? null;

  return {
    peerId,
    peerName,
    peerImage,
    isVideoCall,
    isGroupCall,
  };
}
