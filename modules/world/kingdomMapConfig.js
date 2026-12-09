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
    Object.freeze({ a: "x8", b: "v7" }),
  ]),
  knownMovablePieces: Object.freeze(["y18", "r14", "f23", "}23"]),
  mobileKnightRegion: Object.freeze({
    color: "black",
    type: "N",
    columns: Object.freeze(["e", "f", "g", "h", "i", "j"]),
    rows: Object.freeze([20, 21, 22, 23, 24]),
    maximumPieces: 2,
    flipEasterEggChance: 0.1,
  }),
  battleAreas: Object.freeze({
    source: "cell.attackColor",
    preserveTerrain: true,
    includeDecorativeAndBlockedCells: true,
  }),
});

const COLUMN_ALPHABET = "abcdefghijklmnopqrstuvwxyz{|}~";

export function parseKingdomCoordinate(value, rows = KINGDOM_MAP_CONFIG.expectedSize.rows) {
  const match = String(value ?? "").trim().toLowerCase().match(/^([a-z{|}~])(\d+)$/);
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
