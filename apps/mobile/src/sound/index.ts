/**
 * The Vitalic sound set: a wooden tick, a sand pour, a rising chime and an
 * ice crack, made by scripts/make-sounds.py. Each sound loads once and
 * plays quietly; the phone's silent switch mutes them on iPhone.
 */
import { createAudioPlayer } from 'expo-audio';
import type { AudioPlayer } from 'expo-audio';

const FILES = {
  tick: require('../../assets/sounds/tick.wav'),
  pour: require('../../assets/sounds/pour.wav'),
  chime: require('../../assets/sounds/chime.wav'),
  crack: require('../../assets/sounds/crack.wav'),
} as const;

export type SoundName = keyof typeof FILES;

const players = new Map<SoundName, AudioPlayer>();

/** Plays one sound from its start. Sound is a nicety, so a failure stays silent. */
export function playSound(name: SoundName, volume = 0.6): void {
  try {
    let player = players.get(name);
    if (!player) {
      player = createAudioPlayer(FILES[name]);
      players.set(name, player);
    }
    player.volume = volume;
    void player.seekTo(0);
    player.play();
  } catch {
    // No audio on this device or in this browser yet: carry on without it.
  }
}
