/**
 * Chess RPG — Ambient Map Piece Movement
 *
 * Peças neutras/inimigas fazem pequenas patrulhas em intervalos individuais.
 * Peão Preto A patrulha uma área 5x5; Bispo A e Peão B compartilham uma área 4x4.
 * O Bispo só começa a patrulhar depois de ser libertado; aliados não patrulham.
 */

import {
  getTileKey,
  isTileAvailable,
  reserveTileMove,
  completeTileMove,
  cancelTileMove,
  teleportTileOccupant,
} from "./tileOccupancy.js";
import { parseKingdomCoordinate, formatKingdomCoordinate, AI_RESERVED_COORDINATES } from "./kingdomMapConfig.js";

function getBoardDoorExit(board, coordinate) {
  const pair = board?.resources?.doorPairs?.find((entry) => entry.a === coordinate || entry.b === coordinate);
  if (!pair) return null;
  return pair.a === coordinate ? (pair.exitA ?? pair.b) : (pair.exitB ?? pair.a);
}

export const STATIONARY_MAP_PIECES = Object.freeze([
  // Bispo preto que guarda a passagem da chave.
  "x9",
  // Torre Preta A (identidade e casa de origem); não deve patrulhar.
  "~7",
  // Torre Preta Chefe do encerramento do Ato 1; permanece imóvel em w3.
  "w3",
  // Grupo de peões brancos que protege o baú do tesouro em b6.
  "a6", "c6", "d6", "b10",
  "a7", "b7", "c7",
  "a8", "b8",
  "a9", "c9",
]);

const sessions = new WeakSet();
const PAWN_A_PATROL_ID = "map-piece-r14";
const BISHOP_PATROL_IDS = new Set(["map-piece-x9", "map-piece-y10"]);

function getPatrolBounds(session, piece) {
  const board = session.board;
  if (piece.id === PAWN_A_PATROL_ID) {
    const center = parseKingdomCoordinate("r14", board.rows);
    return center ? {
      minColumn: center.column - 2, maxColumn: center.column + 2,
      minRow: center.row - 2, maxRow: center.row + 2,
    } : null;
  }
  if (BISHOP_PATROL_IDS.has(piece.id)) {
    // A área 4x4 é compartilhada pelo Bispo Preto A (x9) e pelo Peão Preto B (y10).
    const anchors = ["x9", "y10"].map((coordinate) =>
      parseKingdomCoordinate(coordinate, board.rows)
    ).filter(Boolean);
    if (anchors.length !== 2) return null;
    const minColumn = Math.min(...anchors.map((point) => point.column)) - 1;
    const minRow = Math.min(...anchors.map((point) => point.row)) - 1;
    return {
      minColumn, maxColumn: minColumn + 3,
      minRow, maxRow: minRow + 3,
    };
  }
  return null;
}

function isInsidePatrolBounds(session, piece, coordinate) {
  const bounds = getPatrolBounds(session, piece);
  if (!bounds) return true;
  const point = parseKingdomCoordinate(coordinate, session.board.rows);
  return Boolean(point &&
    point.column >= bounds.minColumn && point.column <= bounds.maxColumn &&
    point.row >= bounds.minRow && point.row <= bounds.maxRow);
}

const DIRECTIONS = Object.freeze([
  [1, 0], [-1, 0], [0, 1], [0, -1],
  [1, 1], [1, -1], [-1, 1], [-1, -1],
]);

const ACT_TWO_MOVING_COORDINATES = new Set(["y18", "|8", "y2"]);
function isActTwoMap(board) { return board?.mapData?.mapId === "the-gloomy-fog-act-2"; }
function isAllowedActTwoMover(piece) {
  const originalId = String(piece?.id ?? "");
  return ACT_TWO_MOVING_COORDINATES.has(piece?.coordinate ?? piece?.model?.userData?.coordinate) ||
    [...ACT_TWO_MOVING_COORDINATES].some((coordinate) => originalId === `map-piece-${coordinate}`);
}
function isStationaryMapPiece(piece) {
  return piece?.id === "map-piece-~7" || STATIONARY_MAP_PIECES.includes(piece?.coordinate);
}

function randomInterval(random) {
  return 10 + random() * 10;
}

function coordinateAt(column, row, board) {
  return formatKingdomCoordinate(column, row, board.rows);
}

function getLastDoorTraversal(piece) {
  return piece?.lastDoorTraversal ?? piece?.model?.userData?.lastDoorTraversal ?? null;
}

function setLastDoorTraversal(piece, traversal) {
  piece.lastDoorTraversal = traversal;
  if (piece.model?.userData) piece.model.userData.lastDoorTraversal = traversal;
}

function isDestinationAvailable(session, piece, coordinate) {
  if (!coordinate || AI_RESERVED_COORDINATES.includes(coordinate) ||
      !session.board.isWalkable(coordinate)) return false;
  if (session.board.isSquareOccupiedByPiece(coordinate)) return false;
  const position = session.board.getWorldPosition(coordinate);
  const key = position && getTileKey(session.tileOccupancy, position);
  if (!key || !isTileAvailable(session.tileOccupancy, piece.id, key)) return false;

  const cell = session.board.getCell(coordinate);
  if (cell?.decor === "gateOpen" && getBoardDoorExit(session.board, coordinate)) {
    const exitCoordinate = getBoardDoorExit(session.board, coordinate);
    if (!exitCoordinate || AI_RESERVED_COORDINATES.includes(exitCoordinate) ||
        !session.board.isWalkable(exitCoordinate) ||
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
  const bishopReleased = piece.type === "B" && piece.model?.userData?.ambientMovementEnabled === true;
  if (!current || !["P", "N", "R"].includes(piece.type) && !bishopReleased) return [];
  const candidates = new Map();
  const add = (column, row) => {
    const coordinate = coordinateAt(column, row, board);
    if (!coordinate || coordinate === piece.coordinate ||
        candidates.has(coordinate) || !isInsidePatrolBounds(session, piece, coordinate) ||
        !isDestinationAvailable(session, piece, coordinate)) return;
    // Depois de atravessar um portal, o Bispo não pode escolher imediatamente
    // a porta de retorno: isso fazia a IA entrar e sair em um loop.
    const lastDoorTraversal = getLastDoorTraversal(piece);
    if (piece.type === "B" && lastDoorTraversal?.stepsRemaining > 0 &&
        (coordinate === lastDoorTraversal.entryCoordinate ||
         coordinate === lastDoorTraversal.exitCoordinate)) return;
    candidates.set(coordinate, coordinate);
  };

  if (piece.type === "N") {
    for (const [dc, dr] of [
      [1, 2], [2, 1], [-1, 2], [-2, 1],
      [1, -2], [2, -1], [-1, -2], [-2, -1],
    ]) add(current.column + dc, current.row + dr);
    return [...candidates.values()];
  }

  if (piece.type === "P") {
    for (const [dc, dr] of DIRECTIONS) add(current.column + dc, current.row + dr);
    return [...candidates.values()];
  }

  const rays = piece.type === "B" ? DIRECTIONS.slice(4, 8)
    : DIRECTIONS.slice(0, 4);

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

function chooseDestination(session, piece, destinations) {
  if (!destinations.length) return null;
  if (piece.type !== "R" && piece.type !== "B") return destinations[Math.floor(session.random() * destinations.length)];
  const current = parseKingdomCoordinate(piece.coordinate, session.board.rows);
  if (!current) return null;
  const directions = new Map();
  for (const coordinate of destinations) {
    const target = parseKingdomCoordinate(coordinate, session.board.rows);
    if (!target) continue;
    const key = `${Math.sign(target.column - current.column)},${Math.sign(target.row - current.row)}`;
    if (!directions.has(key)) directions.set(key, []);
    directions.get(key).push({ coordinate, distance: Math.max(Math.abs(target.column - current.column), Math.abs(target.row - current.row)) });
  }
  const choices = [...directions.values()];
  if (!choices.length) return null;
  const direction = choices[Math.floor(session.random() * choices.length)];
  direction.sort((a, b) => a.distance - b.distance);
  const distance = 1 + Math.floor(session.random() * direction.length);
  return direction.find((entry) => entry.distance === distance)?.coordinate ?? null;
}

function startMove(session, piece, destinationCoordinate) {
  const board = session.board;
  const destination = board.getWorldPosition(destinationCoordinate);
  const destinationKey = destination && getTileKey(session.tileOccupancy, destination);
  if (!destinationKey || !reserveTileMove(session.tileOccupancy, piece.id, destinationKey)) return false;

  // Reancora a peça à altura real da casa antes de iniciar outro movimento.
  const groundedStart = board.getWorldPosition(piece.coordinate);
  if (groundedStart) piece.model.position.y = groundedStart.y;
  const start = piece.model.position.clone();
  const distance = Math.hypot(destination.x - start.x, destination.z - start.z);
  const isKnight = piece.type === "N";
  const isRook = piece.type === "R";
  const isSlidingPiece = isRook || piece.type === "B";
  const somersault = isKnight && session.random() < 0.1;
  piece.ambientMove = {
    start, destination, destinationCoordinate, elapsed: 0,
    duration: Math.max(0.18, distance / (isKnight ? session.options.knightSpeed : session.options.moveSpeed)),
    fromCoordinate: piece.coordinate,
    jumpHeight: isSlidingPiece ? 0 : isKnight ? session.options.knightJumpHeight : session.options.pawnJumpHeight,
    somersault,
    originalRotationX: piece.model.rotation?.x ?? 0,
  };
  session.playSound?.(isSlidingPiece ? "mapRookSlide" : "mapPieceHop", { volume: isKnight ? 1 : 0.72 });
  return true;
}

function finishMove(session, piece, move) {
  const board = session.board;
  piece.model.position.set(move.destination.x, move.destination.y, move.destination.z);
  if (piece.model.rotation && move.somersault) piece.model.rotation.x = move.originalRotationX;
  const completed = completeTileMove(session.tileOccupancy, piece.id);
  if (!completed) {
    // A reserva pode ter sido invalidada por uma troca de estado no mesmo frame.
    // Nunca deixe o modelo avançar enquanto o registro continua na casa anterior.
    cancelTileMove(session.tileOccupancy, piece.id);
    const originKey = getTileKey(session.tileOccupancy, move.start);
    if (originKey) teleportTileOccupant(session.tileOccupancy, piece.id, originKey);
    piece.model.position.copy(move.start);
    if (piece.model.rotation && move.somersault) piece.model.rotation.x = move.originalRotationX;
    piece.coordinate = move.fromCoordinate;
    piece.model.userData.coordinate = move.fromCoordinate;
    piece.model.userData.ambientMoving = false;
    piece.ambientMove = null;
    return false;
  }

  let finalCoordinate = move.destinationCoordinate;
  if (board.getCell(finalCoordinate)?.decor === "gateOpen" && getBoardDoorExit(board, finalCoordinate)) {
    const exitCoordinate = getBoardDoorExit(board, finalCoordinate);
    const exitPosition = exitCoordinate && board.getWorldPosition(exitCoordinate, move.destination.y);
    const exitKey = exitPosition && getTileKey(session.tileOccupancy, exitPosition);
    if (exitCoordinate && exitPosition && exitKey &&
        board.isWalkable(exitCoordinate) &&
        !board.isSquareOccupiedByPiece(exitCoordinate) &&
        teleportTileOccupant(session.tileOccupancy, piece.id, exitKey)) {
      piece.model.position.set(exitPosition.x, exitPosition.y, exitPosition.z);
      if (piece.type === "B") {
        setLastDoorTraversal(piece, {
          entryCoordinate: move.destinationCoordinate,
          exitCoordinate,
          stepsRemaining: 2,
        });
      }
      finalCoordinate = exitCoordinate;
    } else {
      // A reserva da casa de origem precisa ser restaurada se a saída do
      // portal ficar indisponível no último instante.
      const originKey = getTileKey(session.tileOccupancy, move.start);
      if (originKey) teleportTileOccupant(session.tileOccupancy, piece.id, originKey);
      piece.model.position.copy(move.start);
      if (piece.model.rotation && move.somersault) piece.model.rotation.x = move.originalRotationX;
      piece.coordinate = move.fromCoordinate;
      piece.model.userData.coordinate = move.fromCoordinate;
      piece.model.userData.ambientMoving = false;
      piece.ambientMove = null;
      return false;
    }
  }

  const lastDoorTraversal = getLastDoorTraversal(piece);
  if (piece.type === "B" && lastDoorTraversal?.stepsRemaining > 0 &&
      finalCoordinate !== lastDoorTraversal.exitCoordinate &&
      finalCoordinate !== lastDoorTraversal.entryCoordinate) {
    // O Bispo precisa se afastar duas casas antes de reutilizar o mesmo par.
    const stepsRemaining = lastDoorTraversal.stepsRemaining - 1;
    setLastDoorTraversal(piece, stepsRemaining > 0
      ? { ...lastDoorTraversal, stepsRemaining }
      : null);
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
    playSound: typeof options.playSound === "function" ? options.playSound : null,
    // A composição do grupo é a fonte de verdade; userData é apenas um espelho
    // visual e pode estar desatualizado após restaurações de campanha.
    isAllied: typeof options.isAllied === "function" ? options.isAllied : null,
    options: {
      moveSpeed: options.moveSpeed ?? 3.2,
      knightSpeed: options.knightSpeed ?? 3.8,
      pawnJumpHeight: options.pawnJumpHeight ?? 0.32,
      knightJumpHeight: options.knightJumpHeight ?? 1.35,
      minInterval: 10,
      maxInterval: 20,
    },
    timers: new Map(),
    status: "active",
  };
  for (const piece of board.pieces) {
    const actTwo = isActTwoMap(board);
    if (actTwo && !isAllowedActTwoMover(piece)) continue;
    if (actTwo && piece.type === "B" && isAllowedActTwoMover(piece) && piece.model?.userData) {
      piece.model.userData.ambientMovementEnabled = true;
    }
    const allied = piece.allegiance === "player" ||
      piece.model?.userData?.recruited === true ||
      session.isAllied?.(piece) === true;
    if (allied || !piece.model || (
      isStationaryMapPiece(piece) &&
      piece.model.userData?.ambientMovementEnabled !== true
    )) continue;
    session.timers.set(piece.id, randomInterval(session.random));
  }
  sessions.add(session);
  return session;
}

/** Congela uma peça no mapa sem convertê-la em aliada (ex.: rendição por xeque-mate). */
export function freezeAmbientMovementForPiece(session, pieceId) {
  if (!session || !sessions.has(session) || session.status !== "active") return false;
  const piece = session.board.pieces.find((entry) => entry.id === pieceId);
  if (!piece) return false;
  cancelAmbientMove(session, piece);
  session.timers.delete(piece.id);
  piece.ambientMovementFrozen = true;
  if (piece.model?.userData) {
    piece.model.userData.ambientMovementFrozen = true;
    piece.model.userData.ambientMovementEnabled = false;
    piece.model.userData.ambientMoving = false;
  }
  return true;
}

/** Interrompe imediatamente a patrulha de uma peça que entrou para o grupo. */
export function stopAmbientMovementForPiece(session, pieceId) {
  if (!session || !sessions.has(session) || session.status !== "active") return false;
  const piece = session.board.pieces.find((entry) => entry.id === pieceId);
  if (!piece) return false;
  cancelAmbientMove(session, piece);
  piece.allegiance = "player";
  if (piece.model?.userData) {
    piece.model.userData.recruited = true;
    piece.model.userData.interactable = false;
    piece.model.userData.ambientMovementEnabled = false;
    piece.model.userData.ambientMoving = false;
  }
  session.timers.delete(piece.id);
  return true;
}

function cancelAmbientMove(session, piece) {
  if (!piece?.ambientMove) return false;
  piece.model.position.copy(piece.ambientMove.start);
  if (piece.model.rotation && piece.ambientMove.somersault) {
    piece.model.rotation.x = piece.ambientMove.originalRotationX;
  }
  cancelTileMove(session.tileOccupancy, piece.id);
  if (piece.model.userData) piece.model.userData.ambientMoving = false;
  piece.ambientMove = null;
  return true;
}

function isAlliedPiece(session, piece) {
  return piece?.allegiance === "player" ||
    piece?.model?.userData?.recruited === true ||
    session.isAllied?.(piece) === true;
}

/** Atualiza uma peça por vez; cada movimento termina antes de outro ser iniciado. */
export function updateAmbientPieceMovement(session, deltaTime, options = {}) {
  if (!session || !sessions.has(session) || session.status !== "active") return 0;
  if (!Number.isFinite(deltaTime) || deltaTime < 0) {
    throw new RangeError("deltaTime precisa ser positivo ou zero.");
  }
  if (options.paused && !options.continueExistingMoves) return 0;

  const dt = Math.min(deltaTime, 0.1);
  let activeMoves = 0;
  for (const piece of session.board.pieces) {
    if (isActTwoMap(session.board) && !isAllowedActTwoMover(piece)) {
      cancelAmbientMove(session, piece);
      session.timers.delete(piece.id);
      continue;
    }
    // Aliados nunca recebem decisões da IA de patrulha. Se o recrutamento
    // acontecer durante um salto, a movimentação ambiente é cancelada aqui.
    if (isAlliedPiece(session, piece) || piece.ambientMovementFrozen ||
        piece.model?.userData?.ambientMovementFrozen === true) {
      cancelAmbientMove(session, piece);
      session.timers.delete(piece.id);
      continue;
    }
    if (!piece.model || !piece.model.parent || !piece.model.visible ||
        (isStationaryMapPiece(piece) &&
         piece.model.userData?.ambientMovementEnabled !== true)) {
      if (isStationaryMapPiece(piece)) cancelAmbientMove(session, piece);
      continue;
    }

    if (piece.ambientMove) {
      const move = piece.ambientMove;
      move.elapsed = Math.min(move.duration, move.elapsed + dt);
      const progress = move.duration > 0 ? move.elapsed / move.duration : 1;
      const eased = progress * progress * (3 - 2 * progress);
      const jump = Math.sin(progress * Math.PI) * move.jumpHeight;
      piece.model.position.x = move.start.x + (move.destination.x - move.start.x) * eased;
      piece.model.position.z = move.start.z + (move.destination.z - move.start.z) * eased;
      piece.model.position.y = move.start.y + jump;
      if (move.somersault && piece.model.rotation) {
        piece.model.rotation.x = move.originalRotationX + Math.PI * 2 * eased;
      }
      const dx = move.destination.x - move.start.x;
      const dz = move.destination.z - move.start.z;
      if (piece.model.rotation && Math.abs(dx) + Math.abs(dz) > 0.001) {
        piece.model.rotation.y = Math.atan2(dx, dz);
      }
      if (progress >= 1) finishMove(session, piece, move);
      else activeMoves += 1;
      continue;
    }

    // Em diálogos, conclui somente movimentos já iniciados. Não cria novas patrulhas.
    if (options.continueExistingMoves) continue;

    const remaining = session.timers.get(piece.id) ?? randomInterval(session.random);
    const next = remaining - dt;
    if (next > 0) {
      session.timers.set(piece.id, next);
      continue;
    }

    const destinations = getCandidateDestinations(session, piece);
    if (destinations.length) {
      const destination = chooseDestination(session, piece, destinations);
      if (destination) startMove(session, piece, destination);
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
    if (piece.model.rotation && piece.ambientMove.somersault) {
      piece.model.rotation.x = piece.ambientMove.originalRotationX;
    }
    cancelTileMove(session.tileOccupancy, piece.id);
    piece.ambientMove = null;
  }
  session.status = "stopped";
  sessions.delete(session);
  return true;
}
