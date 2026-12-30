import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { useEffect } from 'react';

const RINGBACK_ASSET = require('../../../../assets/audio/outgoing-ringback-tone.wav');

/**
 * Plays a crisp WhatsApp-style dual-tone ("tuuut... tuuut...") ringback sound
 * while an outgoing call is dialing or ringing before the peer joins.
 * The audio mode is set by `beginCallAudio` before this mounts; the microphone is
 * already live here, so this must not change it.
 */
export function OutgoingRingbackLoop() {
  const player = useAudioPlayer(RINGBACK_ASSET, { updateInterval: 200 });
  const playback = useAudioPlayerStatus(player);

  useEffect(() => {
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
