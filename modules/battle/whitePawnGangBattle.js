// Batalha de eliminação contra os onze guardas brancos do baú B6.
// O tabuleiro usa coordenadas locais a1-f7; cada casa corresponde ao mapa A6-F12.
import { PIECE_TYPES, PIECE_COLORS, createPiece, getPieceById, getActivePieces } from "../chess/pieces.js";
import { getPseudoLegalMoves } from "../chess/movement.js?v=magicianMovement02";
import { performMakemakeAbility, filterMakemakeAbilityRestrictions, releaseMakemakeEffectsAfterMove } from "./makemakeAbilities.js?v=abilities08";
import { createBattle, performBattleMove, updateBattleTimer, getBattleTimerSnapshot, resetBattleFormation, createCheckmateProgressNotice, BATTLE_STATUS, skipBattleTurn } from "./battleSystem.js?v=battleRounds02";

const FILES = "abcdef";
const RANKS = "1234567";
const OBSTACLES = Object.freeze(["f1", "f2", "f3", "b4", "f4", "f5"]);
const ENEMY_COORDINATES = Object.freeze([
  ["b10", "b5"], ["a9", "a4"], ["c9", "c4"], ["a8", "a3"], ["b8", "b3"],
  ["a7", "a2"], ["b7", "b2"], ["c7", "c2"], ["a6", "a1"], ["c6", "c1"], ["d6", "d1"],
]);
const ARENA_SQUARE = /^[a-f][1-7]$/;
const isArenaSquare = (square) => typeof square === "string" && ARENA_SQUARE.test(square) && !OBSTACLES.includes(square);
const getMoves = (pieces, id) => getPseudoLegalMoves(pieces, id).filter(isArenaSquare);

function isWhitePawnThreatened(battle, pawn, position = pawn.position) {
  const pieces = battle.pieces.map((piece) =>
    piece.id === pawn.id ? { ...piece, position } : piece
  );
  return pieces.some((piece) => {
    if (piece.color !== PIECE_COLORS.WHITE || piece.status !== "active") return false;
    return getPseudoLegalMoves(pieces, piece.id).includes(position);
  });
}

function getWhitePawnSafeMoves(battle, pawn) {
  if (!pawn || pawn.status !== "active") return [];
  return getMoves(battle.pieces, pawn.id).filter((destination) =>
    !isWhitePawnThreatened(battle, pawn, destination)
  );
}

function collectNewWhitePawnMates(battle) {
  const progress = battle.metadata?.goldRockCheckmateProgress ?? { count: 0, required: 10, matedPawnIds: [] };
  const matedPawnIds = new Set(progress.matedPawnIds ?? []);
  for (const pawn of battle.pieces) {
    if (pawn.color !== PIECE_COLORS.BLACK || pawn.status !== "active" || matedPawnIds.has(pawn.id)) continue;
    if (isWhitePawnThreatened(battle, pawn) && getWhitePawnSafeMoves(battle, pawn).length === 0) {
      matedPawnIds.add(pawn.id);
    }
  }
  return {
    ...battle,
    metadata: {
      ...battle.metadata,
      goldRockCheckmateProgress: {
        count: matedPawnIds.size,
        required: 10,
        matedPawnIds: [...matedPawnIds],
      },
    },
  };
}

function finalizeGoldRockBattle(battle) {
  if (!battle.metadata?.goldRockChallenge) return battle;
  const previousCount = battle.metadata?.goldRockCheckmateProgress?.count ?? 0;
  const collected = battle.turn === PIECE_COLORS.WHITE
    ? { ...battle, metadata: { ...battle.metadata, preVictoryNotice: null } }
    : collectNewWhitePawnMates({ ...battle, metadata: { ...battle.metadata, preVictoryNotice: null } });
  const progress = collected.metadata.goldRockCheckmateProgress;
  const newlyMatedIds = (progress.matedPawnIds ?? []).filter((id) =>
    !(battle.metadata?.goldRockCheckmateProgress?.matedPawnIds ?? []).includes(id)
  );
  let progressed = collected;
  if (newlyMatedIds.length) {
    const remaining = Math.max(0, progress.required - progress.count);
    progressed = resetBattleFormation({
      ...collected,
      metadata: {
        ...collected.metadata,
        preVictoryNotice: createCheckmateProgressNotice(
          newlyMatedIds.length === 1 ? "Peão Branco" : `${newlyMatedIds.length} Peões Brancos`,
          remaining
        ),
      },
      lastEvaluation: {
        ...(collected.lastEvaluation ?? {}),
        indicators: [
          ...(collected.lastEvaluation?.indicators ?? []),
          ...newlyMatedIds.map((id) => ({
            symbol: "💔", label: "Xeque-mate contabilizado",
            pieceIds: [id], priority: 10, duration: 3200,
          })),
        ],
        analyzedAt: Date.now(),
      },
    }, {
      playerStartPositions: { "joker-pawn-battle": "d6", "makemake-battle": "e6" },
      enemyPieceIds: collected.metadata.enemyPieceIds ?? [],
      protectedEnemyIds: progress.matedPawnIds ?? [],
    });
  }
  const result = ["joker-pawn-battle", "makemake-battle"].some((id) =>
    getPieceById(progressed.pieces, id)?.status === "captured"
  ) ? WHITE_PAWN_BATTLE_RESULT.DEFEAT
    : progress.count >= progress.required ? "gold-rock-checkmate"
      : WHITE_PAWN_BATTLE_RESULT.ACTIVE;
  return {
    ...progressed,
    result,
    status: result === WHITE_PAWN_BATTLE_RESULT.ACTIVE ? BATTLE_STATUS.ACTIVE
      : result === WHITE_PAWN_BATTLE_RESULT.DEFEAT ? BATTLE_STATUS.ABANDONED : BATTLE_STATUS.CHECKMATE,
  };
}

export const WHITE_PAWN_BATTLE_RESULT = Object.freeze({
  ACTIVE: "active", ELIMINATION: "elimination", TIMEOUT: "timeout", DEFEAT: "defeat",
});

function createInitialPieces() {
  const enemies = ENEMY_COORDINATES.map(([mapCoordinate, position], index) => createPiece({
    id: `white-pawn-guard-${mapCoordinate}`,
    type: PIECE_TYPES.PAWN,
    color: PIECE_COLORS.BLACK,
    position,
    name: mapCoordinate === "b10" ? "Peão Branco Chefe" : `Peão Branco ${mapCoordinate.toUpperCase()}`,
    attributes: {
      movementDirection: 1, hasReversedDirection: false,
      forwardEdgeRank: "7", backwardEdgeRank: "1",
      storedXP: mapCoordinate === "b10" ? 95 : 45,
      storedGCC: mapCoordinate === "b10" ? 15 : 5,
      mapCoordinate, arenaId: "white-pawn-gang-arena",
    },
  }));
  return [
    ...enemies,
    createPiece({ id: "joker-pawn-battle", type: PIECE_TYPES.JESTER, color: PIECE_COLORS.WHITE,
      position: "d6", name: "Joker Pawn", attributes: { characterId: "joker-pawn", arenaId: "white-pawn-gang-arena" } }),
    createPiece({ id: "makemake-battle", type: PIECE_TYPES.MAGICIAN, color: PIECE_COLORS.WHITE,
      position: "e6", name: "Makemake", attributes: { characterId: "makemake", arenaId: "white-pawn-gang-arena" } }),
  ];
}

function countCapturedEnemies(battle) {
  return battle.pieces.filter((piece) => piece.color === PIECE_COLORS.BLACK && piece.status === "captured").length;
}
function getResult(battle) {
  if (["joker-pawn-battle", "makemake-battle"].some((id) => getPieceById(battle.pieces, id)?.status === "captured")) {
    return WHITE_PAWN_BATTLE_RESULT.DEFEAT;
  }
  return countCapturedEnemies(battle) >= ENEMY_COORDINATES.length
    ? WHITE_PAWN_BATTLE_RESULT.ELIMINATION
    : WHITE_PAWN_BATTLE_RESULT.ACTIVE;
}
function finalize(battle) {
  const result = getResult(battle);
  return { ...battle, result, status: result === WHITE_PAWN_BATTLE_RESULT.ACTIVE
    ? BATTLE_STATUS.ACTIVE
    : result === WHITE_PAWN_BATTLE_RESULT.DEFEAT ? BATTLE_STATUS.ABANDONED : BATTLE_STATUS.ELIMINATION,
    metadata: { ...battle.metadata, eliminationProgress: { count: countCapturedEnemies(battle), required: ENEMY_COORDINATES.length } } };
}

export function createWhitePawnGangBattle({ makemakeAura = null, now, goldRockChallenge = false } = {}) {
  const battle = createBattle({
    id: "white-pawn-gang-b6",
    pieces: createInitialPieces(),
    firstTurn: PIECE_COLORS.WHITE,
    metadata: {
      participantCharacterIds: ["joker-pawn", "makemake"],
      enemyPieceIds: ENEMY_COORDINATES.map(([coordinate]) => `white-pawn-guard-${coordinate}`),
      arenaId: "white-pawn-gang-arena",
      boardSize: { columns: 6, rows: 7 },
      makemakeAura: makemakeAura ?? undefined,
      eliminationProgress: { count: 0, required: ENEMY_COORDINATES.length },
      goldRockChallenge: Boolean(goldRockChallenge),
      ...(goldRockChallenge ? { goldRockCheckmateProgress: { count: 0, required: 10, matedPawnIds: [] } } : {}),
    },
  });
  if (Number.isFinite(now)) {
    battle.metadata.timerStartedAt = now;
    battle.metadata.timerDeadline = now + 180_000;
  }
  return {
    ...battle,
    result: WHITE_PAWN_BATTLE_RESULT.ACTIVE,
    board: {
      files: FILES, ranks: RANKS, size: { columns: 6, rows: 7 },
      mapArea: { from: "a6", to: "f12" },
      obstacles: [
        { square: "f1", mapCoordinate: "f6", type: "house" },
        { square: "f2", mapCoordinate: "f7", type: "house" },
        { square: "f3", mapCoordinate: "f8", type: "house" },
        { square: "b4", mapCoordinate: "b9", type: "house" },
        { square: "f4", mapCoordinate: "f9", type: "lake" },
        { square: "f5", mapCoordinate: "f10", type: "lake" },
      ],
    },
  };
}

export function getWhitePawnGangBattleLegalMoves(battle, pieceId) {
  if (!battle || battle.status !== BATTLE_STATUS.ACTIVE) return [];
  const piece = getPieceById(battle.pieces, pieceId);
  if (!piece || piece.color !== battle.turn || piece.status !== "active") return [];
  if (battle.metadata?.goldRockChallenge && battle.metadata.goldRockCheckmateProgress?.matedPawnIds?.includes(pieceId)) return [];
  return filterMakemakeAbilityRestrictions(battle, pieceId, getMoves(battle.pieces, pieceId));
}

export function playWhitePawnGangBattleMove(battle, pieceId, destination, options = {}) {
  if (!battle || battle.status !== BATTLE_STATUS.ACTIVE) throw new Error("A batalha dos Peões Brancos não está ativa.");
  if (!isArenaSquare(destination)) throw new Error("Essa casa está fora da arena ou contém um obstáculo.");
  if (!getWhitePawnGangBattleLegalMoves(battle, pieceId).includes(destination)) throw new Error("Movimento inválido ou bloqueado por um obstáculo.");
  const moved = performBattleMove(battle, pieceId, destination, options);
  const released = releaseMakemakeEffectsAfterMove(moved, pieceId);
  return battle.metadata?.goldRockChallenge ? finalizeGoldRockBattle(released) : finalize(released);
}

export function playWhitePawnGangMakemakeAbility(battle, abilityId, params = {}) {
  if (!battle || battle.status !== BATTLE_STATUS.ACTIVE) throw new Error("A batalha dos Peões Brancos não está ativa.");
  const destinations = [params.destination, ...(params.destinations ?? [])].filter(Boolean);
  if (destinations.some((square) => !isArenaSquare(square))) throw new Error("O poder não pode ocupar uma casa bloqueada ou fora da arena.");
  const next = performMakemakeAbility(battle, abilityId, params);
  return battle.metadata?.goldRockChallenge ? finalizeGoldRockBattle(next) : finalize(next);
}

export function chooseWhitePawnGangBotMove(battle) {
  if (!battle || battle.turn !== PIECE_COLORS.BLACK || battle.status !== BATTLE_STATUS.ACTIVE) return null;
  const matedPawnIds = new Set(battle.metadata?.goldRockCheckmateProgress?.matedPawnIds ?? []);
  const pawns = getActivePieces(battle.pieces).filter((piece) =>
    piece.color === PIECE_COLORS.BLACK && !matedPawnIds.has(piece.id)
  );
  const options = pawns.flatMap((piece) => getMoves(battle.pieces, piece.id)
    .map((destination) => ({ pieceId: piece.id, destination, capture: battle.pieces.some((target) =>
      target.status === "active" && target.color === PIECE_COLORS.WHITE && target.position === destination) })));
  if (!options.length) return null;
  const capture = options.find((option) => option.capture);
  if (capture) return capture;
  options.sort((a, b) => Number(b.destination[1]) - Number(a.destination[1]));
  return options[0];
}

export function updateWhitePawnGangBattleTimer(battle, now) {
  const updated = updateBattleTimer(battle, now);
  return updated.status === BATTLE_STATUS.TIME_EXPIRED
    ? { ...updated, result: WHITE_PAWN_BATTLE_RESULT.TIMEOUT }
    : updated;
}
export function getWhitePawnGangBattleTimer(battle, now) {
  return getBattleTimerSnapshot(battle, now);
}
export function getWhitePawnGangBattleActivePieces(battle) {
  return getActivePieces(battle.pieces);
}
export function skipWhitePawnGangBattleTurn(battle, reason = "no-legal-moves") {
  return finalize(skipBattleTurn(battle, reason));
}
