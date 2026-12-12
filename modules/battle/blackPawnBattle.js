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
  resetBattleFormation,
  addBattleTimeBonus,
  createCheckmateProgressNotice,
  BATTLE_STATUS,
} from "./battleSystem.js?v=battleRounds08";

const FILES = "abcde";
const RANKS = "12345";
const BOARD_SIZE = 5;

export const BLACK_PAWN_BATTLE_RESULT = Object.freeze({
  ACTIVE: "active",
  STALEMATE: "stalemate",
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
  return pawn?.status === "active" &&
    isBlackPawnThreatened(battle, pawn) &&
    getBlackPawnSafeMoves(battle, pawn).length === 0;
}

function isBlackPawnStalemated(battle, pawn) {
  return pawn?.status === "active" &&
    filterMakemakeAbilityRestrictions(battle, pawn.id, getArenaMoves(battle.pieces, pawn.id)).length === 0 &&
    !isBlackPawnThreatened(battle, pawn);
}

function updateCheckmateProgress(battle, wasMated, isMated) {
  if (!isMated || wasMated) return battle;
  const progress = battle.metadata?.checkmateProgress ?? { count: 0, required: 2 };
  const count = Math.min(progress.required, (progress.count ?? 0) + 1);
  return { ...battle, metadata: { ...battle.metadata,
    checkmateProgress: { ...progress, count } } };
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
    { symbol: "✴️", label: "Xeque-mate contabilizado", pieceIds: [...new Set(winningPieces)], priority: 10, duration: 3000 },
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
      attributes: { movementDirection: -1, hasReversedDirection: false, storedXP: 150, storedGCC: 25, arenaId: "black-pawn-r14-arena" },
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
      checkmateProgress: { count: 0, required: 2 },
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

  const pawnBeforeMove = getPieceById(battle.pieces, "black-pawn-r14");
  const wasMated = battle.turn === PIECE_COLORS.WHITE &&
    isBlackPawnCheckmated(battle, pawnBeforeMove);
  const moved = performBattleMove(battle, pieceId, destination, options);
  const rawReleased = releaseMakemakeEffectsAfterMove(moved, pieceId);
  const released = { ...rawReleased, metadata: { ...rawReleased.metadata, preVictoryNotice: battle.turn === PIECE_COLORS.WHITE ? null : battle.metadata?.preVictoryNotice ?? null } };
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
  const isMated = isBlackPawnCheckmated(next, blackPawn);
  const isStalemated = isBlackPawnStalemated(next, blackPawn);
  const progressed = battle.turn === PIECE_COLORS.WHITE
    ? updateCheckmateProgress(next, wasMated, isMated)
    : next;
  const progress = progressed.metadata?.checkmateProgress ?? { count: 0, required: 2 };
  const result = isPlayerDefeated(progressed)
    ? BLACK_PAWN_BATTLE_RESULT.DEFEAT
    : blackPawn?.status === "captured"
      ? BLACK_PAWN_BATTLE_RESULT.ELIMINATION
      : isStalemated
        ? BLACK_PAWN_BATTLE_RESULT.STALEMATE
        : progress.count >= progress.required
          ? BLACK_PAWN_BATTLE_RESULT.CHECKMATE
          : BLACK_PAWN_BATTLE_RESULT.ACTIVE;
  const newlyMated = battle.turn === PIECE_COLORS.WHITE && !wasMated && isMated;
  const completed = newlyMated
    ? addBattleTimeBonus(addPawnCheckmateIndicators(progressed, "black-pawn-r14", pieceId), 1)
    : progressed;
  const withNotice = newlyMated ? {
    ...completed,
    metadata: {
      ...completed.metadata,
      preVictoryNotice: createCheckmateProgressNotice(
        "Peão Preto", Math.max(0, progress.required - progress.count)
      ),
    },
  } : completed;
  const rounded = newlyMated && result === BLACK_PAWN_BATTLE_RESULT.ACTIVE ? resetBattleFormation(withNotice, {
    playerStartPositions: { "joker-pawn-battle": "b1", "makemake-battle": "d1" },
    enemyPieceIds: ["black-pawn-r14"],
  }) : withNotice;
  return {
    ...rounded,
    result,
    status: result === BLACK_PAWN_BATTLE_RESULT.ACTIVE ? next.status
      : result === BLACK_PAWN_BATTLE_RESULT.DEFEAT ? BATTLE_STATUS.ABANDONED : BATTLE_STATUS.CHECKMATE,
  };
}

// IA simples: captura quando possível; caso contrário, avança ou escolhe
// a primeira jogada válida. A arena continua sendo estritamente 5x5.
export function playBlackPawnMakemakeAbility(battle, abilityId, params = {}) {
  if (!battle || battle.status !== BATTLE_STATUS.ACTIVE) throw new Error("A batalha do Peão Preto não está ativa.");
  const pawnBeforeAbility = getPieceById(battle.pieces, "black-pawn-r14");
  const wasMated = isBlackPawnCheckmated(battle, pawnBeforeAbility);
  const rawNext = performMakemakeAbility(battle, abilityId, params);
  const next = { ...rawNext, metadata: { ...rawNext.metadata, preVictoryNotice: null } };
  const pawn = getPieceById(next.pieces, "black-pawn-r14");
  const isMated = isBlackPawnCheckmated(next, pawn);
  const isStalemated = isBlackPawnStalemated(next, pawn);
  const progressed = updateCheckmateProgress(next, wasMated, isMated);
  const progress = progressed.metadata?.checkmateProgress ?? { count: 0, required: 2 };
  const result = isPlayerDefeated(progressed)
    ? BLACK_PAWN_BATTLE_RESULT.DEFEAT
    : pawn?.status === "captured"
      ? BLACK_PAWN_BATTLE_RESULT.ELIMINATION
      : isStalemated
        ? BLACK_PAWN_BATTLE_RESULT.STALEMATE
        : progress.count >= progress.required
          ? BLACK_PAWN_BATTLE_RESULT.CHECKMATE
          : BLACK_PAWN_BATTLE_RESULT.ACTIVE;
  const newlyMated = !wasMated && isMated;
  const completed = newlyMated
    ? addBattleTimeBonus(addPawnCheckmateIndicators(progressed, "black-pawn-r14", "makemake-battle"), 1)
    : progressed;
  const withNotice = newlyMated ? {
    ...completed,
    metadata: { ...completed.metadata, preVictoryNotice: createCheckmateProgressNotice(
      "Peão Preto", Math.max(0, progress.required - progress.count)
    ) },
  } : completed;
  const rounded = newlyMated && result === BLACK_PAWN_BATTLE_RESULT.ACTIVE ? resetBattleFormation(withNotice, {
    playerStartPositions: { "joker-pawn-battle": "b1", "makemake-battle": "d1" },
    enemyPieceIds: ["black-pawn-r14"],
  }) : withNotice;
  return { ...rounded, result, status: result === BLACK_PAWN_BATTLE_RESULT.ACTIVE ? BATTLE_STATUS.ACTIVE
    : result === BLACK_PAWN_BATTLE_RESULT.DEFEAT ? BATTLE_STATUS.ABANDONED : BATTLE_STATUS.CHECKMATE };
}

export function chooseBlackPawnBotMove(battle) {
  const pawn = getPieceById(battle.pieces, "black-pawn-r14");
  if (!pawn || pawn.status !== "active" || battle.turn !== PIECE_COLORS.BLACK) return null;

  const moves = getArenaMoves(battle.pieces, pawn.id);
  const safeMoves = getBlackPawnSafeMoves(battle, pawn);
  const availableMoves = safeMoves.length ? safeMoves : moves;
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
