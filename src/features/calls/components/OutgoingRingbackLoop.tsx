import {
  setAudioModeAsync,
  useAudioPlayer,
  useAudioPlayerStatus,
} from 'expo-audio';
import { useEffect } from 'react';

const RINGBACK_ASSET = require('../../../../assets/audio/outgoing-ringback-tone.wav');

/**
 * Plays a crisp WhatsApp-style dual-tone ("tuuut... tuuut...") ringback sound
 * while an outgoing call is dialing or ringing before the peer joins.
 */
export function OutgoingRingbackLoop() {
  const player = useAudioPlayer(RINGBACK_ASSET, { updateInterval: 200 });
  const playback = useAudioPlayerStatus(player);

  useEffect(() => {
    void setAudioModeAsync({
      allowsRecording: false,
      playsInSilentMode: true,
    }).catch(() => {});

    try {
      player.play();
    } catch {
      // Wait for asset readiness if needed.
    }

    return () => {
      try {
        player.pause();
      } catch {
        // Ignore cleanup error during call transition.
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
