import type * as StreamVideoSDKType from '@stream-io/video-react-native-sdk';
import {
  Mic,
  MicOff,
  MonitorUp,
  PhoneOff,
  Users,
  Video,
  VideoOff,
} from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  type DiscoveredUser,
  fetchDiscoveredUsers,
} from '../../../services/stream-chat';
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
import { type CallLifecyclePhase } from './OneToOneCallScreen';
import { OutgoingRingbackLoop } from './OutgoingRingbackLoop';
import { type GroupCallParticipantItem, PeopleSheet } from './PeopleSheet';
import { fonts as tf } from '@/theme/tokens';

const MAX_TILES = 6;

export interface GroupCallScreenProps {
  title: string;
  externalPhase?: CallLifecyclePhase | null;
  errorText?: string | null;
  onLeave: () => void;
}

export function GroupCallScreen(props: GroupCallScreenProps) {
  const sdk = loadStreamVideoSDK();
  if (!sdk) {
    return (
      <CallShell>
        <CallSafeArea>
          <Text style={styles.title}>{props.title}</Text>
          <View style={styles.fallbackCenter}>
            <Text style={styles.fallbackText}>WebRTC native build required</Text>
          </View>
          <ControlsRow>
            <CallButton
              icon={PhoneOff}
              label="Leave"
              variant="danger"
              onPress={props.onLeave}
            />
          </ControlsRow>
        </CallSafeArea>
      </CallShell>
    );
  }

  return <ActiveGroupCallSession sdk={sdk} {...props} />;
}

function ActiveGroupCallSession({
  sdk,
  title,
  externalPhase,
  errorText,
  onLeave,
}: GroupCallScreenProps & { sdk: StreamVideoSDKModule }) {
  const call = sdk.useCall();
  const {
    useCallCallingState,
    useCallMembers,
    useCameraState,
    useDominantSpeaker,
    useLocalParticipant,
    useMicrophoneState,
    useParticipants,
    useScreenShareState,
  } = sdk.useCallStateHooks();

  const callingState = useCallCallingState();
  const participants = useParticipants();
  const callMembers = useCallMembers();
  const localParticipant = useLocalParticipant();
  const dominantSpeaker = useDominantSpeaker();
  const { camera, isMute: isCameraMuted, direction } = useCameraState();
  const { microphone, isMute: isMicMuted } = useMicrophoneState();
  const { isMute: isScreenShareOff } = useScreenShareState();

  const [peopleOpen, setPeopleOpen] = useState(false);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteLoading, setInviteLoading] = useState(false);
  const [inviteBusyId, setInviteBusyId] = useState<string | null>(null);
  const [candidates, setCandidates] = useState<DiscoveredUser[]>([]);

  const isScreenSharing =
    !isScreenShareOff ||
    Boolean(localParticipant && sdk.hasScreenShare(localParticipant));
  const isConnected =
    callingState === sdk.CallingState.JOINED ||
    callingState === sdk.CallingState.RECONNECTING;
  const duration = useCallTimer(isConnected);
  const remoteJoinedCount = participants.filter(
    (p) => !p.isLocalParticipant
  ).length;
  const shouldPlayRingback = Boolean(
    call?.isCreatedByMe &&
      remoteJoinedCount === 0 &&
      externalPhase !== 'ended' &&
      externalPhase !== 'failed' &&
      callingState !== sdk.CallingState.LEFT
  );

  const screenShareSharer = useMemo(
    () => participants.find((p) => sdk.hasScreenShare(p)),
    [participants, sdk]
  );

  const poorConnection =
    isConnected &&
    localParticipant?.connectionQuality ===
      (sdk.SfuModels.ConnectionQuality.POOR as typeof StreamVideoSDKType.SfuModels.ConnectionQuality.POOR);

  const headerSubtitle = useMemo(() => {
    if (externalPhase === 'initiating') return `${title} · Initiating…`;
    if (externalPhase === 'ended') return `${title} · Call ended`;
    if (externalPhase === 'failed') return errorText || `${title} · Call failed`;
    if (callingState === sdk.CallingState.RECONNECTING) {
      return `${title} · Reconnecting…`;
    }
    if (!isConnected) return `${title} · Connecting…`;
    return `${title} · ${duration}`;
  }, [
    callingState,
    duration,
    errorText,
    externalPhase,
    isConnected,
    sdk.CallingState.RECONNECTING,
    title,
  ]);

  const sheetParticipants = useMemo<GroupCallParticipantItem[]>(() => {
    const joinedUserIds = new Set<string>();
    const items: GroupCallParticipantItem[] = [];

    for (const p of participants) {
      const uid = p.userId;
      if (uid) joinedUserIds.add(uid);
      const isYou = Boolean(p.isLocalParticipant);
      const hasAudio = isYou ? !isMicMuted : sdk.hasAudio(p);
      const hasCam = isYou ? !isCameraMuted : sdk.hasVideo(p);
      items.push({
        id: p.sessionId || uid,
        name: p.name?.trim() || 'Participant',
        photoUri: p.image || null,
        muted: !hasAudio,
        cameraOff: !hasCam,
        status: 'joined',
        isYou,
      });
    }

    for (const member of callMembers) {
      if (!member.user_id || joinedUserIds.has(member.user_id)) continue;
      items.push({
        id: member.user_id,
        name: member.user?.name?.trim() || 'Invited user',
        photoUri: member.user?.image || null,
        status: 'ringing',
      });
    }

    return items;
  }, [callMembers, isCameraMuted, isMicMuted, participants, sdk]);

  const overflow = participants.length > MAX_TILES;
  const visible = overflow ? participants.slice(0, MAX_TILES - 1) : participants;
  const extraCount = participants.length - visible.length;

  const toggleMute = () => {
    void microphone.toggle().catch(() => {});
  };

  const toggleCamera = () => {
    void camera.toggle().catch(() => {});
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

  const openInviteModal = async () => {
    setPeopleOpen(false);
    setInviteOpen(true);
    setInviteLoading(true);
    try {
      const users = await fetchDiscoveredUsers({ limit: 100 });
      const existingMemberIds = new Set(callMembers.map((m) => m.user_id));
      setCandidates(users.filter((u) => !existingMemberIds.has(u.id)));
    } catch (err) {
      Alert.alert(
        'Could not load users',
        err instanceof Error ? err.message : 'Try again in a moment.'
      );
    } finally {
      setInviteLoading(false);
    }
  };

  const handleInviteUser = async (target: DiscoveredUser) => {
    if (!call || inviteBusyId) return;
    setInviteBusyId(target.id);
    try {
      await call.updateCallMembers({
        update_members: [{ user_id: target.id }],
      });
      await call.ring().catch(() => {});
      setCandidates((prev) => prev.filter((u) => u.id !== target.id));
      setInviteOpen(false);
    } catch (err) {
      Alert.alert(
        'Invite failed',
        err instanceof Error ? err.message : `Could not invite ${target.name}.`
      );
    } finally {
      setInviteBusyId(null);
    }
  };

  return (
    <CallShell>
      {shouldPlayRingback ? <OutgoingRingbackLoop /> : null}
      <CallSafeArea>
        <Text style={styles.title} numberOfLines={1}>
          {headerSubtitle}
        </Text>
        {poorConnection ? <PoorConnectionPill /> : null}

        {screenShareSharer ? (
          <View style={styles.screenStage}>
            {screenShareSharer.isLocalParticipant ? (
              <View style={styles.localScreenStage}>
                <View style={styles.screenPillRow}>
                  <View style={styles.liveDot} />
                  <Text style={styles.screenPillText}>LIVE SCREEN SHARE</Text>
                </View>
                <MonitorUp size={30} color="#FFFFFF" strokeWidth={2} />
                <Text style={styles.localScreenStageTitle}>
                  You are sharing your screen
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
            ) : (
              <>
                <sdk.VideoRenderer
                  participant={screenShareSharer}
                  trackType="screenShareTrack"
                  objectFit="contain"
                  videoZOrder={0}
                  mirror={false}
                />
                <View style={styles.screenBadge}>
                  <View style={styles.liveDot} />
                  <Text style={styles.screenBadgeText} numberOfLines={1}>
                    {`${screenShareSharer.name || 'Participant'} is sharing live`}
                  </Text>
                </View>
              </>
            )}
          </View>
        ) : null}

        <ScrollView contentContainerStyle={styles.gridWrap} bounces={false}>
          <View style={styles.grid}>
            {visible.map((p) => {
              const isYou = Boolean(p.isLocalParticipant);
              const showCam = isYou ? !isCameraMuted && sdk.hasVideo(p) : sdk.hasVideo(p);
              const mutedAudio = isYou ? isMicMuted : !sdk.hasAudio(p);
              const speaking =
                dominantSpeaker?.sessionId === p.sessionId || p.isSpeaking;
              const label =
                `${isYou ? 'You' : p.name || 'User'}` +
                `${speaking ? ' (speaking)' : ''}` +
                `${mutedAudio ? ' · Muted' : ''}` +
                `${showCam ? '' : ' · Camera off'}`;

              return (
                <View
                  key={p.sessionId || p.userId}
                  style={[styles.tile, speaking && styles.tileSpeaking]}
                >
                  {showCam ? (
                    <sdk.VideoRenderer
                      participant={p}
                      objectFit="cover"
                      videoZOrder={isYou ? 1 : 0}
                      mirror={isYou && direction === 'front'}
                    />
                  ) : (
                    <CallAvatar
                      name={p.name || 'User'}
                      photoUri={p.image || null}
                      size={76}
                    />
                  )}
                  <View style={styles.tileLabelScrim}>
                    <Text style={styles.tileLabel} numberOfLines={1}>
                      {label}
                    </Text>
                  </View>
                </View>
              );
            })}

            {overflow ? (
              <View style={styles.tile}>
                <View style={styles.overflowCircle}>
                  <Text style={styles.overflowText}>+{extraCount}</Text>
                </View>
                <Text style={styles.overflowLabel}>+{extraCount} more</Text>
              </View>
            ) : null}
          </View>
        </ScrollView>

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
            icon={MonitorUp}
            label={isScreenSharing ? 'Stop' : 'Share'}
            variant={isScreenSharing ? 'active' : 'glass'}
            size={54}
            onPress={() => {
              void toggleScreenShare();
            }}
          />
          <CallButton
            icon={Users}
            label="People"
            size={54}
            onPress={() => setPeopleOpen(true)}
          />
          <CallButton
            icon={PhoneOff}
            label="Leave"
            variant="danger"
            size={54}
            onPress={onLeave}
          />
        </ControlsRow>
      </CallSafeArea>

      <PeopleSheet
        visible={peopleOpen}
        participants={sheetParticipants}
        onClose={() => setPeopleOpen(false)}
        onAddPeople={() => {
          void openInviteModal();
        }}
      />

      <Modal
        visible={inviteOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setInviteOpen(false)}
      >
        <SafeAreaView style={styles.inviteSafe} edges={['top', 'bottom']}>
          <View style={styles.inviteSheet}>
            <View style={styles.inviteHeader}>
              <Text style={styles.inviteTitle}>Add people to call</Text>
              <TouchableOpacity
                style={styles.closePill}
                onPress={() => setInviteOpen(false)}
              >
                <Text style={styles.closeText}>Close</Text>
              </TouchableOpacity>
            </View>

            {inviteLoading ? (
              <ActivityIndicator
                size="small"
                color={callColors.accent}
                style={{ marginVertical: 28 }}
              />
            ) : candidates.length === 0 ? (
              <Text style={styles.inviteEmpty}>
                All available Textlio users are already in this call.
              </Text>
            ) : (
              <ScrollView contentContainerStyle={styles.inviteList}>
                {candidates.map((candidate) => (
                  <Pressable
                    key={candidate.id}
                    disabled={inviteBusyId === candidate.id}
                    onPress={() => {
                      void handleInviteUser(candidate);
                    }}
                    style={styles.inviteRow}
                  >
                    <CallAvatar
                      name={candidate.name}
                      photoUri={candidate.image}
                      size={42}
                    />
                    <Text style={styles.inviteName} numberOfLines={1}>
                      {candidate.name}
                    </Text>
                    <Text style={styles.inviteAddLabel}>
                      {inviteBusyId === candidate.id ? 'Adding…' : 'Ring'}
                    </Text>
                  </Pressable>
                ))}
              </ScrollView>
            )}
          </View>
        </SafeAreaView>
      </Modal>
    </CallShell>
  );
}

const styles = StyleSheet.create({
  title: {
    fontSize: 20,
    fontFamily: tf.display,
    color: '#FFFFFF',
    textAlign: 'center',
    paddingTop: 16,
    paddingBottom: 10,
    paddingHorizontal: 16,
    fontVariant: ['tabular-nums'],
  },
  fallbackCenter: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fallbackText: {
    color: callColors.textMuted,
    fontSize: 16,
    fontFamily: tf.regular,
  },
  screenStage: {
    marginHorizontal: 12,
    marginBottom: 10,
    height: 220,
    borderRadius: 28,
    overflow: 'hidden',
    backgroundColor: '#120F24',
    borderWidth: 2,
    borderColor: callColors.accent,
  },
  screenBadge: {
    position: 'absolute',
    top: 10,
    left: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(20,17,40,0.78)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  screenBadgeText: {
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
  localScreenStage: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
    gap: 10,
    backgroundColor: '#1E1B3A',
  },
  screenPillRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(34,197,94,0.16)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  screenPillText: {
    color: '#86EFAC',
    fontSize: 11,
    fontFamily: tf.bold,
    letterSpacing: 0.7,
  },
  localScreenStageTitle: {
    color: '#FFFFFF',
    fontSize: 16,
    fontFamily: tf.bold,
  },
  stopShareBtn: {
    backgroundColor: '#EF4444',
    paddingHorizontal: 18,
    paddingVertical: 9,
    borderRadius: 999,
    minHeight: 40,
    justifyContent: 'center',
  },
  stopShareBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontFamily: tf.bold,
  },
  gridWrap: {
    padding: 12,
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 10,
  },
  tile: {
    width: '48.5%',
    aspectRatio: 0.95,
    borderRadius: 28,
    backgroundColor: callColors.tile,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: 'transparent',
    overflow: 'hidden',
  },
  tileSpeaking: {
    borderColor: callColors.accent,
  },
  tileLabelScrim: {
    position: 'absolute',
    left: 10,
    right: 10,
    bottom: 10,
    backgroundColor: 'rgba(17,15,34,0.68)',
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  tileLabel: {
    color: '#FFFFFF',
    fontSize: 13,
    fontFamily: tf.bold,
  },
  overflowCircle: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: '#D5E3F7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  overflowText: {
    fontSize: 26,
    fontFamily: tf.display,
    color: callColors.bg,
  },
  overflowLabel: {
    marginTop: 8,
    color: '#FFFFFF',
    fontSize: 13,
    fontFamily: tf.bold,
  },
  inviteSafe: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,0,0,0.55)',
  },
  inviteSheet: {
    backgroundColor: callColors.sheet,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: 20,
    maxHeight: '75%',
  },
  inviteHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  inviteTitle: {
    fontSize: 20,
    fontFamily: tf.display,
    color: '#FFFFFF',
  },
  closePill: {
    backgroundColor: 'rgba(169,155,255,0.18)',
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 999,
  },
  closeText: {
    color: callColors.accent,
    fontFamily: tf.bold,
  },
  inviteEmpty: {
    color: callColors.textMuted,
    textAlign: 'center',
    paddingVertical: 28,
    fontSize: 14,
    fontFamily: tf.regular,
  },
  inviteList: {
    gap: 10,
    paddingBottom: 20,
  },
  inviteRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: callColors.tile,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 20,
  },
  inviteName: {
    flex: 1,
    color: '#FFFFFF',
    fontSize: 15,
    fontFamily: tf.semibold,
  },
  inviteAddLabel: {
    color: callColors.accent,
    fontSize: 14,
    fontFamily: tf.bold,
  },
});
