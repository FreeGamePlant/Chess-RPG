// modules/battle/battleSystem.js
// Gerencia o ciclo de vida e os turnos das batalhas do Chess RPG.
// A resolução das jogadas fica em combat.js; regras de xadrez ficam em chess/.

import {
  PIECE_COLORS,
  PIECE_TYPES,
  clonePieces,
} from "../chess/pieces.js";
import {
  isCheckmate,
  isStalemate,
  isKingInCheck,
  getOppositeColor,
} from "../chess/chessRules.js";
import {
  BATTLE_TYPES,
  resolveCombatMove,
} from "./combat.js?v=pawnArenaEdge01";
import { evaluateChessMove } from "./moveEvaluation.js?v=tacticalWarnings03";
import { createMakemakeAuraState, restoreMakemakeAuraForCapture } from "./makemakeAura.js?v=auraSystem03";

export const BATTLE_STATUS = Object.freeze({
  ACTIVE: "active",
  CHECKMATE: "checkmate",
  STALEMATE: "stalemate",
  ABANDONED: "abandoned",
  TIME_EXPIRED: "timeExpired",
  ELIMINATION: "elimination",
});

function validateBattleConfig({ id, type, pieces, firstTurn }) {
  if (typeof id !== "string" || id.trim() === "") {
    throw new TypeError("A batalha precisa de um ID não vazio.");
  }

  if (!Object.values(BATTLE_TYPES).includes(type)) {
    throw new TypeError(`Tipo de batalha inválido: ${type}`);
  }

  if (!Array.isArray(pieces) || pieces.length === 0) {
    throw new TypeError("A batalha precisa receber uma lista de peças.");
  }

  if (!Object.values(PIECE_COLORS).includes(firstTurn)) {
    throw new TypeError("O primeiro turno precisa ser white ou black.");
  }
}

function hasOneKingPerSide(pieces) {
  return [PIECE_COLORS.WHITE, PIECE_COLORS.BLACK].every((color) =>
    pieces.filter(
      (piece) =>
        piece.status === "active" &&
        piece.color === color &&
        piece.type === PIECE_TYPES.KING
    ).length === 1
  );
}

function updateCastlingRights(castlingRights, movedPiece, result) {
  if (!castlingRights) return null;

  const rights = structuredClone(castlingRights);
  const ownRights = rights[movedPiece.color];

  if (ownRights && movedPiece.type === PIECE_TYPES.KING) {
    ownRights.kingSide = false;
    ownRights.queenSide = false;
  }

  if (ownRights && movedPiece.type === PIECE_TYPES.ROOK) {
    const homeRank = movedPiece.color === PIECE_COLORS.WHITE ? "1" : "8";
    if (movedPiece.position === `h${homeRank}`) ownRights.kingSide = false;
    if (movedPiece.position === `a${homeRank}`) ownRights.queenSide = false;
  }

  const captured = result.capturedPiece;
  if (captured?.type === PIECE_TYPES.ROOK) {
    const capturedRights = rights[captured.color];
    const homeRank = captured.color === PIECE_COLORS.WHITE ? "1" : "8";

    if (capturedRights && captured.position === `h${homeRank}`) {
      capturedRights.kingSide = false;
    }
    if (capturedRights && captured.position === `a${homeRank}`) {
      capturedRights.queenSide = false;
    }
  }

  return rights;
}

function evaluatePosition(pieces, turn, castlingRights) {
  // Batalhas menores podem usar grupos sem reis. Nelas, não se aplica
  // xeque-mate/afogamento tradicional; a condição de vitória fica para
  // o objetivo específico da batalha.
  if (!hasOneKingPerSide(pieces)) {
    return { status: BATTLE_STATUS.ACTIVE, check: false, winner: null };
  }

  const check = isKingInCheck(pieces, turn);

  if (isCheckmate(pieces, turn, { castlingRights })) {
    return {
      status: BATTLE_STATUS.CHECKMATE,
      check: true,
      winner: getOppositeColor(turn),
    };
  }

  if (isStalemate(pieces, turn, { castlingRights })) {
    return {
      status: BATTLE_STATUS.STALEMATE,
      check: false,
      winner: null,
    };
  }

  return { status: BATTLE_STATUS.ACTIVE, check, winner: null };
}

// Cria uma batalha independente. O estado inicial das peças é copiado.
export function createBattle({
  id,
  type = BATTLE_TYPES.COMMON,
  pieces,
  firstTurn = PIECE_COLORS.WHITE,
  castlingRights = null,
  metadata = {},
}) {
  validateBattleConfig({ id, type, pieces, firstTurn });

  if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) {
    throw new TypeError("Os metadados da batalha precisam ser um objeto.");
  }

  const participantCharacterIds = Array.isArray(metadata.participantCharacterIds)
    ? [...new Set(metadata.participantCharacterIds.map(String))]
    : [];
  const timeContributionSeconds = type === BATTLE_TYPES.COMMON
    ? Math.max(0, Number(metadata.timeContributionSeconds) || 0)
    : 0;
  const durationSeconds = type === BATTLE_TYPES.COMMON
    ? 180 + timeContributionSeconds
    : null;
  const timerStartedAt = type === BATTLE_TYPES.COMMON ? getMonotonicNow() : null;

  return {
    id: id.trim(),
    type,
    status: BATTLE_STATUS.ACTIVE,
    turn: firstTurn,
    winner: null,
    check: false,
    pieces: clonePieces(pieces),
    moveHistory: [],
    castlingRights: castlingRights ? structuredClone(castlingRights) : null,
    metadata: {
      ...metadata,
      // Snapshot imutável das casas de início da batalha, usado em todas as rodadas.
      initialPiecePositions: metadata.initialPiecePositions ?? Object.fromEntries(
        clonePieces(pieces).map((piece) => [piece.id, piece.position])
      ),
      makemakeAura: createMakemakeAuraState(metadata.makemakeAura),
      participantCharacterIds,
      timeContributionSeconds,
      durationSeconds,
      timerStartedAt,
      timerDeadline: durationSeconds === null ? null : timerStartedAt + durationSeconds * 1000,
    },
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };
}

// Reinicia uma rodada de batalha após um xeque-mate contabilizado.
// As peças aliadas voltam às casas iniciais; inimigos ativos recebem novas casas
// válidas, sem obstáculos, colisões ou repetição imediata da posição anterior.
export function resetBattleFormation(battle, {
  enemyPieceIds = [],
  protectedEnemyIds = [],
} = {}) {
  if (!battle?.board?.files || !battle?.board?.ranks || !Array.isArray(battle.pieces)) return battle;
  const files = [...battle.board.files];
  const ranks = [...battle.board.ranks];
  const blocked = new Set((battle.board.obstacles ?? []).map((entry) => entry.square));
  const protectedIds = new Set(protectedEnemyIds);
  const enemyIds = new Set(enemyPieceIds);
  const validSquares = files.flatMap((file) => ranks.map((rank) => file + rank))
    .filter((square) => !blocked.has(square));
  const occupied = new Set(blocked);

  // Protagonistas e aliados retornam às casas em que começaram a batalha.
  // Inimigos protegidos permanecem na posição atual; os demais são sorteados.
  const initialPositions = battle.metadata?.initialPiecePositions ?? {};
  const friendlyPieces = battle.pieces.filter((piece) =>
    piece.status === "active" && !enemyIds.has(piece.id)
  );
  const protectedEnemyPieces = battle.pieces.filter((piece) =>
    piece.status === "active" && enemyIds.has(piece.id) && protectedIds.has(piece.id)
  );
  const friendlyPositions = new Map();
  for (const piece of friendlyPieces) {
    const initialPosition = initialPositions[piece.id] ?? piece.position;
    if (initialPosition) friendlyPositions.set(piece.id, initialPosition);
    if (initialPosition) occupied.add(initialPosition);
  }
  for (const piece of protectedEnemyPieces) {
    if (piece.position) occupied.add(piece.position);
  }

  const enemyPieces = battle.pieces.filter((piece) =>
    piece.status === "active" && enemyIds.has(piece.id) && !protectedIds.has(piece.id)
  );
  const enemyPositions = new Map();
  const gridPoint = (square) => ({
    file: files.indexOf(String(square).charAt(0)),
    rank: ranks.indexOf(String(square).slice(1)),
  });
  const distanceToFriendly = (square) => {
    const point = gridPoint(square);
    if (point.file < 0 || point.rank < 0) return -1;
    if (!friendlyPieces.length) return Number.POSITIVE_INFINITY;
    return Math.min(...friendlyPieces.map((piece) => {
      const ally = gridPoint(friendlyPositions.get(piece.id) ?? piece.position);
      if (ally.file < 0 || ally.rank < 0) return Number.POSITIVE_INFINITY;
      return Math.abs(point.file - ally.file) + Math.abs(point.rank - ally.rank);
    }));
  };

  for (const piece of enemyPieces) {
    const candidates = validSquares.filter((square) => {
      if (occupied.has(square) || square === piece.position) return false;
      const rankIndex = ranks.indexOf(String(square).slice(1));
      const direction = piece.attributes?.movementDirection === 1 || piece.attributes?.movementDirection === -1
        ? piece.attributes.movementDirection
        : piece.color === PIECE_COLORS.WHITE ? 1 : -1;
      return piece.type !== PIECE_TYPES.PAWN ||
        (rankIndex + direction >= 0 && rankIndex + direction < ranks.length);
    });
    if (!candidates.length) {
      if (piece.position && !occupied.has(piece.position)) occupied.add(piece.position);
      continue;
    }

    // Prioridade para 4 casas; se não houver espaço suficiente, 3.
    // Em arenas congestionadas, escolhe uma das casas mais distantes possíveis.
    const atFour = candidates.filter((square) => distanceToFriendly(square) >= 4);
    const atThree = candidates.filter((square) => distanceToFriendly(square) >= 3);
    let preferred = atFour.length ? atFour : atThree.length ? atThree : candidates;
    if (!atFour.length && !atThree.length) {
      const maxDistance = Math.max(...preferred.map(distanceToFriendly));
      preferred = preferred.filter((square) => distanceToFriendly(square) === maxDistance);
    }
    const destination = preferred[Math.floor(Math.random() * preferred.length)];
    enemyPositions.set(piece.id, destination);
    occupied.add(destination);
  }

  const nextPieces = battle.pieces.map((piece) => {
    if (friendlyPositions.has(piece.id)) {
      return { ...piece, position: friendlyPositions.get(piece.id) };
    }
    if (!enemyPositions.has(piece.id)) return piece;
    const attributes = piece.type === PIECE_TYPES.PAWN
      ? {
          ...piece.attributes,
          movementDirection: piece.color === PIECE_COLORS.WHITE ? 1 : -1,
          hasReversedDirection: false,
        }
      : piece.attributes;
    return { ...piece, position: enemyPositions.get(piece.id), attributes };
  });

  return {
    ...battle,
    pieces: nextPieces,
    // Cada nova formação inicia uma rodada com a equipe do jogador.
    turn: PIECE_COLORS.WHITE,
    metadata: {
      ...battle.metadata,
      battleRound: (battle.metadata?.battleRound ?? 1) + 1,
      roundTransitionFromPositions: Object.fromEntries(
        battle.pieces.filter((piece) => piece.status === "active").map((piece) => [piece.id, piece.position])
      ),
    },
  };
}

export function createCheckmateProgressNotice(label, remaining, plural = false) {
  const quantity = Math.max(0, Number(remaining) || 0);
  return `${label} ${plural ? "receberam" : "recebeu"} xeque-mate! Restam ${quantity} ${quantity === 1 ? "xeque-mate" : "xeques-mates"} para vencer.`;
}

// Concede bônus de tempo por cada novo xeque-mate contabilizado.
export function addBattleTimeBonus(battle, mateCount = 1) {
  const count = Math.max(0, Math.floor(Number(mateCount) || 0));
  if (!count || battle?.type !== BATTLE_TYPES.COMMON ||
      !Number.isFinite(battle.metadata?.timerDeadline)) return battle;
  const bonusSeconds = count * 30;
  return {
    ...battle,
    metadata: {
      ...battle.metadata,
      timerDeadline: battle.metadata.timerDeadline + bonusSeconds * 1000,
      durationSeconds: (Number(battle.metadata.durationSeconds) || 180) + bonusSeconds,
      timeContributionSeconds: (Number(battle.metadata.timeContributionSeconds) || 0) + bonusSeconds,
    },
  };
}

// Executa uma jogada, alterna o turno e verifica o resultado da posição.
export function performBattleMove(
  battle,
  pieceId,
  destination,
  options = {}
) {
  if (!battle || typeof battle !== "object") {
    throw new TypeError("Batalha inválida.");
  }

  if (battle.status !== BATTLE_STATUS.ACTIVE) {
    throw new Error("Esta batalha não está ativa.");
  }

  const timerState = getBattleTimerSnapshot(battle);
  if (timerState.expired) {
    battle.status = BATTLE_STATUS.TIME_EXPIRED;
    battle.updatedAt = Date.now();
    throw new Error("O tempo da batalha comum acabou. Inicie uma nova batalha.");
  }

  const piece = battle.pieces.find((current) => current.id === pieceId);

  if (!piece || piece.status !== "active") {
    throw new Error("A peça escolhida não está ativa.");
  }

  if (piece.color !== battle.turn) {
    throw new Error("Não é o turno desta peça.");
  }

  const result = resolveCombatMove({
    pieces: battle.pieces,
    pieceId,
    destination,
    battleType: battle.type,
    promotionType: options.promotionType ?? null,
    castlingRights: battle.castlingRights,
    legalMoves: options.legalMoves ?? null,
    allowCustomCoordinates: options.allowCustomCoordinates === true,
    boardRanks: battle.board?.ranks ?? null,
  });

  if (options.onAudioEvent !== undefined && typeof options.onAudioEvent !== "function") {
    throw new TypeError("onAudioEvent precisa ser uma função.");
  }
  if (options.onPiecesChanged !== undefined && typeof options.onPiecesChanged !== "function") {
    throw new TypeError("onPiecesChanged precisa ser uma função.");
  }

  // Sincroniza o mundo visual assim que a lista lógica muda.
  options.onPiecesChanged?.(result.pieces);
  options.onAudioEvent?.("pieceMove");
  if (result.capturedPiece) options.onAudioEvent?.("capture");

  const nextCastlingRights = updateCastlingRights(
    battle.castlingRights,
    piece,
    result
  );
  const nextTurn = getOppositeColor(battle.turn);
  const position = evaluatePosition(
    result.pieces,
    nextTurn,
    nextCastlingRights
  );

  if (position.status === BATTLE_STATUS.CHECKMATE) {
    options.onAudioEvent?.("checkmate");
  } else if (position.check) {
    options.onAudioEvent?.("check");
  }

  const lastEvaluation = evaluateChessMove({
    beforePieces: battle.pieces,
    afterPieces: result.pieces,
    movedPieceId: pieceId,
    moverColor: battle.turn,
  });

  let makemakeAura = createMakemakeAuraState(battle.metadata?.makemakeAura);
  const capturedByMakemake = piece.attributes?.characterId === "makemake" || piece.id === "makemake-battle";
  if (capturedByMakemake && result.capturedPiece) {
    makemakeAura = restoreMakemakeAuraForCapture(makemakeAura, result.capturedPiece.type);
  }

  const historyEntry = {
    ...result.move,
    capturedPieceId: result.capturedPiece?.id ?? null,
    events: result.events.map((event) => ({ ...event })),
    turnNumber: battle.moveHistory.length + 1,
    playedBy: battle.turn,
    timestamp: Date.now(),
  };

  return {
    ...battle,
    pieces: result.pieces,
    castlingRights: nextCastlingRights,
    turn: nextTurn,
    status: position.status,
    winner: position.winner,
    check: position.check,
    moveHistory: [...battle.moveHistory, historyEntry],
    metadata: {
      ...battle.metadata,
      makemakeAura,
      // Se a peça aprisionada for capturada, encerra o efeito imediatamente.
      trappedPieceId: result.capturedPiece?.id === battle.metadata?.trappedPieceId
        ? null
        : battle.metadata?.trappedPieceId ?? null,
    },
    lastEvaluation,
    updatedAt: Date.now(),
    lastMove: historyEntry,
  };
}

// Passa o turno quando o lado ativo não possui nenhuma ação disponível
// por um efeito temporário, como o Aprisionamento de Makemake.
export function skipBattleTurn(battle, reason = "temporarilyBlocked") {
  if (!battle || battle.status !== BATTLE_STATUS.ACTIVE) {
    throw new Error("Não é possível passar o turno de uma batalha inativa.");
  }
  const skippedColor = battle.turn;
  const nextTurn = getOppositeColor(skippedColor);
  const historyEntry = {
    type: "pass",
    reason,
    playedBy: skippedColor,
    turnNumber: battle.moveHistory.length + 1,
    timestamp: Date.now(),
  };
  return {
    ...battle,
    turn: nextTurn,
    moveHistory: [...battle.moveHistory, historyEntry],
    updatedAt: Date.now(),
  };
}

// Encerra uma batalha por abandono ou por uma condição externa do cenário.
export function endBattle(battle, reason = BATTLE_STATUS.ABANDONED) {
  if (!battle || battle.status !== BATTLE_STATUS.ACTIVE) {
    throw new Error("Somente uma batalha ativa pode ser encerrada.");
  }

  if (![BATTLE_STATUS.ABANDONED, BATTLE_STATUS.TIME_EXPIRED].includes(reason)) {
    throw new TypeError("Motivo de encerramento não suportado.");
  }

  return {
    ...battle,
    status: reason,
    updatedAt: Date.now(),
  };
}

// Retorna uma cópia do estado público da batalha.
export function getBattleSnapshot(battle) {
  if (!battle || typeof battle !== "object") {
    throw new TypeError("Batalha inválida.");
  }

  return {
    ...battle,
    pieces: clonePieces(battle.pieces),
    moveHistory: battle.moveHistory.map((entry) => ({
      ...entry,
      events: entry.events.map((event) => ({ ...event })),
    })),
    castlingRights: battle.castlingRights
      ? structuredClone(battle.castlingRights)
      : null,
    metadata: {
      ...battle.metadata,
      makemakeAura: createMakemakeAuraState(battle.metadata?.makemakeAura),
    },
  };
}


// Usa relógio monotônico para evitar que ajustes no relógio do sistema alterem o timer.
function getMonotonicNow() {
  return globalThis.performance?.now?.() ?? Date.now();
}

// Retorna o tempo restante de uma batalha comum sem depender da frequência dos frames.
export function getBattleTimerSnapshot(battle, now = getMonotonicNow()) {
  if (!battle || typeof battle !== "object") {
    throw new TypeError("Batalha inválida.");
  }
  if (battle.type !== BATTLE_TYPES.COMMON || !Number.isFinite(battle.metadata?.timerDeadline)) {
    return {
      enabled: false,
      expired: false,
      remainingMilliseconds: null,
      remainingSeconds: null,
      formatted: null,
      participantCharacterIds: [...(battle.metadata?.participantCharacterIds ?? [])],
      contributedSeconds: battle.metadata?.timeContributionSeconds ?? 0,
    };
  }

  const remainingMilliseconds = Math.max(0, battle.metadata.timerDeadline - now);
  const remainingSeconds = Math.ceil(remainingMilliseconds / 1000);
  const minutes = Math.floor(remainingSeconds / 60);
  const seconds = remainingSeconds % 60;

  return {
    enabled: true,
    expired: remainingMilliseconds <= 0,
    remainingMilliseconds,
    remainingSeconds,
    formatted: `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`,
    durationSeconds: battle.metadata.durationSeconds,
    contributedSeconds: battle.metadata.timeContributionSeconds ?? 0,
    participantCharacterIds: [...(battle.metadata.participantCharacterIds ?? [])],
  };
}

// Atualiza o estado da batalha quando o tempo chega a zero.
export function updateBattleTimer(battle, now = getMonotonicNow()) {
  const timer = getBattleTimerSnapshot(battle, now);
  if (!timer.enabled || !timer.expired || battle.status !== BATTLE_STATUS.ACTIVE) {
    return battle;
  }
  return {
    ...battle,
    status: BATTLE_STATUS.TIME_EXPIRED,
    updatedAt: Date.now(),
    timerResult: timer,
  };
}
