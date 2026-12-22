// modules/audio/audioPresets.js
// Paletas de notas para efeitos sonoros sintetizados do Chess RPG.
// Cada nota informa frequência em Hz, duração em segundos e forma de onda.

export const GAME_AUDIO_PRESETS = Object.freeze({
  menuClick: [{ frequency: 620, duration: 0.055, wave: "sine" }],
  adventureStart: [
    { frequency: 392, duration: 0.12, wave: "triangle" },
    { frequency: 523.25, duration: 0.12, wave: "triangle" },
    { frequency: 659.25, duration: 0.22, wave: "triangle" },
  ],
  pause: [{ frequency: 440, duration: 0.1, wave: "sine" }, { frequency: 330, duration: 0.12, wave: "sine" }],
  resume: [{ frequency: 330, duration: 0.1, wave: "sine" }, { frequency: 494, duration: 0.13, wave: "sine" }],
  footstep: [{ frequency: 105, duration: 0.045, wave: "triangle" }],
  blocked: [{ frequency: 145, duration: 0.11, wave: "square" }],
  dialogue: [{ frequency: 523.25, duration: 0.09, wave: "sine" }],
  pieceMove: [{ frequency: 294, duration: 0.07, wave: "triangle" }],
  mapPieceHop: [
    { frequency: 185, duration: 0.045, wave: "triangle" },
    { frequency: 330, duration: 0.055, wave: "sine" },
  ],
  mapRookSlide: [
    { frequency: 118, duration: 0.11, wave: "sawtooth" },
    { frequency: 92, duration: 0.13, wave: "sawtooth" },
    { frequency: 68, duration: 0.09, wave: "triangle" },
  ],
  gateOpen: [
    { frequency: 92, duration: 0.16, wave: "square" },
    { frequency: 138, duration: 0.22, wave: "triangle" },
    { frequency: 185, duration: 0.12, wave: "sine" },
  ],
  gateUnlock: [
    { frequency: 440, duration: 0.07, wave: "triangle" },
    { frequency: 330, duration: 0.12, wave: "square" },
    { frequency: 196, duration: 0.2, wave: "sawtooth" },
  ],
  leverActivate: [
    { frequency: 260, duration: 0.045, wave: "square" },
    { frequency: 420, duration: 0.08, wave: "triangle" },
  ],
  capture: [{ frequency: 196, duration: 0.1, wave: "triangle" }, { frequency: 147, duration: 0.13, wave: "sine" }],
  check: [{ frequency: 740, duration: 0.1, wave: "square" }],
  checkmate: [{ frequency: 659.25, duration: 0.12, wave: "triangle" }, { frequency: 523.25, duration: 0.14, wave: "triangle" }, { frequency: 392, duration: 0.28, wave: "triangle" }],
  itemFound: [{ frequency: 587.33, duration: 0.08, wave: "sine" }, { frequency: 783.99, duration: 0.16, wave: "sine" }],
  recruited: [{ frequency: 440, duration: 0.1, wave: "triangle" }, { frequency: 587.33, duration: 0.1, wave: "triangle" }, { frequency: 880, duration: 0.2, wave: "triangle" }],
  save: [{ frequency: 523.25, duration: 0.07, wave: "sine" }, { frequency: 659.25, duration: 0.14, wave: "sine" }],
  load: [{ frequency: 392, duration: 0.1, wave: "sine" }, { frequency: 523.25, duration: 0.16, wave: "sine" }],
  error: [{ frequency: 180, duration: 0.18, wave: "sawtooth" }],
});
