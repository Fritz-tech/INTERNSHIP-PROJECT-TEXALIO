import type { Call } from '@stream-io/video-react-native-sdk';
import {
  type AudioSource,
  setAudioModeAsync,
  useAudioPlayer,
  useAudioPlayerStatus,
} from 'expo-audio';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AppState,
  BackHandler,
  StyleSheet,
  Text,
  Vibration,
  View,
} from 'react-native';

import { beginCallAudio, endCallAudio } from '../../features/calls/callAudio';
import { useCallCoordinator } from '../../features/calls/CallContext';
import { callColors } from '../../features/calls/components/CallParts';
import { CallPermissionScreen } from '../../features/calls/components/CallPermissionScreen';
import { GroupCallScreen } from '../../features/calls/components/GroupCallScreen';
import { IncomingCallScreen } from '../../features/calls/components/IncomingCallScreen';
import {
  type CallLifecyclePhase,
  OneToOneCallScreen,
} from '../../features/calls/components/OneToOneCallScreen';
import {
  hydrateSoundPreferences,
  resolveAudioSourceById,
  useSoundPreferences,
} from '../../features/notifications/soundPreferences';
import {
  checkCallPermissions,
  type MissingCallPermission,
  requestCallPermissions,
} from '../../services/callPermissions';
import { openDirectChannel } from '../../services/stream-chat';
import {
  resolveCallPeerInfo,
  useStreamVideoConnectionState,
} from '../../services/stream-video';
import { loadStreamVideoSDK } from '../../services/stream-video-sdk';
import { fonts as tf } from '@/theme/tokens';

type RouteMode = 'incoming' | 'audio' | 'video' | 'active' | 'permission';

function IncomingRingtoneLoop({ source }: { source: AudioSource }) {
  const player = useAudioPlayer(source, { updateInterval: 250 });
  const playback = useAudioPlayerStatus(player);

  useEffect(() => {
    void setAudioModeAsync({
      allowsRecording: false,
      playsInSilentMode: true,
    }).catch(() => {});
    try {
      player.play();
    } catch {
      // plays when loaded
    }
    return () => {
      try {
        player.pause();
      } catch {
        // ignore dispose cleanup
      }
    };
  }, [player]);

  useEffect(() => {
    if (playback.didJustFinish) {
      player
        .seekTo(0)
        .then(() => player.play())
        .catch(() => {});
    }
  }, [playback.didJustFinish, player]);

  return null;
}

function releaseCallMedia(call: Call | undefined) {
  Vibration.cancel();
  endCallAudio();
  if (!call) return;
  void call.screenShare.disable(true).catch(() => {});
  void call.camera.disable().catch(() => {});
  void call.microphone.disable().catch(() => {});
  try {
    const sdk = loadStreamVideoSDK();
    sdk?.callManager.speaker.setForceSpeakerphoneOn(false);
  } catch {
    // Ignore native audio-routing cleanup errors.
  }
}

export default function CallDetailScreen() {
  const params = useLocalSearchParams<{
    id: string;
    mode?: string;
    name?: string;
    image?: string;
    peerId?: string;
    isGroup?: string;
    missing?: string;
    videoRequested?: string;
  }>();

  const router = useRouter();
  const videoState = useStreamVideoConnectionState();
  const {
    getCallById,
    consumeOutgoingConfig,
    markCallScreenClosed,
    dismissIncomingCall,
    startOneToOneCall,
  } = useCallCoordinator();

  const routeCallId = typeof params.id === 'string' ? params.id : '';
  const soundPrefs = useSoundPreferences();

  useEffect(() => {
    void hydrateSoundPreferences();
  }, []);

  const ringtoneSource = resolveAudioSourceById(
    soundPrefs.ringtoneId,
    soundPrefs.customSounds
  );
  const initialMode: RouteMode =
    params.mode === 'incoming' ||
    params.mode === 'audio' ||
    params.mode === 'video' ||
    params.mode === 'permission'
      ? params.mode
      : 'incoming';

  const call = routeCallId ? getCallById(routeCallId) : undefined;
  const currentUserId = videoState.client?.state.connectedUser?.id ?? null;

  const peerMeta = call
    ? resolveCallPeerInfo(call, currentUserId)
    : {
        peerId: typeof params.peerId === 'string' ? params.peerId : null,
        peerName:
          typeof params.name === 'string' && params.name.trim()
            ? params.name.trim()
            : 'Textlio User',
        peerImage:
          typeof params.image === 'string' && params.image.trim()
            ? params.image.trim()
            : null,
        isVideoCall: initialMode === 'video',
        isGroupCall: params.isGroup === '1',
      };

  const [isGroupCall, setIsGroupCall] = useState<boolean>(
    params.isGroup === '1' || peerMeta.isGroupCall
  );
  const [mode, setMode] = useState<RouteMode>(initialMode);
  const [isVideo, setIsVideo] = useState<boolean>(() => {
    if (initialMode === 'video') return true;
    if (initialMode === 'audio') return false;
    if (call) {
      return peerMeta.isVideoCall;
    }
    return params.videoRequested !== '0';
  });
  const [externalPhase, setExternalPhase] = useState<CallLifecyclePhase | null>(
    initialMode === 'audio' || initialMode === 'video' ? 'initiating' : null
  );
  const [errorText, setErrorText] = useState<string | null>(null);
  const [busyIncomingAction, setBusyIncomingAction] = useState(false);
  const [missingPerm, setMissingPerm] = useState<MissingCallPermission>(
    params.missing === 'camera' ||
      params.missing === 'microphone' ||
      params.missing === 'both'
      ? params.missing
      : 'both'
  );
  const [permReturnMode, setPermReturnMode] = useState<
    'exit' | 'active' | 'incoming'
  >(initialMode === 'permission' ? 'exit' : 'incoming');

  const exitTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hasEndedRef = useRef(false);
  const remoteEverJoinedRef = useRef(false);

  const displayPeerName =
    typeof params.name === 'string' && params.name.trim()
      ? params.name.trim()
      : peerMeta.peerName;
  const displayPeerImage =
    typeof params.image === 'string' && params.image.trim()
      ? params.image.trim()
      : peerMeta.peerImage;
  const displayPeerId =
    typeof params.peerId === 'string' && params.peerId.trim()
      ? params.peerId.trim()
      : peerMeta.peerId;

  const safeExit = useCallback(() => {
    Vibration.cancel();
    if (exitTimerRef.current) {
      clearTimeout(exitTimerRef.current);
      exitTimerRef.current = null;
    }
    markCallScreenClosed(routeCallId);
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(tabs)/chats');
    }
  }, [markCallScreenClosed, routeCallId, router]);

  const scheduleExit = useCallback(
    (delayMs: number) => {
      if (exitTimerRef.current) return;
      exitTimerRef.current = setTimeout(() => {
        safeExit();
      }, delayMs);
    },
    [safeExit]
  );

  // Vibrate gently while waiting on incoming call ring
  useEffect(() => {
    if (mode !== 'incoming') {
      Vibration.cancel();
      return undefined;
    }

    Vibration.vibrate([0, 450, 750], true);
    return () => {
      Vibration.cancel();
    };
  }, [mode]);

  // Clean up on screen unmount so call state & timers are never leaked.
  useEffect(() => {
    return () => {
      Vibration.cancel();
      if (exitTimerRef.current) {
        clearTimeout(exitTimerRef.current);
        exitTimerRef.current = null;
      }
      if (call && !hasEndedRef.current) {
        releaseCallMedia(call);
        const cs = call.state.callingState;
        const sdk = loadStreamVideoSDK();
        const isRingingState = sdk ? cs === sdk.CallingState.RINGING : cs === 'ringing';
        const isStopped = sdk
          ? cs === sdk.CallingState.LEFT || cs === sdk.CallingState.IDLE
          : cs === 'left' || cs === 'idle';
        if (isRingingState && !call.isCreatedByMe) {
          void call.leave({ reject: true, reason: 'cancel' }).catch(() => {});
        } else if (!isStopped) {
          void call.leave().catch(() => {});
        }
      }
      markCallScreenClosed(routeCallId);
    };
  }, [call, markCallScreenClosed, routeCallId]);

  // Block Android hardware Back while ringing/active so users don't orphan a live WebRTC call.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (mode === 'permission') {
        safeExit();
        return true;
      }
      if (
        externalPhase === 'declined' ||
        externalPhase === 'ended' ||
        externalPhase === 'failed'
      ) {
        safeExit();
        return true;
      }
      return true;
    });

    return () => {
      sub.remove();
    };
  }, [externalPhase, mode, safeExit]);

  // Start outgoing 1-to-1 or Group call lifecycle once mounted for 'audio' or 'video' routes.
  useEffect(() => {
    if (
      (initialMode !== 'audio' && initialMode !== 'video') ||
      !call ||
      !currentUserId
    ) {
      return;
    }

    const outgoingConfig = consumeOutgoingConfig(routeCallId);
    if (!outgoingConfig) {
      return;
    }

    let cancelled = false;

    const launchOutgoingCall = async () => {
      try {
        setExternalPhase('initiating');
        if (outgoingConfig.isGroup) {
          setIsGroupCall(true);
        }

        const members = outgoingConfig.isGroup
          ? (outgoingConfig.memberIds ?? [currentUserId]).map((user_id) => ({
              user_id,
            }))
          : [
              { user_id: currentUserId },
              ...(outgoingConfig.peerId
                ? [{ user_id: outgoingConfig.peerId }]
                : []),
            ];

        await call.getOrCreate({
          ring: true,
          video: outgoingConfig.video,
          data: {
            members,
            custom: outgoingConfig.isGroup
              ? {
                  isGroupCall: true,
                  groupName: outgoingConfig.peerName,
                  channelId: outgoingConfig.channelId ?? undefined,
                  video: outgoingConfig.video,
                  createdById: currentUserId,
                }
              : {
                  isOneToOne: true,
                  video: outgoingConfig.video,
                  recipientId: outgoingConfig.peerId,
                  recipientName: outgoingConfig.peerName,
                  createdById: currentUserId,
                  ...(outgoingConfig.peerImage
                    ? { recipientImage: outgoingConfig.peerImage }
                    : {}),
                },
          },
        });

        if (cancelled || hasEndedRef.current) return;

        setExternalPhase(null);

        try {
          const sdk = loadStreamVideoSDK();
          sdk?.callManager.start({
            audioRole: 'communicator',
            deviceEndpointType:
              outgoingConfig.video || outgoingConfig.isGroup
                ? 'speaker'
                : 'earpiece',
          });
        } catch {
          // Safe fallback if native callManager is unavailable.
        }

        if (outgoingConfig.video) {
          await call.camera.enable();
        } else {
          await call.camera.disable().catch(() => {});
        }
        await call.microphone.enable();
        await call.join();
      } catch (err) {
        if (cancelled || hasEndedRef.current) return;
        const message =
          err instanceof Error && err.message
            ? err.message
            : 'Unable to connect call';
        setErrorText(message);
        setExternalPhase('failed');
        releaseCallMedia(call);
      }
    };

    void launchOutgoingCall();

    return () => {
      cancelled = true;
    };
  }, [call, consumeOutgoingConfig, currentUserId, initialMode, routeCallId]);

  // Subscribe to real-time call lifecycle events (decline, miss, remote hangup).
  useEffect(() => {
    if (!call) {
      return undefined;
    }

    const handleTerminated = (phase: CallLifecyclePhase, delayMs: number) => {
      if (hasEndedRef.current) return;
      hasEndedRef.current = true;
      releaseCallMedia(call);
      dismissIncomingCall(call.cid);
      setExternalPhase(phase);
      scheduleExit(delayMs);
    };

    const unsubs = [
      call.on('call.rejected', () => {
        if (!isGroupCall) {
          handleTerminated('declined', 900);
        }
      }),
      call.on('call.missed', () => {
        if (!isGroupCall) {
          handleTerminated('declined', 900);
        }
      }),
      call.on('call.ended', () => handleTerminated('ended', 700)),
      call.on('call.session_ended', () => handleTerminated('ended', 700)),
      call.on('call.session_participant_joined', (event) => {
        if (event.participant?.user?.id !== currentUserId) {
          remoteEverJoinedRef.current = true;
        }
      }),
      call.on('call.session_participant_left', (event) => {
        if (
          !isGroupCall &&
          remoteEverJoinedRef.current &&
          event.participant?.user?.id !== currentUserId &&
          !hasEndedRef.current
        ) {
          hasEndedRef.current = true;
          releaseCallMedia(call);
          void call.leave().catch(() => {});
          setExternalPhase('ended');
          scheduleExit(700);
        }
      }),
    ];

    if (videoState.client) {
      unsubs.push(
        videoState.client.on('call.rejected', (event) => {
          if (!isGroupCall && event.call_cid === call.cid) {
            handleTerminated('declined', 900);
          }
        }),
        videoState.client.on('call.missed', (event) => {
          if (!isGroupCall && event.call_cid === call.cid) {
            handleTerminated('declined', 900);
          }
        }),
        videoState.client.on('call.ended', (event) => {
          if (event.call_cid === call.cid) {
            handleTerminated('ended', 700);
          }
        })
      );
    }

    return () => {
      unsubs.forEach((unsub) => unsub());
    };
  }, [
    call,
    currentUserId,
    dismissIncomingCall,
    isGroupCall,
    scheduleExit,
    videoState.client,
  ]);

  // Re-check permissions when returning from Android/iOS system Settings.
  useEffect(() => {
    if (mode !== 'permission') {
      return undefined;
    }

    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState !== 'active') return;
      void (async () => {
        const wantVideo = params.videoRequested !== '0';
        const checked = await checkCallPermissions(wantVideo);
        if (!checked.granted) return;

        if (permReturnMode === 'exit' && displayPeerId) {
          markCallScreenClosed(routeCallId);
          router.replace({
            pathname: '/chat/[id]',
            params: {
              id: displayPeerId,
              name: displayPeerName,
              peerId: displayPeerId,
            },
          });
          void startOneToOneCall({
            peerId: displayPeerId,
            peerName: displayPeerName,
            peerImage: displayPeerImage,
            video: wantVideo,
          });
        } else if (permReturnMode === 'active' || permReturnMode === 'incoming') {
          setMode(permReturnMode);
        }
      })();
    });

    return () => {
      sub.remove();
    };
  }, [
    displayPeerId,
    displayPeerImage,
    displayPeerName,
    markCallScreenClosed,
    mode,
    params.videoRequested,
    permReturnMode,
    routeCallId,
    router,
    startOneToOneCall,
  ]);

  const handleEndOrCancelCall = useCallback(async () => {
    if (hasEndedRef.current) {
      safeExit();
      return;
    }

    hasEndedRef.current = true;
    setExternalPhase('ended');
    releaseCallMedia(call);

    if (call) {
      dismissIncomingCall(call.cid);
      try {
        if (!isGroupCall && call.isCreatedByMe) {
          await call.endCall().catch(() => call.leave());
        } else {
          await call.leave();
        }
      } catch {
        // Already left or network dropped; safe to exit UI.
      }
    }

    safeExit();
  }, [call, dismissIncomingCall, isGroupCall, safeExit]);

  const handleDeclineIncoming = useCallback(async () => {
    if (busyIncomingAction) return;
    setBusyIncomingAction(true);
    hasEndedRef.current = true;
    Vibration.cancel();

    if (call) {
      dismissIncomingCall(call.cid);
      try {
        await call.leave({ reject: true, reason: 'decline' });
      } catch {
        // Ignore reject failure when call has already closed remotely.
      }
    }

    safeExit();
  }, [busyIncomingAction, call, dismissIncomingCall, safeExit]);

  const handleAcceptIncoming = useCallback(async () => {
    if (!call || busyIncomingAction) return;
    setBusyIncomingAction(true);
    Vibration.cancel();

    const perms = await requestCallPermissions(isVideo);
    if (!perms.granted && perms.missing) {
      setBusyIncomingAction(false);
      setMissingPerm(perms.missing);
      setPermReturnMode('incoming');
      setMode('permission');
      return;
    }

    try {
      await beginCallAudio(isVideo || isGroupCall);
      try {
        const sdk = loadStreamVideoSDK();
        sdk?.callManager.start({
          audioRole: 'communicator',
          deviceEndpointType: isVideo || isGroupCall ? 'speaker' : 'earpiece',
        });
      } catch {
        // Ignore if native callManager bridge is unavailable.
      }

      if (isVideo) {
        await call.camera.enable();
      } else {
        await call.camera.disable().catch(() => {});
      }
      await call.microphone.enable();
      await call.join();

      setBusyIncomingAction(false);
      setExternalPhase(null);
      setMode('active');
    } catch (err) {
      setBusyIncomingAction(false);
      const message =
        err instanceof Error && err.message
          ? err.message
          : 'Could not join call';
      setErrorText(message);
      setExternalPhase('failed');
      setMode('active');
      releaseCallMedia(call);
    }
  }, [busyIncomingAction, call, isGroupCall, isVideo]);

  const handleMessageCaller = useCallback(async () => {
    if (busyIncomingAction) return;
    setBusyIncomingAction(true);
    hasEndedRef.current = true;
    Vibration.cancel();

    if (call) {
      dismissIncomingCall(call.cid);
      await call.leave({ reject: true, reason: 'decline' }).catch(() => {});
    }

    markCallScreenClosed(routeCallId);

    if (displayPeerId) {
      try {
        const { channelId } = await openDirectChannel(displayPeerId);
        router.replace({
          pathname: '/chat/[id]',
          params: {
            id: channelId,
            name: displayPeerName,
            peerId: displayPeerId,
          },
        });
        return;
      } catch {
        // Fall through to back navigation if Stream Chat isn't ready.
      }
    }

    safeExit();
  }, [
    busyIncomingAction,
    call,
    dismissIncomingCall,
    displayPeerId,
    displayPeerName,
    markCallScreenClosed,
    routeCallId,
    router,
    safeExit,
  ]);

  const handleVoiceOnlyPermissionFallback = useCallback(async () => {
    const micPerm = await requestCallPermissions(false);
    if (!micPerm.granted && micPerm.missing) {
      setMissingPerm('microphone');
      return;
    }

    if (mode === 'permission' && permReturnMode === 'incoming' && call) {
      setIsVideo(false);
      setBusyIncomingAction(true);
      try {
        await beginCallAudio(isGroupCall);
        loadStreamVideoSDK()?.callManager.start({
          audioRole: 'communicator',
          deviceEndpointType: isGroupCall ? 'speaker' : 'earpiece',
        });
        await call.camera.disable().catch(() => {});
        await call.microphone.enable();
        await call.join();
        setBusyIncomingAction(false);
        setMode('active');
      } catch {
        setBusyIncomingAction(false);
        setExternalPhase('failed');
        setMode('active');
        releaseCallMedia(call);
      }
      return;
    }

    if (mode === 'permission' && permReturnMode === 'active') {
      setMode('active');
      return;
    }

    if (displayPeerId) {
      markCallScreenClosed(routeCallId);
      if (router.canGoBack()) {
        router.back();
      }
      void startOneToOneCall({
        peerId: displayPeerId,
        peerName: displayPeerName,
        peerImage: displayPeerImage,
        video: false,
      });
    } else {
      safeExit();
    }
  }, [
    call,
    displayPeerId,
    displayPeerImage,
    displayPeerName,
    isGroupCall,
    markCallScreenClosed,
    mode,
    permReturnMode,
    routeCallId,
    router,
    safeExit,
    startOneToOneCall,
  ]);

  const sdk = loadStreamVideoSDK();
  let content: React.ReactNode;

  if (mode === 'permission') {
    content = (
      <CallPermissionScreen
        missing={missingPerm}
        videoRequested={params.videoRequested !== '0'}
        onClose={safeExit}
        onVoiceOnly={
          displayPeerId || call
            ? () => void handleVoiceOnlyPermissionFallback()
            : undefined
        }
      />
    );
  } else if (!call || !sdk) {
    content = (
      <View style={styles.missingCall}>
        <Text style={styles.missingCallText}>
          {!sdk
            ? 'Calling requires an updated development build with WebRTC enabled.'
            : 'Call is no longer active.'}
        </Text>
        <Text style={styles.missingCallLink} onPress={safeExit}>
          Go back
        </Text>
      </View>
    );
  } else if (mode === 'incoming') {
    content = (
      <sdk.StreamCall call={call}>
        {ringtoneSource && !busyIncomingAction ? (
          <IncomingRingtoneLoop source={ringtoneSource} />
        ) : null}
        <IncomingCallScreen
          callerName={displayPeerName}
          callerPhotoUri={displayPeerImage}
          video={isVideo}
          busy={busyIncomingAction}
          onDecline={() => {
            void handleDeclineIncoming();
          }}
          onAccept={() => {
            void handleAcceptIncoming();
          }}
          onMessage={() => {
            void handleMessageCaller();
          }}
        />
      </sdk.StreamCall>
    );
  } else if (isGroupCall) {
    content = (
      <sdk.StreamCall call={call}>
        <GroupCallScreen
          title={displayPeerName}
          externalPhase={externalPhase}
          errorText={errorText}
          onLeave={() => {
            void handleEndOrCancelCall();
          }}
        />
      </sdk.StreamCall>
    );
  } else {
    content = (
      <sdk.StreamCall call={call}>
        <OneToOneCallScreen
          peerName={displayPeerName}
          peerPhotoUri={displayPeerImage}
          initialVideo={isVideo}
          externalPhase={externalPhase}
          errorText={errorText}
          onPermissionRequired={(missing) => {
            setMissingPerm(missing);
            setPermReturnMode('active');
            setMode('permission');
          }}
          onEnd={() => {
            void handleEndOrCancelCall();
          }}
        />
      </sdk.StreamCall>
    );
  }

  return (
    <>
      <Stack.Screen
        options={{
          headerShown: false,
          gestureEnabled: false,
          presentation: 'fullScreenModal',
        }}
      />
      {content}
    </>
  );
}

const styles = StyleSheet.create({
  missingCall: {
    flex: 1,
    backgroundColor: callColors.bg,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 14,
    padding: 24,
  },
  missingCallText: {
    color: callColors.text,
    fontSize: 17,
    fontFamily: tf.semibold,
  },
  missingCallLink: {
    color: callColors.accent,
    fontSize: 16,
    fontFamily: tf.bold,
  },
});
