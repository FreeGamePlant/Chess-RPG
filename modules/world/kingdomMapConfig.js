/**
 * Chess RPG — configuração do primeiro mapa do Reino do Xadrez.
 *
 * Coordenadas seguem o FGP Chess Map Builder:
 * colunas a-z, depois { | } ~; linhas numeradas de baixo para cima.
 * A origem visual do JSON fica no canto superior esquerdo.
 */

export const KINGDOM_MAP_CONFIG = Object.freeze({
  id: "kingdom-of-chess-initial",
  expectedSize: Object.freeze({ columns: 32, rows: 24 }),
  simulation: Object.freeze({
    activeCellCount: 256,
    windowColumns: 16,
    windowRows: 16,
    movementTriggerChance: 0.5,
  }),
  chests: Object.freeze({
    "b6": Object.freeze({
      id: "treasure-chest-b6",
      reward: Object.freeze({ item: "GCC", min: 200, max: 300 }),
      requiresGuardiansCleared: true,
      loreId: "pawn-gang-treasure-guards",
    }),
    "t8": Object.freeze({
      id: "key-chest-t8",
      reward: Object.freeze({ item: "kingdom-key", quantity: 1 }),
      requiresGuardiansCleared: false,
      loreId: "locked-gate-key",
    }),
  }),
  lockedDoors: Object.freeze({
    "~6": Object.freeze({
      id: "locked-door-tilde-6",
      requiredItem: "kingdom-key",
    }),
  }),
  doorPairs: Object.freeze([
    Object.freeze({ a: "u19", b: "w19" }),
    Object.freeze({ a: "y16", b: "y13" }),
    Object.freeze({ a: "{10", b: "}10" }),
    // A saída natural de x8 cairia em u6 (lago); use u7, a casa livre ao lado.
    Object.freeze({ a: "x8", b: "v7", exitA: "u7", exitB: "y9" }),
  ]),
  knownMovablePieces: Object.freeze(["y18", "r14", "f20", "i23", "f23", "}23"]),
  movementEnabledByDefault: false,
  pieceMovementRules: Object.freeze({
    P: Object.freeze({ directions: "all-eight-neighbors", jump: false }),
    N: Object.freeze({ directions: "chess-knight-L", jump: true, flipEasterEggChance: 0.1 }),
    R: Object.freeze({ directions: "orthogonal", jump: false }),
    B: Object.freeze({ directions: "diagonal", jump: false }),
    Q: Object.freeze({ directions: "orthogonal-and-diagonal", jump: false }),
    K: Object.freeze({ directions: "one-square-all-directions", jump: false }),
  }),
  mapData: Object.freeze({
    path: "assets/maps/kingdom-of-chess.json",
    formatVersion: 1,
    columns: 32,
    rows: 24,
    cellCount: 768,
  }),
  battleAreas: Object.freeze({
    source: "colored-map-overlay-image",
    preserveTerrain: true,
    includeDecorativeAndBlockedCells: true,
    note: "The uploaded JSON v1 has no attack/attackColor fields; color regions are shown by the supplied overlay image.",
  }),
});

const COLUMN_ALPHABET = "abcdefghijklmnopqrstuvwxyz{|}~[]";

export function parseKingdomCoordinate(value, rows = KINGDOM_MAP_CONFIG.expectedSize.rows) {
  const match = String(value ?? "").trim().toLowerCase().match(/^([a-z{|}~\[\]])(\d+)$/);
  if (!match) return null;

  const column = COLUMN_ALPHABET.indexOf(match[1]);
  const rank = Number(match[2]);
  if (column < 0 || !Number.isInteger(rank) || rank < 1 || rank > rows) return null;

  return { column, row: rows - rank, rank, file: match[1] };
}

export function formatKingdomCoordinate(column, row, rows = KINGDOM_MAP_CONFIG.expectedSize.rows) {
  if (!Number.isInteger(column) || column < 0 || column >= COLUMN_ALPHABET.length) return null;
  if (!Number.isInteger(row) || row < 0 || row >= rows) return null;
  return `${COLUMN_ALPHABET[column]}${rows - row}`;
}

/**
 * Entrar em uma porta leva uma casa além da porta de saída,
 * na direção do deslocamento entre as duas portas conectadas.
 */
export function getDoorExitCoordinate(enteredCoordinate, pair, rows = KINGDOM_MAP_CONFIG.expectedSize.rows) {
  const entered = String(enteredCoordinate).toLowerCase();
  const first = parseKingdomCoordinate(pair.a, rows);
  const second = parseKingdomCoordinate(pair.b, rows);
  if (!first || !second) return null;

  let source;
  let destination;
  if (entered === pair.a.toLowerCase()) {
    source = first;
    destination = second;
  } else if (entered === pair.b.toLowerCase()) {
    source = second;
    destination = first;
  } else {
    return null;
  }

  const explicitExit = entered === pair.a.toLowerCase() ? pair.exitA : pair.exitB;
  if (explicitExit && parseKingdomCoordinate(explicitExit, rows)) return explicitExit;

  const columnDirection = Math.sign(destination.column - source.column);
  const rowDirection = Math.sign(destination.row - source.row);
  return formatKingdomCoordinate(
    destination.column + columnDirection,
    destination.row + rowDirection,
    rows
  );
}

export function getPairedDoorExit(enteredCoordinate, rows = KINGDOM_MAP_CONFIG.expectedSize.rows) {
  for (const pair of KINGDOM_MAP_CONFIG.doorPairs) {
    const exit = getDoorExitCoordinate(enteredCoordinate, pair, rows);
    if (exit) return exit;
  }
  return null;
}

export function rollTreasureGCC(random = Math.random) {
  return 200 + Math.floor(random() * 101);
}

export function isInsideSimulationWindow(player, candidate, windowSize = KINGDOM_MAP_CONFIG.simulation) {
  const playerCell = typeof player === "string" ? parseKingdomCoordinate(player) : player;
  const candidateCell = typeof candidate === "string" ? parseKingdomCoordinate(candidate) : candidate;
  if (!playerCell || !candidateCell) return false;

  const minColumn = playerCell.column - Math.floor((windowSize.windowColumns - 1) / 2);
  const minRow = playerCell.row - Math.floor((windowSize.windowRows - 1) / 2);
  return (
    candidateCell.column >= minColumn &&
    candidateCell.column < minColumn + windowSize.windowColumns &&
    candidateCell.row >= minRow &&
    candidateCell.row < minRow + windowSize.windowRows
  );
}
