// modules/audio/audioEvents.js
// Reproduz efeitos procedurais para acontecimentos comuns do jogo.
// Não depende de MP3/OGG externos: os tons são sintetizados pela Web Audio API.

import { GAME_AUDIO_PRESETS } from "./audioPresets.js?v=gateSounds01";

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
  GATE_OPEN: "gateOpen",
  GATE_UNLOCK: "gateUnlock",
  LEVER_ACTIVATE: "leverActivate",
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

  const dialogueVoices = [
    { match: ["joker pawn"], min: 520, max: 690, wave: "triangle", duration: 0.042, filter: 2200, vibrato: 8 },
    { match: ["makemake", "magician"], min: 155, max: 220, wave: "sawtooth", duration: 0.048, filter: 1050, vibrato: 2 },
    { match: ["bispo", "bishop"], min: 105, max: 145, wave: "sawtooth", duration: 0.052, filter: 850, vibrato: 2 },
    { match: ["knight", "cavalo"], min: 185, max: 250, wave: "square", duration: 0.046, filter: 1300, vibrato: 3 },
    { match: ["rook", "torre"], min: 68, max: 98, wave: "sawtooth", duration: 0.058, filter: 620, vibrato: 1 },
    { match: ["pawn", "peão"], min: 245, max: 325, wave: "square", duration: 0.043, filter: 1450, vibrato: 2 },
    { match: ["queen", "rainha"], min: 480, max: 610, wave: "triangle", duration: 0.043, filter: 2100, vibrato: 5 },
    { match: ["king", "rei"], min: 125, max: 170, wave: "sawtooth", duration: 0.052, filter: 900, vibrato: 1 },
    { match: ["jester", "bobo"], min: 390, max: 510, wave: "square", duration: 0.043, filter: 1800, vibrato: 6 },
    { match: ["joker"], min: 135, max: 185, wave: "sawtooth", duration: 0.052, filter: 950, vibrato: 2 },
    { match: ["wizard", "mago"], min: 88, max: 125, wave: "sawtooth", duration: 0.06, filter: 700, vibrato: 1 },
  ];

  function playVoice(speaker, character = "") {
    if (destroyed || !enabled || !character || character.toLocaleLowerCase() === character.toLocaleUpperCase()) return false;
    const normalized = String(speaker ?? "").trim().toLocaleLowerCase("pt-BR");
    const profile = dialogueVoices.find((voice) =>
      voice.match.some((name) => normalized.includes(name))
    ) ?? dialogueVoices.find((voice) => voice.match.includes("pawn"));
    if (!profile) return false;

    const synthesize = () => {
      if (destroyed || !enabled) return false;
      const startAt = context.currentTime;
      const oscillator = context.createOscillator();
      const envelope = context.createGain();
      const filter = context.createBiquadFilter();
      const seed = (character.codePointAt(0) ?? 65) + Math.floor(Math.random() * 31);
      const variation = 0.88 + (seed % 25) / 100;
      const frequency = profile.min + (seed % 17) / 16 * (profile.max - profile.min);

      oscillator.type = profile.wave;
      oscillator.frequency.setValueAtTime(frequency * variation, startAt);
      oscillator.frequency.linearRampToValueAtTime(
        frequency * variation * (1 + profile.vibrato / 100),
        startAt + profile.duration * 0.55
      );
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(profile.filter, startAt);
      envelope.gain.setValueAtTime(0.0001, startAt);
      envelope.gain.exponentialRampToValueAtTime(Math.max(0.0002, volume * 0.52), startAt + 0.008);
      envelope.gain.exponentialRampToValueAtTime(0.0001, startAt + profile.duration);

      oscillator.connect(filter);
      filter.connect(envelope);
      envelope.connect(output);
      oscillator.start(startAt);
      oscillator.stop(startAt + profile.duration + 0.008);
      oscillator.addEventListener("ended", () => {
        oscillator.disconnect();
        filter.disconnect();
        envelope.disconnect();
      }, { once: true });
      return true;
    };

    if (context.state === "suspended") {
      context.resume().then(synthesize).catch(() => false);
      return true;
    }
    return synthesize();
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
    playVoice,
    setEnabled,
    setVolume,
    destroy,
    getSnapshot: () => ({ enabled, volume, availableEvents: Object.keys(GAME_AUDIO_PRESETS) }),
  };
}
