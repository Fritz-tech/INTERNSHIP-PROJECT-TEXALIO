import type { Call } from '@stream-io/video-react-native-sdk';
import { useRouter } from 'expo-router';
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
} from 'react';
import { Alert } from 'react-native';

import { beginCallAudio } from './callAudio';
import { isPairBlocked } from '../../services/blocking';
import { requestCallPermissions } from '../../services/callPermissions';
import {
  connectToVideo,
  generateGroupCallId,
  generateOneToOneCallId,
  getVideoClient,
  useStreamVideoConnectionState,
} from '../../services/stream-video';
import {
  isWebRTCNativeModuleAvailable,
  loadStreamVideoSDK,
  type StreamVideoSDKModule,
} from '../../services/stream-video-sdk';

export interface StartOneToOneCallInput {
  peerId?: string | null;
  peerName: string;
  peerImage?: string | null;
  video: boolean;
}

export interface StartGroupCallInput {
  groupName: string;
  channelId?: string | null;
  memberIds: string[];
  video: boolean;
}

export interface OutgoingCallLaunchConfig {
  isGroup: boolean;
  peerId?: string;
  peerName: string;
  peerImage?: string | null;
  channelId?: string | null;
  memberIds?: string[];
  video: boolean;
}

interface CallCoordinatorContextValue {
  startOneToOneCall: (input: StartOneToOneCallInput) => Promise<void>;
  startGroupCall: (input: StartGroupCallInput) => Promise<void>;
  getCallById: (id: string) => Call | undefined;
  consumeOutgoingConfig: (id: string) => OutgoingCallLaunchConfig | undefined;
  markCallScreenClosed: (id: string) => void;
  dismissIncomingCall: (cid: string) => void;
}

const CallCoordinatorContext =
  createContext<CallCoordinatorContextValue | null>(null);

function IncomingCallObserver({
  sdk,
  activeCallIdRef,
  activeCallMapRef,
  dismissedIncomingCidsRef,
  navigatedIncomingCidsRef,
}: {
  sdk: StreamVideoSDKModule;
  activeCallIdRef: React.MutableRefObject<string | null>;
  activeCallMapRef: React.MutableRefObject<Map<string, Call>>;
  dismissedIncomingCidsRef: React.MutableRefObject<Set<string>>;
  navigatedIncomingCidsRef: React.MutableRefObject<Set<string>>;
}) {
  const router = useRouter();
  const client = sdk.useStreamVideoClient();
  const calls = sdk.useCalls();

  const presentIncomingCall = useCallback(
    (incomingCall: Call) => {
      const currentUserId = client?.state.connectedUser?.id;
      const callerId =
        incomingCall.state.createdBy?.id ??
        (incomingCall.state.custom?.createdById as string | undefined) ??
        null;

      if (callerId && currentUserId && callerId === currentUserId) {
        return;
      }

      if (callerId && isPairBlocked(callerId)) {
        dismissedIncomingCidsRef.current.add(incomingCall.cid);
        void incomingCall.leave({ reject: true }).catch(() => {});
        return;
      }

      if (dismissedIncomingCidsRef.current.has(incomingCall.cid)) {
        return;
      }

      // Recover automatically if a prior tracked call is already terminated.
      if (activeCallIdRef.current !== null) {
        const tracked = activeCallMapRef.current.get(activeCallIdRef.current);
        const trackedState = tracked?.state.callingState;
        const isTrackedDead =
          !tracked ||
          trackedState === sdk.CallingState.LEFT ||
          trackedState === sdk.CallingState.IDLE;
        if (isTrackedDead) {
          activeCallIdRef.current = null;
        }
      }

      if (
        activeCallIdRef.current !== null ||
        navigatedIncomingCidsRef.current.has(incomingCall.cid)
      ) {
        return;
      }

      navigatedIncomingCidsRef.current.add(incomingCall.cid);
      activeCallMapRef.current.set(incomingCall.id, incomingCall);
      activeCallIdRef.current = incomingCall.id;

      const custom = (incomingCall.state.custom ?? {}) as Record<string, unknown>;
      const isGroup =
        custom.isGroupCall === true ||
        (incomingCall.state.members?.length ?? 0) > 2;

      router.push({
        pathname: '/calls/[id]',
        params: {
          id: incomingCall.id,
          mode: 'incoming',
          ...(isGroup ? { isGroup: '1' } : {}),
        },
      });
    },
    [
      activeCallIdRef,
      activeCallMapRef,
      client?.state.connectedUser?.id,
      dismissedIncomingCidsRef,
      navigatedIncomingCidsRef,
      router,
      sdk.CallingState.IDLE,
      sdk.CallingState.LEFT,
    ]
  );

  // Observe Stream Video's reactive `calls` list
  useEffect(() => {
    const ringingIncoming = calls.find(
      (call) =>
        call.state.callingState === sdk.CallingState.RINGING &&
        !call.isCreatedByMe &&
        !dismissedIncomingCidsRef.current.has(call.cid)
    );

    if (ringingIncoming) {
      presentIncomingCall(ringingIncoming);
    }
  }, [calls, dismissedIncomingCidsRef, presentIncomingCall, sdk.CallingState.RINGING]);

  // Also listen directly to WebSocket `call.ring` events so incoming calls appear instantaneously
  useEffect(() => {
    if (!client) return undefined;

    const unsubRing = client.on('call.ring', (event) => {
      const cid = event.call_cid;
      if (!cid) return;
      const [callType, callId] = cid.split(':');
      if (!callType || !callId) return;

      const existing =
        client.state.calls.find((c) => c.cid === cid) ??
        client.call(callType, callId);

      presentIncomingCall(existing);
    });

    return () => {
      unsubRing();
    };
  }, [client, presentIncomingCall]);

  return null;
}

export function CallCoordinatorProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const videoState = useStreamVideoConnectionState();

  const activeCallIdRef = useRef<string | null>(null);
  const activeCallMapRef = useRef<Map<string, Call>>(new Map());
  const outgoingConfigMapRef = useRef<Map<string, OutgoingCallLaunchConfig>>(
    new Map()
  );
  const dismissedIncomingCidsRef = useRef<Set<string>>(new Set());
  const navigatedIncomingCidsRef = useRef<Set<string>>(new Set());

  const getCallById = useCallback(
    (id: string): Call | undefined => {
      const fromMap = activeCallMapRef.current.get(id);
      if (fromMap) return fromMap;
      const clientCalls = videoState.client?.state.calls ?? [];
      return clientCalls.find((c) => c.id === id);
    },
    [videoState.client]
  );

  const consumeOutgoingConfig = useCallback(
    (id: string): OutgoingCallLaunchConfig | undefined => {
      const cfg = outgoingConfigMapRef.current.get(id);
      if (cfg) {
        outgoingConfigMapRef.current.delete(id);
      }
      return cfg;
    },
    []
  );

  const dismissIncomingCall = useCallback((cid: string) => {
    dismissedIncomingCidsRef.current.add(cid);
  }, []);

  const markCallScreenClosed = useCallback((id: string) => {
    const call = activeCallMapRef.current.get(id);
    if (call) {
      dismissedIncomingCidsRef.current.add(call.cid);
      activeCallMapRef.current.delete(id);
    }
    outgoingConfigMapRef.current.delete(id);
    if (activeCallIdRef.current === id) {
      activeCallIdRef.current = null;
    }
  }, []);

  const ensureReadyClient = useCallback(async () => {
    if (!isWebRTCNativeModuleAvailable() || !loadStreamVideoSDK()) {
      Alert.alert(
        'Development build required',
        'Real-time WebRTC audio and video calling requires a compiled Android/iOS development build (`npx expo run:android` or EAS development build).'
      );
      return null;
    }

    let client = getVideoClient();
    if (!client || !client.state.connectedUser?.id) {
      try {
        client = await connectToVideo();
      } catch (err) {
        const message =
          err instanceof Error && err.message
            ? err.message
            : 'Could not connect to calling service';
        Alert.alert('Call unavailable', message);
        return null;
      }
    }

    if (!client || !client.state.connectedUser?.id) {
      Alert.alert('Call unavailable', 'Sign in to place audio or video calls.');
      return null;
    }

    return client;
  }, []);

  const startOneToOneCall = useCallback(
    async ({
      peerId,
      peerName,
      peerImage,
      video,
    }: StartOneToOneCallInput) => {
      if (activeCallIdRef.current !== null) {
        return;
      }

      const targetId = typeof peerId === 'string' ? peerId.trim() : '';
      if (!targetId) {
        Alert.alert(
          'Cannot place call',
          'Open this conversation from Chats to call a registered Textlio user.'
        );
        return;
      }

      const client = await ensureReadyClient();
      if (!client) return;
      const currentUserId = client.state.connectedUser!.id;

      if (targetId === currentUserId) {
        Alert.alert('Invalid recipient', 'You cannot call your own account.');
        return;
      }

      const permCheck = await requestCallPermissions(video);
      if (!permCheck.granted && permCheck.missing) {
        activeCallIdRef.current = 'permission';
        router.push({
          pathname: '/calls/[id]',
          params: {
            id: 'permission',
            mode: 'permission',
            missing: permCheck.missing,
            peerId: targetId,
            name: peerName,
            ...(peerImage ? { image: peerImage } : {}),
            videoRequested: video ? '1' : '0',
          },
        });
        return;
      }

      const callId = generateOneToOneCallId();
      const call = client.call('default', callId);

      activeCallMapRef.current.set(callId, call);
      activeCallIdRef.current = callId;
      outgoingConfigMapRef.current.set(callId, {
        isGroup: false,
        peerId: targetId,
        peerName,
        peerImage,
        video,
      });

      await beginCallAudio(video);

      router.push({
        pathname: '/calls/[id]',
        params: {
          id: callId,
          mode: video ? 'video' : 'audio',
          peerId: targetId,
          name: peerName,
          ...(peerImage ? { image: peerImage } : {}),
        },
      });
    },
    [ensureReadyClient, router]
  );

  const startGroupCall = useCallback(
    async ({
      groupName,
      channelId,
      memberIds,
      video,
    }: StartGroupCallInput) => {
      if (activeCallIdRef.current !== null) {
        return;
      }

      const client = await ensureReadyClient();
      if (!client) return;
      const currentUserId = client.state.connectedUser!.id;

      const callableMembers = Array.from(
        new Set(memberIds.map((id) => id.trim()).filter(Boolean))
      );

      if (!callableMembers.includes(currentUserId)) {
        callableMembers.unshift(currentUserId);
      }

      if (callableMembers.length < 2) {
        Alert.alert(
          'Cannot start group call',
          'Add at least one member to start a group call.'
        );
        return;
      }

      const permCheck = await requestCallPermissions(video);
      if (!permCheck.granted && permCheck.missing) {
        Alert.alert(
          'Permissions required',
          'Allow microphone and camera access in Android Settings to start a group call.'
        );
        return;
      }

      const callId = generateGroupCallId();
      const call = client.call('default', callId);
      const cleanName = groupName.trim() || 'Group Call';

      activeCallMapRef.current.set(callId, call);
      activeCallIdRef.current = callId;
      outgoingConfigMapRef.current.set(callId, {
        isGroup: true,
        peerName: cleanName,
        channelId: channelId ?? null,
        memberIds: callableMembers,
        video,
      });

      await beginCallAudio(true);

      router.push({
        pathname: '/calls/[id]',
        params: {
          id: callId,
          mode: video ? 'video' : 'audio',
          isGroup: '1',
          name: cleanName,
        },
      });
    },
    [ensureReadyClient, router]
  );

  // Clear tracked call refs when user logs out cleanly.
  useEffect(() => {
    if (videoState.status === 'disconnected') {
      activeCallIdRef.current = null;
      activeCallMapRef.current.clear();
      outgoingConfigMapRef.current.clear();
      dismissedIncomingCidsRef.current.clear();
      navigatedIncomingCidsRef.current.clear();
    }
  }, [videoState.status]);

  const value = useMemo<CallCoordinatorContextValue>(
    () => ({
      startOneToOneCall,
      startGroupCall,
      getCallById,
      consumeOutgoingConfig,
      markCallScreenClosed,
      dismissIncomingCall,
    }),
    [
      consumeOutgoingConfig,
      dismissIncomingCall,
      getCallById,
      markCallScreenClosed,
      startGroupCall,
      startOneToOneCall,
    ]
  );

  const activeClient = videoState.client;
  const sdk = activeClient ? loadStreamVideoSDK() : null;

  return (
    <CallCoordinatorContext.Provider value={value}>
      {activeClient && sdk ? (
        <sdk.StreamVideo client={activeClient}>
          <IncomingCallObserver
            sdk={sdk}
            activeCallIdRef={activeCallIdRef}
            activeCallMapRef={activeCallMapRef}
            dismissedIncomingCidsRef={dismissedIncomingCidsRef}
            navigatedIncomingCidsRef={navigatedIncomingCidsRef}
          />
          {children}
        </sdk.StreamVideo>
      ) : (
        children
      )}
    </CallCoordinatorContext.Provider>
  );
}

export function useCallCoordinator(): CallCoordinatorContextValue {
  const ctx = useContext(CallCoordinatorContext);
  if (!ctx) {
    throw new Error(
      'useCallCoordinator must be used inside CallCoordinatorProvider'
    );
  }
  return ctx;
}
