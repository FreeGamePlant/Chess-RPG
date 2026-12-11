// modules/audio/audioEvents.js
// Reproduz efeitos procedurais para acontecimentos comuns do jogo.
// Não depende de MP3/OGG externos: os tons são sintetizados pela Web Audio API.

import { GAME_AUDIO_PRESETS } from "./audioPresets.js";

export const GAME_AUDIO_EVENTS = Object.freeze({
  MENU_CLICK: "menuClick",
  ADVENTURE_START: "adventureStart",
  PAUSE: "pause",
  RESUME: "resume",
  FOOTSTEP: "footstep",
  BLOCKED: "blocked",
  DIALOGUE: "dialogue",
  PIECE_MOVE: "pieceMove",
  MAP_PIECE_HOP: "mapPieceHop",
  MAP_ROOK_SLIDE: "mapRookSlide",
  CAPTURE: "capture",
  CHECK: "check",
  CHECKMATE: "checkmate",
  ITEM_FOUND: "itemFound",
  RECRUITED: "recruited",
  SAVE: "save",
  LOAD: "load",
  ERROR: "error",
});

export function createGameAudioEvents(audioSystem, options = {}) {
  const context = audioSystem?.listener?.context;
  const output = audioSystem?.listener?.getInput?.();

  if (!context || !output) {
    throw new TypeError("O sistema de áudio precisa fornecer um AudioContext e uma saída.");
  }

  let enabled = options.enabled !== false;
  let volume = Math.min(1, Math.max(0, options.volume ?? 0.28));
  let destroyed = false;

  function play(eventName, playOptions = {}) {
    if (destroyed || !enabled) return Promise.resolve(false);

    const preset = GAME_AUDIO_PRESETS[eventName];
    if (!preset) throw new Error(`Evento sonoro desconhecido: ${eventName}`);

    return audioSystem.resumeAudioContext().then(() => {
      if (destroyed || !enabled) return false;

      let offset = 0;
      for (const note of preset) {
        const oscillator = context.createOscillator();
        const envelope = context.createGain();
        const startAt = context.currentTime + offset;
        const duration = note.duration;

        oscillator.type = note.wave;
        oscillator.frequency.setValueAtTime(note.frequency, startAt);
        envelope.gain.setValueAtTime(0.0001, startAt);
        envelope.gain.exponentialRampToValueAtTime(
          Math.max(0.0002, volume * (playOptions.volume ?? 1)),
          startAt + 0.012
        );
        envelope.gain.exponentialRampToValueAtTime(0.0001, startAt + duration);

        oscillator.connect(envelope);
        envelope.connect(output);
        oscillator.start(startAt);
        oscillator.stop(startAt + duration + 0.015);
        oscillator.addEventListener("ended", () => {
          oscillator.disconnect();
          envelope.disconnect();
        }, { once: true });

        offset += duration + 0.025;
      }
      return true;
    }).catch((error) => {
      console.warn("Não foi possível reproduzir o efeito sonoro:", error);
      return false;
    });
  }

  function setEnabled(value) {
    enabled = Boolean(value);
    return enabled;
  }

  function setVolume(value) {
    if (!Number.isFinite(value)) throw new TypeError("O volume precisa ser numérico.");
    volume = Math.min(1, Math.max(0, value));
    return volume;
  }

  function destroy() {
    destroyed = true;
    enabled = false;
  }

  return {
    play,
    setEnabled,
    setVolume,
    destroy,
    getSnapshot: () => ({ enabled, volume, availableEvents: Object.keys(GAME_AUDIO_PRESETS) }),
  };
}
