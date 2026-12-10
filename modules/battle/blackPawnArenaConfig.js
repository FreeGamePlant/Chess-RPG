// Arena da interação do Peão Preto em r14.
// Coordenadas extraídas das 25 células com attack=true no mapa FGP enviado.
// O conversor do Reino usa ranks invertidos: índices JSON das linhas 8..12
// correspondem às coordenadas p16..t12.
export const BLACK_PAWN_ARENA = Object.freeze({
  id: "black-pawn-r14-arena",
  sourceCoordinate: "r14",
  columns: 5,
  rows: 5,
  squares: Object.freeze([
    "p16", "q16", "r16", "s16", "t16",
    "p15", "q15", "r15", "s15", "t15",
    "p14", "q14", "r14", "s14", "t14",
    "p13", "q13", "r13", "s13", "t13",
    "p12", "q12", "r12", "s12", "t12",
  ]),
  voidBackground: 0x000000,
  voidTexture: "solid-black",
  overheadLight: Object.freeze({
    color: 0xffd36a,
    intensity: 1.15,
    position: Object.freeze({ x: 0, y: 12, z: 0 }),
    castShadow: true,
    soft: true,
  }),
  camera: Object.freeze({
    mode: "fixed-top-down",
    controlsEnabled: false,
  }),
  turnBased: true,
  durationSeconds: 180,
});

export function validateBlackPawnArenaConfig(config = BLACK_PAWN_ARENA) {
  if (config.columns * config.rows !== config.squares.length) {
    throw new Error("A arena do Peão Preto precisa ter uma lista completa de casas.");
  }
  if (new Set(config.squares).size !== config.squares.length) {
    throw new Error("A arena do Peão Preto contém coordenadas duplicadas.");
  }
  if (!config.squares.includes(config.sourceCoordinate)) {
    throw new Error("A casa do Peão Preto precisa pertencer à área de ataque.");
  }
  return true;
}
