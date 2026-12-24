// modules/battle/blackBishopBattle.js
// Confronto conjunto contra o Bispo Preto A e o Peão Preto B em arena 4x4.

import {
  PIECE_TYPES, PIECE_COLORS, createPiece, getPieceById, getActivePieces,
} from "../chess/pieces.js";
import { getPseudoLegalMoves } from "../chess/movement.js?v=makemakeOrthogonal03";
import { performMakemakeAbility, filterMakemakeAbilityRestrictions, releaseMakemakeEffectsAfterMove } from "./makemakeAbilities.js?v=abilities11";
import {
  createBattle, performBattleMove, updateBattleTimer, getBattleTimerSnapshot,
  resetBattleFormation, addBattleTimeBonus, createCheckmateProgressNotice, BATTLE_STATUS,
} from "./battleSystem.js?v=playerFirstRound01";

const FILES = "abcd";
const RANKS = "1234";
const BOARD_SIZE = 4;
const ENEMIES = ["black-bishop-x9", "black-pawn-y10"];

export const BLACK_BISHOP_BATTLE_RESULT = Object.freeze({
  ACTIVE: "active", STALEMATE: "stalemate", ELIMINATION: "elimination", CHECKMATE: "checkmate", TIMEOUT: "timeout", DEFEAT: "defeat",
});

function isArenaSquare(square) {
  return typeof square === "string" && /^[a-d][1-4]$/.test(square);
}
function movesFor(pieces, id) {
  return getPseudoLegalMoves(pieces, id).filter(isArenaSquare);
}
function isThreatened(battle, target, position = target.position) {
  const pieces = battle.pieces
    .filter((piece) => !(piece.color === PIECE_COLORS.WHITE && piece.status === "active" && piece.position === position))
    .map((piece) => piece.id === target.id ? { ...piece, position } : piece);
  const simulatedBattle = { ...battle, pieces };
  return pieces.some((piece) => piece.color === PIECE_COLORS.WHITE &&
    piece.status === "active" &&
    filterMakemakeAbilityRestrictions(simulatedBattle, piece.id, movesFor(pieces, piece.id)).includes(position));
}
function getSafeMoves(battle, target) {
  if (!target || target.status !== "active") return [];
  const moves = filterMakemakeAbilityRestrictions(battle, target.id, movesFor(battle.pieces, target.id));
  return moves.filter((destination) => !isThreatened(battle, target, destination));
}
function isCheckmated(battle, target) {
  return target?.status === "active" &&
    isThreatened(battle, target) &&
    getSafeMoves(battle, target).length === 0;
}
function isStalemated(battle, target) {
  return target?.status === "active" &&
    filterMakemakeAbilityRestrictions(battle, target.id, movesFor(battle.pieces, target.id)).length === 0 &&
    !isThreatened(battle, target);
}
function updateCheckmateProgress(battle, bishopNewlyMated) {
  // O objetivo desta batalha é derrotar o Bispo: xeque-mate no Peão B
  // não pode avançar o contador de cinco xeques-mates.
  if (!bishopNewlyMated) return battle;
  const progress = battle.metadata?.checkmateProgress ?? { count: 0, required: 5 };
  const count = Math.min(progress.required, (progress.count ?? 0) + 1);
  return { ...battle, metadata: { ...battle.metadata,
    checkmateProgress: { ...progress, count } } };
}
function isPlayerDefeated(battle) {
  return ["joker-pawn-battle", "makemake-battle"].some((id) =>
    getPieceById(battle.pieces, id)?.status === "captured"
  );
}
function addBishopResultIndicators(battle, { bishopMated, pawnMated, pawnWasMated, winningPieceId }) {
  const indicators = [];
  if (pawnMated && !pawnWasMated) {
    indicators.push({
      symbol: "💔", label: "Xeque-mate no Peão Preto B",
      pieceIds: ["black-pawn-y10"], priority: 10, duration: 3000,
    });
  }
  if (bishopMated) {
    const winners = battle.pieces.filter((piece) =>
      piece.color === PIECE_COLORS.WHITE &&
      (piece.id === winningPieceId || piece.attributes?.characterId === "joker-pawn" ||
        piece.attributes?.characterId === "makemake")
    ).map((piece) => piece.id);
    indicators.push({
      symbol: "🌟", label: "Lance extraordinário: xeque-mate",
      pieceIds: [winningPieceId], priority: 11, duration: 3000,
    });
    indicators.push({
      symbol: "💔", label: "Xeque-mate no Bispo Preto A",
      pieceIds: ["black-bishop-x9"], priority: 10, duration: 3000,
    });
    indicators.push({
      symbol: "✴️", label: "Xeque-mate contabilizado",
      pieceIds: [...new Set(winners)], priority: 10, duration: 3000,
    });
  }
  return indicators.length ? {
    ...battle,
    lastEvaluation: {
      ...(battle.lastEvaluation ?? {}),
      indicators: [...(battle.lastEvaluation?.indicators ?? []), ...indicators],
      analyzedAt: Date.now(),
      movedPieceId: winningPieceId,
    },
  } : battle;
}

function createInitialPieces({ pawnBCheckmated = false, pawnBDefeated = false } = {}) {
  return [
    createPiece({ id: "black-bishop-x9", type: PIECE_TYPES.BISHOP, color: PIECE_COLORS.BLACK,
      position: "c4", name: "Bispo Preto A", attributes: { storedXP: 350, storedGCC: 45, arenaId: "black-bishop-x9-arena" } }),
    createPiece({ id: "black-pawn-y10", type: PIECE_TYPES.PAWN, color: PIECE_COLORS.BLACK,
      position: "b4", name: "Peão Preto B", attributes: {
      arenaId: "black-bishop-x9-arena",
      storedXP: 150,
      storedGCC: 10,
      surrendered: false,
      checkmated: false,
    } }),
    createPiece({ id: "joker-pawn-battle", type: PIECE_TYPES.JESTER, color: PIECE_COLORS.WHITE,
      position: "b1", name: "Joker Pawn", attributes: { characterId: "joker-pawn", arenaId: "black-bishop-x9-arena" } }),
    createPiece({ id: "makemake-battle", type: PIECE_TYPES.MAGICIAN, color: PIECE_COLORS.WHITE,
      position: "c1", name: "Makemake", attributes: { characterId: "makemake", arenaId: "black-bishop-x9-arena" } }),
  ];
}
export function createBlackBishopBattle({
  now, pawnBCheckmated = false, pawnBDefeated = false, makemakeAura = null,
} = {}) {
  const pieces = createInitialPieces({ pawnBCheckmated, pawnBDefeated });
  if (pawnBDefeated) {
    const pawnB = getPieceById(pieces, "black-pawn-y10");
    if (pawnB) pawnB.status = "captured";
  }
  const battle = createBattle({
    id: "black-bishop-x9",
    pieces,
    firstTurn: PIECE_COLORS.WHITE,
    metadata: {
      participantCharacterIds: ["joker-pawn", "makemake"],
      makemakeAura: makemakeAura ?? undefined,
      durationSeconds: 180, arenaId: "black-bishop-x9-arena", boardSize: BOARD_SIZE,
      enemyPieceIds: ENEMIES,
      pawnCaptured: Boolean(pawnBDefeated),
      pawnCheckmated: false,
      checkmateProgress: { count: 0, required: 5 },
    },
  });
  if (Number.isFinite(now)) {
    battle.metadata.timerStartedAt = now;
    battle.metadata.timerDeadline = now + 180_000;
  }
  return { ...battle, result: BLACK_BISHOP_BATTLE_RESULT.ACTIVE,
    board: { files: FILES, ranks: RANKS, size: BOARD_SIZE } };
}
export function getBlackBishopBattleLegalMoves(battle, pieceId) {
  if (!battle || battle.status !== BATTLE_STATUS.ACTIVE) return [];
  const piece = getPieceById(battle.pieces, pieceId);
  if (!piece || piece.color !== battle.turn || piece.status !== "active") return [];
  return filterMakemakeAbilityRestrictions(battle, pieceId, movesFor(battle.pieces, pieceId));
}
export function playBlackBishopBattleMove(battle, pieceId, destination, options = {}) {
  if (!battle || battle.status !== BATTLE_STATUS.ACTIVE) throw new Error("A batalha do Bispo Preto não está ativa.");
  if (!isArenaSquare(destination)) throw new Error("O destino precisa estar dentro das 16 casas da arena.");
  if (!getBlackBishopBattleLegalMoves(battle, pieceId).includes(destination)) {
    throw new Error("Movimento ilegal ou fora dos limites da arena.");
  }
  const wasMated = Object.fromEntries(ENEMIES.map((id) => {
    const target = getPieceById(battle.pieces, id);
    return [id, isCheckmated(battle, target)];
  }));
  const moved = performBattleMove(battle, pieceId, destination, options);
  const rawReleased = releaseMakemakeEffectsAfterMove(moved, pieceId);
  const released = { ...rawReleased, metadata: { ...rawReleased.metadata, preVictoryNotice: battle.turn === PIECE_COLORS.WHITE ? null : battle.metadata?.preVictoryNotice ?? null } };
  const next = released.metadata?.illusions?.some((illusion) => illusion.position === destination)
    ? { ...released, metadata: { ...released.metadata,
        illusions: released.metadata.illusions.filter((illusion) => illusion.position !== destination) } }
    : released;
  const bishop = getPieceById(next.pieces, "black-bishop-x9");
  const pawn = getPieceById(next.pieces, "black-pawn-y10");
  const bishopCaptured = bishop?.status === "captured";
  const pawnCaptured = pawn?.status === "captured";
  const bishopMated = isCheckmated(next, bishop);
  const pawnMated = isCheckmated(next, pawn);
  const bishopStalemated = isStalemated(next, bishop);
  const bishopNewlyMated = battle.turn === PIECE_COLORS.WHITE &&
    bishop?.status === "active" && bishopMated && !wasMated["black-bishop-x9"];
  const anyNewlyMated = battle.turn === PIECE_COLORS.WHITE &&
    [bishop, pawn].some((target) =>
      target?.status === "active" && isCheckmated(next, target) && !wasMated[target.id]
    );
  const progressed = updateCheckmateProgress(next, bishopNewlyMated);
  const progress = progressed.metadata?.checkmateProgress ?? { count: 0, required: 5 };
  const result = isPlayerDefeated(progressed) ? BLACK_BISHOP_BATTLE_RESULT.DEFEAT
    : bishopCaptured ? BLACK_BISHOP_BATTLE_RESULT.ELIMINATION
    : bishopStalemated ? BLACK_BISHOP_BATTLE_RESULT.STALEMATE
    : progress.count >= progress.required ? BLACK_BISHOP_BATTLE_RESULT.CHECKMATE
    : BLACK_BISHOP_BATTLE_RESULT.ACTIVE;
  const withWarnings = anyNewlyMated
    ? addBishopResultIndicators(progressed, {
        bishopMated: bishopMated && !wasMated["black-bishop-x9"],
        pawnMated: pawnMated && !wasMated["black-pawn-y10"],
        pawnWasMated: wasMated["black-pawn-y10"], winningPieceId: pieceId,
      })
    : progressed;
  const newlyMatedCount = [bishop, pawn].filter((target) =>
    target?.status === "active" && isCheckmated(next, target) && !wasMated[target.id]
  ).length;
  const withBonus = addBattleTimeBonus(withWarnings, newlyMatedCount);
  const withNotice = bishopNewlyMated ? {
    ...withBonus,
    metadata: { ...withBonus.metadata, preVictoryNotice: createCheckmateProgressNotice(
      "Bispo Preto A", Math.max(0, progress.required - progress.count)
    ) },
  } : withBonus;
  const rounded = bishopNewlyMated && result === BLACK_BISHOP_BATTLE_RESULT.ACTIVE ? resetBattleFormation(withNotice, {
    enemyPieceIds: ENEMIES,
  }) : withNotice;
  return {
    ...rounded, result,
    metadata: {
      ...rounded.metadata,
      pawnCaptured,
      pawnCheckmated: pawnMated || Boolean(battle.metadata?.pawnCheckmated),
    },
    status: result === BLACK_BISHOP_BATTLE_RESULT.ACTIVE ? BATTLE_STATUS.ACTIVE
      : result === BLACK_BISHOP_BATTLE_RESULT.DEFEAT ? BATTLE_STATUS.ABANDONED
      : result === BLACK_BISHOP_BATTLE_RESULT.STALEMATE ? BATTLE_STATUS.STALEMATE
      : result === BLACK_BISHOP_BATTLE_RESULT.ELIMINATION ? BATTLE_STATUS.ELIMINATION : BATTLE_STATUS.CHECKMATE,
  };
}
export function playBlackBishopMakemakeAbility(battle, abilityId, params = {}) {
  if (!battle || battle.status !== BATTLE_STATUS.ACTIVE) throw new Error("A batalha do Bispo Preto não está ativa.");
  const wasMated = Object.fromEntries(ENEMIES.map((id) => {
    const target = getPieceById(battle.pieces, id);
    return [id, isCheckmated(battle, target)];
  }));
  const rawNext = performMakemakeAbility(battle, abilityId, params);
  const next = { ...rawNext, metadata: { ...rawNext.metadata, preVictoryNotice: null } };
  const bishop = getPieceById(next.pieces, "black-bishop-x9");
  const pawn = getPieceById(next.pieces, "black-pawn-y10");
  const bishopMated = isCheckmated(next, bishop);
  const pawnMated = isCheckmated(next, pawn);
  const bishopStalemated = isStalemated(next, bishop);
  const bishopNewlyMated = bishop?.status === "active" && bishopMated &&
    !wasMated["black-bishop-x9"];
  const anyNewlyMated = [bishop, pawn].some((target) =>
    target?.status === "active" && isCheckmated(next, target) && !wasMated[target.id]
  );
  const progressed = updateCheckmateProgress(next, bishopNewlyMated);
  const progress = progressed.metadata?.checkmateProgress ?? { count: 0, required: 5 };
  const result = isPlayerDefeated(progressed) ? BLACK_BISHOP_BATTLE_RESULT.DEFEAT
    : bishop?.status === "captured" ? BLACK_BISHOP_BATTLE_RESULT.ELIMINATION
    : bishopStalemated ? BLACK_BISHOP_BATTLE_RESULT.STALEMATE
    : progress.count >= progress.required ? BLACK_BISHOP_BATTLE_RESULT.CHECKMATE
    : BLACK_BISHOP_BATTLE_RESULT.ACTIVE;
  const withWarnings = anyNewlyMated
    ? addBishopResultIndicators(progressed, {
        bishopMated: bishopMated && !wasMated["black-bishop-x9"],
        pawnMated: pawnMated && !wasMated["black-pawn-y10"],
        pawnWasMated: wasMated["black-pawn-y10"], winningPieceId: "makemake-battle",
      })
    : progressed;
  const newlyMatedCount = [bishop, pawn].filter((target) =>
    target?.status === "active" && isCheckmated(next, target) && !wasMated[target.id]
  ).length;
  const withBonus = addBattleTimeBonus(withWarnings, newlyMatedCount);
  const withNotice = bishopNewlyMated ? {
    ...withBonus,
    metadata: { ...withBonus.metadata, preVictoryNotice: createCheckmateProgressNotice(
      "Bispo Preto A", Math.max(0, progress.required - progress.count)
    ) },
  } : withBonus;
  const rounded = bishopNewlyMated && result === BLACK_BISHOP_BATTLE_RESULT.ACTIVE ? resetBattleFormation(withNotice, {
    enemyPieceIds: ENEMIES,
  }) : withNotice;
  return {
    ...rounded, result,
    metadata: {
      ...rounded.metadata,
      pawnCaptured: pawn?.status === "captured",
      pawnCheckmated: pawnMated || Boolean(battle.metadata?.pawnCheckmated),
    },
    status: result === BLACK_BISHOP_BATTLE_RESULT.ACTIVE ? BATTLE_STATUS.ACTIVE
      : result === BLACK_BISHOP_BATTLE_RESULT.DEFEAT ? BATTLE_STATUS.ABANDONED
      : result === BLACK_BISHOP_BATTLE_RESULT.STALEMATE ? BATTLE_STATUS.STALEMATE
      : result === BLACK_BISHOP_BATTLE_RESULT.ELIMINATION ? BATTLE_STATUS.ELIMINATION : BATTLE_STATUS.CHECKMATE,
  };
}
export function chooseBlackBishopBotMove(battle) {
  if (!battle || battle.turn !== PIECE_COLORS.BLACK) return null;
  const enemies = ENEMIES.map((id) => getPieceById(battle.pieces, id))
    .filter((piece) => piece?.status === "active" && !piece.attributes?.surrendered);
  const options = enemies.flatMap((piece) => filterMakemakeAbilityRestrictions(battle, piece.id, movesFor(battle.pieces, piece.id))
    .map((destination) => ({
      pieceId: piece.id,
      destination,
      capture: battle.pieces.some((other) =>
        other.status === "active" && other.color === PIECE_COLORS.WHITE && other.position === destination),
      decoy: battle.metadata?.illusions?.some((illusion) => illusion.position === destination) ?? false,
    })));
  const bishop = getPieceById(battle.pieces, "black-bishop-x9");
  const safeOptions = options.filter((move) => {
    const pieces = battle.pieces
      .filter((piece) => !(piece.color === PIECE_COLORS.WHITE && piece.status === "active" && piece.position === move.destination))
      .map((piece) => piece.id === move.pieceId ? { ...piece, position: move.destination } : piece);
    const simulatedBattle = { ...battle, pieces };
    const simulatedBishop = getPieceById(pieces, "black-bishop-x9");
    return !simulatedBishop || simulatedBishop.status !== "active" ||
      getSafeMoves(simulatedBattle, simulatedBishop).length > 0;
  });
  const availableOptions = safeOptions.length ? safeOptions : options;
  if (!availableOptions.length) return null;
  const capture = availableOptions.find((move) => move.capture);
  const decoy = availableOptions.find((move) => move.decoy);
  if (capture && decoy) return Math.random() < 0.5 ? decoy : capture;
  return decoy ?? capture ?? availableOptions[0];
}
export function updateBlackBishopBattleTimer(battle, now) {
  const updated = updateBattleTimer(battle, now);
  return updated.status === BATTLE_STATUS.TIME_EXPIRED
    ? { ...updated, result: BLACK_BISHOP_BATTLE_RESULT.TIMEOUT } : updated;
}
export function getBlackBishopBattleTimer(battle, now) {
  return getBattleTimerSnapshot(battle, now);
}
export function getBlackBishopBattleActivePieces(battle) {
  return getActivePieces(battle.pieces);
}
