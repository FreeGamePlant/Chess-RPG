/**
 * Chess RPG — Simulação local do mapa.
 * A simulação é acionada após cada passo concluído pelo protagonista.
 */

import {
  KINGDOM_MAP_CONFIG,
  parseKingdomCoordinate,
  formatKingdomCoordinate,
  isInsideSimulationWindow,
} from "./kingdomMapConfig.js";

const sessions = new WeakSet();

const KING_MOVES = Object.freeze([
  [-1,-1], [0,-1], [1,-1], [-1,0], [1,0], [-1,1], [0,1], [1,1],
]);
const KNIGHT_MOVES = Object.freeze([
  [-2,-1], [-2,1], [-1,-2], [-1,2], [1,-2], [1,2], [2,-1], [2,1],
]);

function assertSession(session) {
  if (!session || !sessions.has(session) || session.status !== "active") {
    throw new TypeError("Sessão de simulação inválida.");
  }
}

export function createWorldSimulation({ mapData, playerCoordinate, movableCoordinates = KINGDOM_MAP_CONFIG.knownMovablePieces, random = Math.random, onPieceMove = () => {} }) {
  if (!mapData?.cells || !Number.isInteger(mapData.cols) || !Number.isInteger(mapData.rows)) {
    throw new TypeError("Dados do mapa inválidos.");
  }
  if (typeof random !== "function" || typeof onPieceMove !== "function") {
    throw new TypeError("random e onPieceMove precisam ser funções.");
  }
  const session = {
    mapData, playerCoordinate, random, onPieceMove,
    movable: new Set(movableCoordinates),
    occupancy: new Map(),
    lastMoves: [],
    status: "active",
    movesTriggered: 0,
  };
  for (let row = 0; row < mapData.rows; row += 1) {
    for (let column = 0; column < mapData.cols; column += 1) {
      const cell = mapData.cells[row * mapData.cols + column];
      if (!cell?.piece) continue;
      const coordinate = formatKingdomCoordinate(column, row, mapData.rows);
      session.occupancy.set(coordinate, {
        column, row, coordinate,
        type: cell.piece.type,
        color: cell.piece.color,
        movable: session.movable.has(coordinate),
      });
    }
  }
  sessions.add(session);
  return session;
}

function getCell(session, coordinate) {
  const parsed = parseKingdomCoordinate(coordinate, session.mapData.rows);
  if (!parsed || parsed.column >= session.mapData.cols) return null;
  return session.mapData.cells[parsed.row * session.mapData.cols + parsed.column] ?? null;
}

function canMoveTo(session, coordinate, movingPiece) {
  const cell = getCell(session, coordinate);
  if (!cell || !cell.base || cell.decor) return false;
  if (session.occupancy.has(coordinate)) return false;
  return true;
}

function getCandidateMoves(session, piece) {
  const cell = getCell(session, piece.coordinate);
  const type = piece.type ?? cell?.piece?.type;
  const deltas = type === "N" ? KNIGHT_MOVES : KING_MOVES;
  return deltas
    .map(([dc, dr]) => formatKingdomCoordinate(piece.column + dc, piece.row + dr, session.mapData.rows))
    .filter(Boolean)
    .filter((coordinate) => isInsideSimulationWindow(session.playerCoordinate, coordinate))
    .filter((coordinate) => canMoveTo(session, coordinate, piece));
}

export function onPlayerMapStep(session, playerCoordinate) {
  assertSession(session);
  session.playerCoordinate = playerCoordinate;
  session.movesTriggered += 1;
  session.lastMoves = [];
  if (session.random() >= KINGDOM_MAP_CONFIG.simulation.movementTriggerChance) {
    return { triggered: false, moved: [] };
  }

  const candidates = [...session.movable]
    .map((coordinate) => session.occupancy.get(coordinate))
    .filter((piece) => piece && isInsideSimulationWindow(playerCoordinate, piece.coordinate));
  if (!candidates.length) return { triggered: true, moved: [] };

  const selected = candidates[Math.floor(session.random() * candidates.length)];
  const destinations = getCandidateMoves(session, selected);
  if (!destinations.length) return { triggered: true, moved: [] };

  const destination = destinations[Math.floor(session.random() * destinations.length)];
  session.occupancy.delete(selected.coordinate);
  const parsed = parseKingdomCoordinate(destination, session.mapData.rows);
  const next = { ...parsed, coordinate: destination, type: selected.type, color: selected.color };
  session.occupancy.set(destination, next);
  session.movable.delete(selected.coordinate);
  session.movable.add(destination);
  const move = {
    from: selected.coordinate,
    to: destination,
    type: selected.type,
    color: selected.color,
    jump: selected.type === "N",
    flip: selected.type === "N" && session.random() < 0.1,
  };
  session.lastMoves.push(move);
  session.onPieceMove(move);
  return { triggered: true, moved: [move] };
}

export function getWorldSimulationSnapshot(session) {
  assertSession(session);
  return {
    playerCoordinate: session.playerCoordinate,
    activePieceCoordinates: [...session.occupancy.keys()],
    movablePieceCoordinates: [...session.movable],
    movesTriggered: session.movesTriggered,
    lastMoves: session.lastMoves.map((move) => ({ ...move })),
  };
}

export function destroyWorldSimulation(session) {
  assertSession(session);
  session.status = "disposed";
  session.occupancy.clear();
  sessions.delete(session);
  return true;
}
