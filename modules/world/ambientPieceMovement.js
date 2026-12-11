/**
 * Chess RPG — Ambient Map Piece Movement
 *
 * Peças neutras/inimigas fazem pequenas patrulhas no mapa em intervalos
 * individuais de 10 a 20 segundos. Peças de história ficam estacionárias.
 */

import {
  getTileKey,
  isTileAvailable,
  reserveTileMove,
  completeTileMove,
  cancelTileMove,
  teleportTileOccupant,
} from "./tileOccupancy.js";
import { parseKingdomCoordinate, formatKingdomCoordinate, getPairedDoorExit } from "./kingdomMapConfig.js";

export const STATIONARY_MAP_PIECES = Object.freeze([
  // Bispo preto que guarda a passagem da chave.
  "x9",
  // Grupo de peões brancos que protege o baú do tesouro em b6.
  "a6", "c6", "d6",
  "a7", "b7", "c7",
  "a8", "b8",
  "a9", "c9",
]);

const sessions = new WeakSet();
const DIRECTIONS = Object.freeze([
  [1, 0], [-1, 0], [0, 1], [0, -1],
  [1, 1], [1, -1], [-1, 1], [-1, -1],
]);

function randomInterval(random) {
  return 10 + random() * 10;
}

function coordinateAt(column, row, board) {
  return formatKingdomCoordinate(column, row, board.rows);
}

function isDestinationAvailable(session, piece, coordinate) {
  if (!coordinate || !session.board.isWalkable(coordinate)) return false;
  if (session.board.isSquareOccupiedByPiece(coordinate)) return false;
  const position = session.board.getWorldPosition(coordinate);
  const key = position && getTileKey(session.tileOccupancy, position);
  if (!key || !isTileAvailable(session.tileOccupancy, piece.id, key)) return false;

  const cell = session.board.getCell(coordinate);
  if (cell?.decor === "gateOpen") {
    const exitCoordinate = getPairedDoorExit(coordinate, session.board.rows);
    if (!exitCoordinate || !session.board.isWalkable(exitCoordinate) ||
        session.board.isSquareOccupiedByPiece(exitCoordinate)) return false;
    const exitPosition = session.board.getWorldPosition(exitCoordinate);
    const exitKey = exitPosition && getTileKey(session.tileOccupancy, exitPosition);
    if (!exitKey || !isTileAvailable(session.tileOccupancy, piece.id, exitKey)) return false;
  }
  return true;
}

function getCandidateDestinations(session, piece) {
  const board = session.board;
  const current = parseKingdomCoordinate(piece.coordinate, board.rows);
  if (!current) return [];
  const candidates = new Map();
  const add = (column, row) => {
    const coordinate = coordinateAt(column, row, board);
    if (!coordinate || coordinate === piece.coordinate ||
        candidates.has(coordinate) || !isDestinationAvailable(session, piece, coordinate)) return;
    candidates.set(coordinate, coordinate);
  };

  if (piece.type === "N") {
    for (const [dc, dr] of [
      [1, 2], [2, 1], [-1, 2], [-2, 1],
      [1, -2], [2, -1], [-1, -2], [-2, -1],
    ]) add(current.column + dc, current.row + dr);
    return [...candidates.values()];
  }

  if (piece.type === "P" || piece.type === "K") {
    const directions = piece.type === "P" ? DIRECTIONS : DIRECTIONS;
    for (const [dc, dr] of directions) add(current.column + dc, current.row + dr);
    return [...candidates.values()];
  }

  const rays = piece.type === "R"
    ? DIRECTIONS.slice(0, 4)
    : piece.type === "B"
      ? DIRECTIONS.slice(4)
      : DIRECTIONS;

  for (const [dc, dr] of rays) {
    for (let distance = 1; distance < 8; distance += 1) {
      const column = current.column + dc * distance;
      const row = current.row + dr * distance;
      const coordinate = coordinateAt(column, row, board);
      if (!coordinate) break;
      if (!isDestinationAvailable(session, piece, coordinate)) break;
      add(column, row);
      // Portais são uma transição especial; não se pode continuar a linha
      // geométrica através do mapa como se fosse uma casa comum.
      if (board.getCell(coordinate)?.decor === "gateOpen") break;
    }
  }
  return [...candidates.values()];
}

function startMove(session, piece, destinationCoordinate) {
  const board = session.board;
  const destination = board.getWorldPosition(destinationCoordinate, piece.model.position.y);
  const destinationKey = destination && getTileKey(session.tileOccupancy, destination);
  if (!destinationKey || !reserveTileMove(session.tileOccupancy, piece.id, destinationKey)) return false;

  const start = piece.model.position.clone();
  const distance = Math.hypot(destination.x - start.x, destination.z - start.z);
  piece.ambientMove = {
    start,
    destination,
    destinationCoordinate,
    elapsed: 0,
    duration: Math.max(0.18, distance / session.options.moveSpeed),
    fromCoordinate: piece.coordinate,
  };
  return true;
}

function finishMove(session, piece, move) {
  const board = session.board;
  piece.model.position.set(move.destination.x, move.destination.y, move.destination.z);
  completeTileMove(session.tileOccupancy, piece.id);

  let finalCoordinate = move.destinationCoordinate;
  if (board.getCell(finalCoordinate)?.decor === "gateOpen") {
    const exitCoordinate = getPairedDoorExit(finalCoordinate, board.rows);
    const exitPosition = exitCoordinate && board.getWorldPosition(exitCoordinate, move.destination.y);
    const exitKey = exitPosition && getTileKey(session.tileOccupancy, exitPosition);
    if (exitCoordinate && exitPosition && exitKey &&
        board.isWalkable(exitCoordinate) &&
        !board.isSquareOccupiedByPiece(exitCoordinate) &&
        teleportTileOccupant(session.tileOccupancy, piece.id, exitKey)) {
      piece.model.position.set(exitPosition.x, exitPosition.y, exitPosition.z);
      finalCoordinate = exitCoordinate;
    } else {
      // A reserva da casa de origem precisa ser restaurada se a saída do
      // portal ficar indisponível no último instante.
      const originKey = getTileKey(session.tileOccupancy, move.start);
      if (originKey) teleportTileOccupant(session.tileOccupancy, piece.id, originKey);
      piece.model.position.copy(move.start);
      piece.coordinate = move.fromCoordinate;
      piece.model.userData.coordinate = move.fromCoordinate;
      piece.model.userData.ambientMoving = false;
      piece.ambientMove = null;
      return false;
    }
  }

  piece.coordinate = finalCoordinate;
  piece.model.userData.coordinate = finalCoordinate;
  piece.model.userData.ambientMoving = false;
  piece.ambientMove = null;
  return true;
}

export function createAmbientPieceMovement(board, tileOccupancy, options = {}) {
  if (!board?.pieces || !tileOccupancy) {
    throw new TypeError("O movimento ambiente precisa do mapa e do registro de ocupação.");
  }
  const session = {
    board,
    tileOccupancy,
    random: options.random ?? Math.random,
    options: {
      moveSpeed: options.moveSpeed ?? 3.2,
      minInterval: 10,
      maxInterval: 20,
    },
    timers: new Map(),
    status: "active",
  };
  for (const piece of board.pieces) {
    if (!piece.model || STATIONARY_MAP_PIECES.includes(piece.coordinate)) continue;
    session.timers.set(piece.id, randomInterval(session.random));
  }
  sessions.add(session);
  return session;
}

/** Atualiza uma peça por vez; cada movimento termina antes de outro ser iniciado. */
export function updateAmbientPieceMovement(session, deltaTime, options = {}) {
  if (!session || !sessions.has(session) || session.status !== "active") return 0;
  if (!Number.isFinite(deltaTime) || deltaTime < 0) {
    throw new RangeError("deltaTime precisa ser positivo ou zero.");
  }
  if (options.paused) return 0;

  const dt = Math.min(deltaTime, 0.1);
  let activeMoves = 0;
  for (const piece of session.board.pieces) {
    if (!piece.model || !piece.model.parent || !piece.model.visible ||
        STATIONARY_MAP_PIECES.includes(piece.coordinate)) continue;

    if (piece.ambientMove) {
      const move = piece.ambientMove;
      move.elapsed = Math.min(move.duration, move.elapsed + dt);
      const progress = move.duration > 0 ? move.elapsed / move.duration : 1;
      const eased = progress * progress * (3 - 2 * progress);
      const jump = Math.sin(progress * Math.PI) * 0.38;
      piece.model.position.x = move.start.x + (move.destination.x - move.start.x) * eased;
      piece.model.position.z = move.start.z + (move.destination.z - move.start.z) * eased;
      piece.model.position.y = move.start.y + jump;
      const dx = move.destination.x - move.start.x;
      const dz = move.destination.z - move.start.z;
      if (piece.model.rotation && Math.abs(dx) + Math.abs(dz) > 0.001) {
        piece.model.rotation.y = Math.atan2(dx, dz);
      }
      if (progress >= 1) finishMove(session, piece, move);
      else activeMoves += 1;
      continue;
    }

    const remaining = session.timers.get(piece.id) ?? randomInterval(session.random);
    const next = remaining - dt;
    if (next > 0) {
      session.timers.set(piece.id, next);
      continue;
    }

    const destinations = getCandidateDestinations(session, piece);
    if (destinations.length) {
      const destination = destinations[Math.floor(session.random() * destinations.length)];
      startMove(session, piece, destination);
      if (piece.ambientMove) {
        piece.model.userData.ambientMoving = true;
        activeMoves += 1;
      }
    }
    // Novo intervalo independente para cada peça, mesmo se não houver casa livre.
    session.timers.set(piece.id, randomInterval(session.random));
  }
  return activeMoves;
}

export function stopAmbientPieceMovement(session) {
  if (!session || !sessions.has(session) || session.status !== "active") return false;
  for (const piece of session.board.pieces) {
    if (!piece.ambientMove) continue;
    piece.model.position.copy(piece.ambientMove.start);
    cancelTileMove(session.tileOccupancy, piece.id);
    piece.ambientMove = null;
  }
  session.status = "stopped";
  sessions.delete(session);
  return true;
}
