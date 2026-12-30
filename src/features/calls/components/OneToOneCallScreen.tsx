import type * as StreamVideoSDKType from '@stream-io/video-react-native-sdk';
import {
  Mic,
  MicOff,
  MonitorUp,
  PhoneOff,
  SwitchCamera,
  Video,
  VideoOff,
  Volume2,
} from 'lucide-react-native';
import React, { useEffect, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import { requestCallPermissions } from '../../../services/callPermissions';
import {
  loadStreamVideoSDK,
  type StreamVideoSDKModule,
} from '../../../services/stream-video-sdk';
import {
  CallAvatar,
  CallButton,
  callColors,
  CallSafeArea,
  CallShell,
  ControlsRow,
  PoorConnectionPill,
  useCallTimer,
} from './CallParts';
import { OutgoingRingbackLoop } from './OutgoingRingbackLoop';
import { fonts as tf } from '@/theme/tokens';

export type CallLifecyclePhase =
  | 'initiating'
  | 'calling'
  | 'ringing'
  | 'connecting'
  | 'connected'
  | 'reconnecting'
  | 'declined'
  | 'ended'
  | 'failed';

export interface OneToOneCallScreenProps {
  peerName: string;
  peerPhotoUri?: string | null;
  initialVideo: boolean;
  externalPhase?: CallLifecyclePhase | null;
  errorText?: string | null;
  onPermissionRequired?: (missing: 'both' | 'camera' | 'microphone') => void;
  onEnd: () => void;
}

export function OneToOneCallScreen(props: OneToOneCallScreenProps) {
  const sdk = loadStreamVideoSDK();
  if (!sdk) {
    return (
      <CallShell>
        <CallSafeArea>
          <View style={styles.pillSlot} />
          <View style={styles.center}>
            <CallAvatar name={props.peerName} photoUri={props.peerPhotoUri} size={150} />
            <Text style={styles.name} numberOfLines={1}>
              {props.peerName}
            </Text>
            <Text style={styles.status}>WebRTC native build required</Text>
          </View>
          <ControlsRow>
            <CallButton icon={PhoneOff} label="End" variant="danger" onPress={props.onEnd} />
          </ControlsRow>
        </CallSafeArea>
      </CallShell>
    );
  }

  return <ActiveOneToOneCallSession sdk={sdk} {...props} />;
}

function ActiveOneToOneCallSession({
  sdk,
  peerName,
  peerPhotoUri,
  initialVideo,
  externalPhase,
  errorText,
  onPermissionRequired,
  onEnd,
}: OneToOneCallScreenProps & { sdk: StreamVideoSDKModule }) {
  const call = sdk.useCall();
  const {
    useCallCallingState,
    useCameraState,
    useLocalParticipant,
    useMicrophoneState,
    useRemoteParticipants,
    useScreenShareState,
  } = sdk.useCallStateHooks();

  const callingState = useCallCallingState();
  const localParticipant = useLocalParticipant();
  const remoteParticipants = useRemoteParticipants();
  const { camera, isMute: isCameraMuted, direction } = useCameraState();
  const { microphone, isMute: isMicMuted } = useMicrophoneState();
  const { isMute: isScreenShareOff } = useScreenShareState();
  const audioDevices = sdk.useAudioDeviceStatus();

  const [switchedToVideo, setSwitchedToVideo] = useState(false);
  const [speakerFallback, setSpeakerFallback] = useState(initialVideo);
  const [hadRemoteJoined, setHadRemoteJoined] = useState(false);

  const remoteParticipant = remoteParticipants[0];
  const remoteCount = remoteParticipants.length;
  const isScreenSharing =
    !isScreenShareOff ||
    Boolean(localParticipant && sdk.hasScreenShare(localParticipant));
  const screenShareSharer =
    remoteParticipant && sdk.hasScreenShare(remoteParticipant)
      ? remoteParticipant
      : localParticipant && sdk.hasScreenShare(localParticipant)
        ? localParticipant
        : undefined;
  const isLocalScreenSharing = Boolean(screenShareSharer?.isLocalParticipant);
  const remoteHasVideo = remoteParticipant
    ? sdk.hasVideo(remoteParticipant)
    : false;
  const isVideoLayout =
    initialVideo ||
    switchedToVideo ||
    isScreenSharing ||
    Boolean(screenShareSharer) ||
    remoteHasVideo ||
    !isCameraMuted;

  useEffect(() => {
    if (remoteCount > 0 && !hadRemoteJoined) {
      const timer = setTimeout(() => {
        setHadRemoteJoined(true);
      }, 0);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [hadRemoteJoined, remoteCount]);

  // Determine the true call lifecycle phase from Stream Video SDK states.
  let derivedPhase: CallLifecyclePhase;
  if (externalPhase) {
    derivedPhase = externalPhase;
  } else if (
    callingState === sdk.CallingState.RECONNECTING ||
    callingState === sdk.CallingState.MIGRATING
  ) {
    derivedPhase = 'reconnecting';
  } else if (callingState === sdk.CallingState.RECONNECTING_FAILED) {
    derivedPhase = 'failed';
  } else if (callingState === sdk.CallingState.LEFT) {
    derivedPhase = 'ended';
  } else if (callingState === sdk.CallingState.JOINING) {
    derivedPhase = call?.isCreatedByMe ? 'calling' : 'connecting';
  } else if (callingState === sdk.CallingState.JOINED) {
    if (remoteCount > 0) {
      derivedPhase = 'connected';
    } else if (hadRemoteJoined) {
      derivedPhase = 'ended';
    } else {
      derivedPhase = call?.ringing ? 'ringing' : 'calling';
    }
  } else if (callingState === sdk.CallingState.RINGING) {
    derivedPhase = 'ringing';
  } else {
    derivedPhase = 'calling';
  }

  const isConnected =
    derivedPhase === 'connected' || derivedPhase === 'reconnecting';
  const duration = useCallTimer(isConnected);
  const shouldPlayRingback = Boolean(
    call?.isCreatedByMe &&
      !isConnected &&
      !hadRemoteJoined &&
      (derivedPhase === 'initiating' ||
        derivedPhase === 'calling' ||
        derivedPhase === 'ringing')
  );

  let statusText: string;
  switch (derivedPhase) {
    case 'initiating':
      statusText = 'Initiating…';
      break;
    case 'calling':
      statusText = 'Calling…';
      break;
    case 'ringing':
      statusText = 'Ringing…';
      break;
    case 'connecting':
      statusText = 'Connecting…';
      break;
    case 'reconnecting':
      statusText = 'Reconnecting…';
      break;
    case 'declined':
      statusText = 'Declined';
      break;
    case 'ended':
      statusText = 'Call ended';
      break;
    case 'failed':
      statusText = errorText || 'Call failed';
      break;
    default:
      statusText = duration;
  }

  const speakerActive = audioDevices?.currentEndpointType
    ? audioDevices.currentEndpointType === 'Speaker'
    : speakerFallback;

  const poorConnection =
    isConnected &&
    localParticipant?.connectionQuality ===
      (sdk.SfuModels.ConnectionQuality.POOR as typeof StreamVideoSDKType.SfuModels.ConnectionQuality.POOR);

  const toggleSpeaker = () => {
    const nextSpeaker = !speakerActive;
    setSpeakerFallback(nextSpeaker);

    try {
      const targetDevice = audioDevices?.devices.find((d) =>
        nextSpeaker ? d.type === 'Speaker' : d.type !== 'Speaker'
      );
      if (targetDevice) {
        sdk.callManager.audioDevices.select(targetDevice.id);
      } else {
        sdk.callManager.speaker.setForceSpeakerphoneOn(nextSpeaker);
      }
    } catch {
      // Ignore native audio-routing fallback errors on unsupported devices.
    }
  };

  const toggleMute = () => {
    void microphone.toggle().catch(() => {});
  };

  const toggleCamera = () => {
    void camera.toggle().catch(() => {});
  };

  const flipCamera = () => {
    void camera.flip().catch(() => {});
  };

  const toggleScreenShare = async () => {
    if (!call) return;
    if (!isConnected && !isScreenSharing) {
      Alert.alert(
        'Connect first',
        'Wait until the call connects before starting live screen sharing.'
      );
      return;
    }
    try {
      if (isScreenSharing) {
        await call.screenShare.disable(true);
      } else {
        await call.screenShare.disableScreenShareAudio().catch(() => {});
        await call.screenShare.enable();
      }
    } catch (err) {
      Alert.alert(
        'Screen share unavailable',
        err instanceof Error && err.message
          ? err.message
          : 'Screen capture permission was declined or requires a rebuilt Android development build with screen sharing enabled.'
      );
    }
  };

  const handleSwitchToVideo = async () => {
    const perms = await requestCallPermissions(true);
    if (!perms.granted && perms.missing) {
      onPermissionRequired?.(perms.missing);
      return;
    }

    setSwitchedToVideo(true);
    try {
      await camera.enable();
      sdk.callManager.speaker.setForceSpeakerphoneOn(true);
      setSpeakerFallback(true);
    } catch {
      // If camera fails to start, remain safely in voice mode.
      setSwitchedToVideo(false);
    }
  };

  /* ------------------------------- VOICE CALL ------------------------------- */
  if (!isVideoLayout) {
    return (
      <CallShell>
        {shouldPlayRingback ? <OutgoingRingbackLoop /> : null}
        <CallSafeArea>
          <View style={styles.pillSlot}>
            {poorConnection ? <PoorConnectionPill /> : null}
          </View>

          <View style={styles.center}>
            <CallAvatar
              name={peerName}
              photoUri={peerPhotoUri}
              size={150}
              pulse={!isConnected && derivedPhase !== 'ended' && derivedPhase !== 'declined' && derivedPhase !== 'failed'}
            />
            <Text style={styles.name} numberOfLines={1}>
              {peerName}
            </Text>
            <Text style={styles.status}>{statusText}</Text>
          </View>

          <ControlsRow>
            <CallButton
              icon={Volume2}
              label="Speaker"
              variant={speakerActive ? 'active' : 'glass'}
              size={54}
              onPress={toggleSpeaker}
            />
            <CallButton
              icon={isMicMuted ? MicOff : Mic}
              label={isMicMuted ? 'Unmute' : 'Mute'}
              variant={isMicMuted ? 'active' : 'glass'}
              size={54}
              onPress={toggleMute}
            />
            <CallButton
              icon={Video}
              label="Video"
              size={54}
              onPress={() => {
                void handleSwitchToVideo();
              }}
            />
            <CallButton
              icon={MonitorUp}
              label={isScreenSharing ? 'Stop' : 'Share'}
              variant={isScreenSharing ? 'active' : 'glass'}
              size={54}
              onPress={() => {
                void toggleScreenShare();
              }}
            />
            <CallButton
              icon={PhoneOff}
              label="End"
              variant="danger"
              size={54}
              onPress={onEnd}
            />
          </ControlsRow>
        </CallSafeArea>
      </CallShell>
    );
  }

  /* ------------------------------- VIDEO CALL ------------------------------- */
  const showRemoteVideo = remoteParticipant
    ? sdk.hasVideo(remoteParticipant)
    : false;
  const showLocalVideo =
    !isCameraMuted && localParticipant ? sdk.hasVideo(localParticipant) : false;

  return (
    <CallShell bg="#2A2650">
      {shouldPlayRingback ? <OutgoingRingbackLoop /> : null}
      <View style={StyleSheet.absoluteFill}>
        {screenShareSharer && !isLocalScreenSharing ? (
          <sdk.VideoRenderer
            participant={screenShareSharer}
            trackType="screenShareTrack"
            objectFit="contain"
            videoZOrder={0}
            mirror={false}
          />
        ) : isLocalScreenSharing ? (
          <View style={styles.localScreenBg} />
        ) : showRemoteVideo && remoteParticipant ? (
          <sdk.VideoRenderer
            participant={remoteParticipant}
            objectFit="cover"
            videoZOrder={0}
            mirror={false}
          />
        ) : (
          <View style={styles.remoteFallback}>
            <CallAvatar
              name={peerName}
              photoUri={peerPhotoUri}
              size={136}
              pulse={!isConnected && derivedPhase !== 'ended' && derivedPhase !== 'declined' && derivedPhase !== 'failed'}
            />
            {remoteParticipant ? (
              <Text style={styles.remotePausedText}>Camera is off</Text>
            ) : null}
          </View>
        )}
      </View>

      <CallSafeArea>
        <View style={styles.videoTop}>
          <View style={{ flex: 1, paddingRight: 12 }}>
            <Text style={styles.videoName} numberOfLines={1}>
              {peerName}
            </Text>
            <Text style={styles.videoTime}>{statusText}</Text>
            {screenShareSharer && !isLocalScreenSharing ? (
              <View style={styles.screenShareBanner}>
                <View style={styles.liveDot} />
                <Text style={styles.screenShareBannerText}>
                  {peerName} is sharing screen live
                </Text>
              </View>
            ) : null}
          </View>

          <View style={styles.pip}>
            {showLocalVideo && localParticipant ? (
              <sdk.VideoRenderer
                participant={localParticipant}
                objectFit="cover"
                videoZOrder={1}
                mirror={direction === 'front'}
              />
            ) : (
              <View style={[StyleSheet.absoluteFill, styles.pipOff]}>
                {isCameraMuted ? (
                  <VideoOff size={24} color="#FFFFFF" />
                ) : null}
              </View>
            )}
            <Text style={styles.pipLabel}>You</Text>
          </View>
        </View>

        {poorConnection ? <PoorConnectionPill /> : null}
        <View style={styles.stageCenterSlot}>
          {isLocalScreenSharing ? (
            <View style={styles.localScreenCard}>
              <View style={styles.localScreenPill}>
                <View style={styles.liveDot} />
                <Text style={styles.localScreenPillText}>LIVE SCREEN SHARE</Text>
              </View>
              <View style={styles.localScreenIconWrap}>
                <MonitorUp size={32} color="#FFFFFF" strokeWidth={2} />
              </View>
              <Text style={styles.localScreenTitle}>
                You are sharing your screen
              </Text>
              <Text style={styles.localScreenSub}>
                {peerName} can see everything on your screen in real time.
              </Text>
              <Pressable
                onPress={() => {
                  void toggleScreenShare();
                }}
                style={({ pressed }) => [
                  styles.stopShareBtn,
                  pressed && { opacity: 0.85 },
                ]}
              >
                <Text style={styles.stopShareBtnText}>Stop Sharing</Text>
              </Pressable>
            </View>
          ) : null}
        </View>

        <ControlsRow>
          <CallButton
            icon={isMicMuted ? MicOff : Mic}
            label={isMicMuted ? 'Unmute' : 'Mute'}
            variant={isMicMuted ? 'active' : 'glass'}
            size={54}
            onPress={toggleMute}
          />
          <CallButton
            icon={isCameraMuted ? VideoOff : Video}
            label="Camera"
            variant={isCameraMuted ? 'active' : 'glass'}
            size={54}
            onPress={toggleCamera}
          />
          <CallButton
            icon={SwitchCamera}
            label="Flip"
            size={54}
            disabled={isCameraMuted}
            onPress={flipCamera}
          />
          <CallButton
            icon={MonitorUp}
            label={isScreenSharing ? 'Stop' : 'Share'}
            variant={isScreenSharing ? 'active' : 'glass'}
            size={54}
            onPress={() => {
              void toggleScreenShare();
            }}
          />
          <CallButton
            icon={PhoneOff}
            label="End"
            variant="danger"
            size={54}
            onPress={onEnd}
          />
        </ControlsRow>
      </CallSafeArea>
    </CallShell>
  );
}

const styles = StyleSheet.create({
  pillSlot: {
    minHeight: 56,
    justifyContent: 'center',
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  name: {
    fontSize: 34,
    fontFamily: tf.display,
    color: '#FFFFFF',
    marginTop: 40,
    textAlign: 'center',
  },
  status: {
    fontSize: 18,
    color: callColors.textMuted,
    marginTop: 6,
    fontVariant: ['tabular-nums'],
    fontFamily: tf.regular,
  },
  remoteFallback: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#2A2650',
    paddingHorizontal: 24,
  },
  remotePausedText: {
    color: callColors.textMuted,
    fontSize: 15,
    fontFamily: tf.semibold,
    marginTop: 18,
  },
  videoTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: 20,
  },
  videoName: {
    fontSize: 22,
    fontFamily: tf.display,
    color: '#FFFFFF',
  },
  videoTime: {
    fontSize: 15,
    color: callColors.textMuted,
    marginTop: 2,
    fontVariant: ['tabular-nums'],
    fontFamily: tf.regular,
  },
  screenShareBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    marginTop: 8,
    backgroundColor: 'rgba(20,17,40,0.72)',
    borderWidth: 1,
    borderColor: 'rgba(169,155,255,0.45)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  screenShareBannerText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontFamily: tf.bold,
  },
  liveDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#22C55E',
  },
  localScreenBg: {
    flex: 1,
    backgroundColor: '#1E1B3A',
  },
  stageCenterSlot: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  localScreenCard: {
    width: '100%',
    maxWidth: 320,
    backgroundColor: 'rgba(42,38,80,0.92)',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(169,155,255,0.35)',
    paddingVertical: 24,
    paddingHorizontal: 20,
    alignItems: 'center',
  },
  localScreenPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(34,197,94,0.16)',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
    marginBottom: 16,
  },
  localScreenPillText: {
    color: '#86EFAC',
    fontSize: 11,
    fontFamily: tf.bold,
    letterSpacing: 0.7,
  },
  localScreenIconWrap: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: '#5B4EF5',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  localScreenTitle: {
    color: '#FFFFFF',
    fontSize: 18,
    fontFamily: tf.bold,
    textAlign: 'center',
  },
  localScreenSub: {
    color: callColors.textMuted,
    fontSize: 13,
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 19,
    fontFamily: tf.regular,
  },
  stopShareBtn: {
    marginTop: 18,
    backgroundColor: '#EF4444',
    paddingHorizontal: 22,
    paddingVertical: 11,
    borderRadius: 999,
    minHeight: 44,
    justifyContent: 'center',
  },
  stopShareBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontFamily: tf.bold,
  },
  pip: {
    width: 104,
    height: 144,
    borderRadius: 20,
    overflow: 'hidden',
    justifyContent: 'flex-end',
    padding: 10,
    backgroundColor: callColors.tile,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
  },
  pipOff: {
    backgroundColor: callColors.tile,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pipLabel: {
    fontSize: 13,
    fontFamily: tf.bold,
    color: '#FFFFFF',
    textShadowColor: 'rgba(0,0,0,0.65)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
});
