import { Mic, Video } from 'lucide-react-native';
import React from 'react';
import {
  Linking,
  Pressable,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import type { MissingCallPermission } from '../../../services/callPermissions';
import { useTheme } from '../../../theme/useTheme';
import { fonts as tf } from '@/theme/tokens';

const COPY: Record<MissingCallPermission, string> = {
  both: 'Camera and microphone are off',
  camera: 'Camera is off',
  microphone: 'Microphone is off',
};

export interface CallPermissionScreenProps {
  missing?: MissingCallPermission;
  videoRequested?: boolean;
  onClose: () => void;
  onVoiceOnly?: () => void;
  onOpenSettings?: () => void;
}

export function CallPermissionScreen({
  missing = 'both',
  videoRequested = true,
  onClose,
  onVoiceOnly,
  onOpenSettings = () => {
    void Linking.openSettings();
  },
}: CallPermissionScreenProps) {
  const { isDark, colors } = useTheme();
  const isAudioMissingOnly = !videoRequested || missing === 'microphone';

  return (
    <SafeAreaView
      style={[styles.safeArea, { backgroundColor: colors.background }]}
      edges={['top', 'bottom']}
    >
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />

      <View style={styles.content}>
        <View style={styles.header}>
          <Text style={[styles.headerTitle, { color: colors.text }]}>
            {videoRequested ? 'Video call' : 'Voice call'}
          </Text>

          <Pressable onPress={onClose} hitSlop={8}>
            <Text style={[styles.linkText, { color: colors.accentText }]}>
              Close
            </Text>
          </Pressable>
        </View>

        <View style={styles.body}>
          <View
            style={[styles.iconTile, { backgroundColor: colors.accentSoft }]}
          >
            {isAudioMissingOnly && !videoRequested ? (
              <Mic size={44} color={colors.accent} strokeWidth={2.2} />
            ) : (
              <Video size={44} color={colors.accent} strokeWidth={2.2} />
            )}
          </View>

          <Text style={[styles.title, { color: colors.text }]}>
            {COPY[missing]}
          </Text>

          <Text style={[styles.sub, { color: colors.muted }]}>
            {videoRequested
              ? 'Allow camera and microphone access in settings to start a video call.'
              : 'Allow microphone access in settings to start a voice call.'}
          </Text>

          <Pressable
            onPress={onOpenSettings}
            style={({ pressed }) => [
              styles.button,
              { backgroundColor: colors.accent },
              pressed && { opacity: 0.85 },
            ]}
          >
            <Text style={[styles.buttonText, { color: colors.onAccent }]}>
              Open settings
            </Text>
          </Pressable>

          {videoRequested && missing === 'camera' && onVoiceOnly ? (
            <Pressable
              onPress={onVoiceOnly}
              style={styles.voiceOnlyWrap}
              hitSlop={8}
            >
              <Text style={[styles.linkText, { color: colors.accentText }]}>
                Voice only: start a voice call instead
              </Text>
            </Pressable>
          ) : null}
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  content: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 12,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerTitle: {
    fontSize: 28,
    fontFamily: tf.display,
  },
  linkText: {
    fontSize: 16,
    fontFamily: tf.bold,
    textAlign: 'center',
  },
  body: {
    alignItems: 'center',
    paddingTop: 88,
    width: '100%',
    maxWidth: 420,
    alignSelf: 'center',
  },
  iconTile: {
    width: 96,
    height: 96,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 28,
    fontFamily: tf.display,
    textAlign: 'center',
    marginTop: 28,
  },
  sub: {
    fontSize: 17,
    textAlign: 'center',
    marginTop: 10,
    lineHeight: 24,
    fontFamily: tf.regular,
  },
  button: {
    alignSelf: 'stretch',
    height: 52,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 32,
  },
  buttonText: {
    fontSize: 16,
    fontFamily: tf.bold,
  },
  voiceOnlyWrap: {
    marginTop: 24,
  },
});
