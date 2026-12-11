// modules/battle/blackPawnBattle.js
// Regras específicas da arena 5x5 do Peão Preto.
// A arena usa coordenadas locais a1-e5 e não altera o mapa principal.

import {
  PIECE_TYPES,
  PIECE_COLORS,
  createPiece,
  getPieceById,
  getActivePieces,
} from "../chess/pieces.js";
import { getPseudoLegalMoves } from "../chess/movement.js?v=magicianMovement02";
import { performMakemakeAbility, filterMakemakeAbilityRestrictions, releaseMakemakeEffectsAfterMove } from "./makemakeAbilities.js?v=abilities08";
import {
  createBattle,
  performBattleMove,
  updateBattleTimer,
  getBattleTimerSnapshot,
  BATTLE_STATUS,
} from "./battleSystem.js?v=tacticalWarnings05";

const FILES = "abcde";
const RANKS = "12345";
const BOARD_SIZE = 5;

export const BLACK_PAWN_BATTLE_RESULT = Object.freeze({
  ACTIVE: "active",
  ELIMINATION: "elimination",
  CHECKMATE: "checkmate",
  TIMEOUT: "timeout",
  DEFEAT: "defeat",
});

function isArenaSquare(square) {
  return typeof square === "string" && /^[a-e][1-5]$/.test(square);
}

function getArenaMoves(pieces, pieceId) {
  return getPseudoLegalMoves(pieces, pieceId).filter(isArenaSquare);
}

function isBlackPawnThreatened(battle, pawn, position = pawn.position) {
  const pieces = battle.pieces
    .filter((piece) => !(piece.color === PIECE_COLORS.WHITE && piece.status === "active" && piece.position === position))
    .map((piece) => piece.id === pawn.id ? { ...piece, position } : piece);
  const simulatedBattle = { ...battle, pieces };
  return pieces.some((piece) => {
    if (piece.color !== PIECE_COLORS.WHITE || piece.status !== "active") return false;
    const moves = filterMakemakeAbilityRestrictions(
      simulatedBattle, piece.id, getArenaMoves(pieces, piece.id)
    );
    return moves.includes(position);
  });
}

function getBlackPawnSafeMoves(battle, pawn) {
  if (!pawn || pawn.status !== "active") return [];
  const moves = filterMakemakeAbilityRestrictions(
    battle, pawn.id, getArenaMoves(battle.pieces, pawn.id)
  );
  return moves.filter((destination) => !isBlackPawnThreatened(battle, pawn, destination));
}

function isBlackPawnCheckmated(battle, pawn) {
  return pawn?.status === "active" && getBlackPawnSafeMoves(battle, pawn).length === 0;
}

function isPlayerDefeated(battle) {
  return ["joker-pawn-battle", "makemake-battle"].some((id) =>
    getPieceById(battle.pieces, id)?.status === "captured"
  );
}

function addPawnCheckmateIndicators(battle, targetId, winningPieceId) {
  const winningPieces = battle.pieces.filter((piece) =>
    piece.color === PIECE_COLORS.WHITE &&
    (piece.id === winningPieceId || piece.attributes?.characterId === "joker-pawn" ||
      piece.attributes?.characterId === "makemake")
  ).map((piece) => piece.id);
  const indicators = [
    { symbol: "💔", label: "Xeque-mate no Peão Preto", pieceIds: [targetId], priority: 10, duration: 3000 },
    { symbol: "🌟", label: "Lance extraordinário: xeque-mate", pieceIds: [winningPieceId], priority: 11, duration: 3000 },
    { symbol: "✴️", label: "Vitória", pieceIds: [...new Set(winningPieces)], priority: 10, duration: 3000 },
  ];
  return {
    ...battle,
    lastEvaluation: {
      ...(battle.lastEvaluation ?? {}),
      indicators: [...(battle.lastEvaluation?.indicators ?? []), ...indicators],
      analyzedAt: Date.now(),
      movedPieceId: winningPieceId,
    },
  };
}

function createInitialPieces() {
  return [
    createPiece({
      id: "black-pawn-r14",
      type: PIECE_TYPES.PAWN,
      color: PIECE_COLORS.BLACK,
      position: "c5",
      name: "Peão Preto",
      attributes: { movementDirection: -1, hasReversedDirection: false, arenaId: "black-pawn-r14-arena" },
    }),
    createPiece({
      id: "joker-pawn-battle",
      type: PIECE_TYPES.JESTER,
      color: PIECE_COLORS.WHITE,
      position: "b1",
      name: "Joker Pawn",
      attributes: { characterId: "joker-pawn", arenaId: "black-pawn-r14-arena" },
    }),
    createPiece({
      id: "makemake-battle",
      type: PIECE_TYPES.MAGICIAN,
      color: PIECE_COLORS.WHITE,
      position: "d1",
      name: "Makemake",
      attributes: { characterId: "makemake", arenaId: "black-pawn-r14-arena" },
    }),
  ];
}

export function createBlackPawnBattle({ now, makemakeAura = null } = {}) {
  const pieces = createInitialPieces();
  const battle = createBattle({
    id: "black-pawn-r14",
    pieces,
    firstTurn: PIECE_COLORS.WHITE,
    metadata: {
      participantCharacterIds: ["joker-pawn", "makemake"],
      makemakeAura: makemakeAura ?? undefined,
      durationSeconds: 180,
      arenaId: "black-pawn-r14-arena",
      boardSize: BOARD_SIZE,
    },
  });

  if (Number.isFinite(now)) {
    battle.metadata.timerStartedAt = now;
    battle.metadata.timerDeadline = now + 180_000;
  }

  return {
    ...battle,
    result: BLACK_PAWN_BATTLE_RESULT.ACTIVE,
    board: { files: FILES, ranks: RANKS, size: BOARD_SIZE },
  };
}

export function getBlackPawnBattleLegalMoves(battle, pieceId) {
  if (!battle || battle.status !== BATTLE_STATUS.ACTIVE) return [];
  const piece = getPieceById(battle.pieces, pieceId);
  if (!piece || piece.color !== battle.turn || piece.status !== "active") return [];
  return filterMakemakeAbilityRestrictions(battle, pieceId, getArenaMoves(battle.pieces, pieceId));
}

export function playBlackPawnBattleMove(battle, pieceId, destination, options = {}) {
  if (!battle || battle.status !== BATTLE_STATUS.ACTIVE) {
    throw new Error("A batalha do Peão Preto não está ativa.");
  }
  if (!isArenaSquare(destination)) {
    throw new Error("O destino precisa estar dentro das 25 casas da arena.");
  }
  if (!getBlackPawnBattleLegalMoves(battle, pieceId).includes(destination)) {
    throw new Error("Movimento ilegal ou fora dos limites da arena.");
  }

  const moved = performBattleMove(battle, pieceId, destination, options);
  const released = releaseMakemakeEffectsAfterMove(moved, pieceId);
  const next = released.metadata?.illusions?.some((illusion) => illusion.position === destination)
    ? { ...released, metadata: { ...released.metadata,
        illusions: released.metadata.illusions.filter((illusion) => illusion.position !== destination) } }
    : released;
  const movedBlackPawn = pieceId === "black-pawn-r14"
    ? getPieceById(next.pieces, "black-pawn-r14")
    : null;
  if (movedBlackPawn && (destination[1] === "1" || destination[1] === "5")) {
    movedBlackPawn.attributes = {
      ...movedBlackPawn.attributes,
      movementDirection: destination[1] === "1" ? 1 : -1,
      hasReversedDirection: true,
    };
  }
  const blackPawn = getPieceById(next.pieces, "black-pawn-r14");
  const result = isPlayerDefeated(next)
    ? BLACK_PAWN_BATTLE_RESULT.DEFEAT
    : blackPawn?.status === "captured"
      ? BLACK_PAWN_BATTLE_RESULT.ELIMINATION
      : isBlackPawnCheckmated(next, blackPawn)
        ? BLACK_PAWN_BATTLE_RESULT.CHECKMATE
        : BLACK_PAWN_BATTLE_RESULT.ACTIVE;

  const completed = result === BLACK_PAWN_BATTLE_RESULT.CHECKMATE
    ? addPawnCheckmateIndicators(next, "black-pawn-r14", pieceId)
    : next;
  return {
    ...completed,
    result,
    status: result === BLACK_PAWN_BATTLE_RESULT.ACTIVE ? next.status
      : result === BLACK_PAWN_BATTLE_RESULT.DEFEAT ? BATTLE_STATUS.ABANDONED : BATTLE_STATUS.CHECKMATE,
  };
}

// IA simples: captura quando possível; caso contrário, avança ou escolhe
// a primeira jogada válida. A arena continua sendo estritamente 5x5.
export function playBlackPawnMakemakeAbility(battle, abilityId, params = {}) {
  if (!battle || battle.status !== BATTLE_STATUS.ACTIVE) throw new Error("A batalha do Peão Preto não está ativa.");
  const next = performMakemakeAbility(battle, abilityId, params);
  const pawn = getPieceById(next.pieces, "black-pawn-r14");
  const result = isPlayerDefeated(next)
    ? BLACK_PAWN_BATTLE_RESULT.DEFEAT
    : pawn?.status === "captured"
      ? BLACK_PAWN_BATTLE_RESULT.ELIMINATION
      : isBlackPawnCheckmated(next, pawn)
        ? BLACK_PAWN_BATTLE_RESULT.CHECKMATE
        : BLACK_PAWN_BATTLE_RESULT.ACTIVE;
  const completed = result === BLACK_PAWN_BATTLE_RESULT.CHECKMATE
    ? addPawnCheckmateIndicators(next, "black-pawn-r14", "makemake-battle")
    : next;
  return { ...completed, result, status: result === BLACK_PAWN_BATTLE_RESULT.ACTIVE ? BATTLE_STATUS.ACTIVE
    : result === BLACK_PAWN_BATTLE_RESULT.DEFEAT ? BATTLE_STATUS.ABANDONED : BATTLE_STATUS.CHECKMATE };
}

export function chooseBlackPawnBotMove(battle) {
  const pawn = getPieceById(battle.pieces, "black-pawn-r14");
  if (!pawn || pawn.status !== "active" || battle.turn !== PIECE_COLORS.BLACK) return null;

  const moves = getArenaMoves(battle.pieces, pawn.id);
  const availableMoves = getBlackPawnSafeMoves(battle, pawn);
  if (!availableMoves.length) return null;

  const capture = availableMoves.find((square) =>
    battle.pieces.some((piece) =>
      piece.status === "active" && piece.color === PIECE_COLORS.WHITE && piece.position === square
    )
  );
  const decoy = availableMoves.find((square) =>
    battle.metadata?.illusions?.some((illusion) => illusion.position === square)
  );
  if (capture && decoy) return Math.random() < 0.5 ? decoy : capture;
  if (decoy) return decoy;
  if (capture) return capture;
  const direction = pawn.attributes?.movementDirection ?? -1;
  return [...availableMoves].sort((a, b) =>
    direction * (Number(b[1]) - Number(a[1]))
  )[0];
}

export function updateBlackPawnBattleTimer(battle, now) {
  const updated = updateBattleTimer(battle, now);
  if (updated.status === BATTLE_STATUS.TIME_EXPIRED) {
    return { ...updated, result: BLACK_PAWN_BATTLE_RESULT.TIMEOUT };
  }
  return updated;
}

export function getBlackPawnBattleTimer(battle, now) {
  return getBattleTimerSnapshot(battle, now);
}

export function getBlackPawnBattleSnapshot(battle) {
  return {
    ...battle,
    pieces: battle.pieces.map((piece) => ({
      ...piece,
      attributes: { ...piece.attributes },
    })),
    board: { ...battle.board },
  };
}

export function getBlackPawnBattleActivePieces(battle) {
  return getActivePieces(battle.pieces);
}
