// Batalha conjunta dos Cavalos Pretos f20 e i23.
// O tabuleiro preserva a região original a13-o24 e seus obstáculos do mapa.
import { PIECE_TYPES, PIECE_COLORS, createPiece, getPieceById, getActivePieces } from "../chess/pieces.js";
import { performMakemakeAbility, filterMakemakeAbilityRestrictions, releaseMakemakeEffectsAfterMove } from "./makemakeAbilities.js?v=abilities11";
import { createBattle, performBattleMove, updateBattleTimer, getBattleTimerSnapshot, addBattleTimeBonus, BATTLE_STATUS, skipBattleTurn } from "./battleSystem.js?v=playerFirstRound01";

const FILES = "abcdefghijklmno";
const RANKS = Object.freeze(Array.from({ length: 12 }, (_, index) => String(index + 13)));
const HOUSE_SQUARES = Object.freeze([
  "h13","m13","n13","o13","h14","j16","k16","l16","m16",
  "f18","g18","h18","i18","o18","l19","o19","o20",
  "f21","g21","h21","i21","o21","f22","g22","h22","i22","j22",
]);
const LAKE_SQUARES = Object.freeze([
  "a13","c13","f13","g13","a14","c14","f14","a15","c15","f15","g15","h15","i15","j15","k15","l15","m15","n15","o15",
  "a16","c16","f16","g14","h16","i16","n16","o16","a17","c17","f17","g17","h17","i17","o17",
  "a18","c18","a19","c19","a20","c20","a21","c21","a22","c22","n22","o22",
]);
const OBSTACLES = Object.freeze([
  ...HOUSE_SQUARES.map((square) => ({ square, mapCoordinate: square, type: "house" })),
  ...LAKE_SQUARES.map((square) => ({ square, mapCoordinate: square, type: "lake" })),
  { square: "g16", mapCoordinate: "g16", type: "mountain" },
]);
const ENEMIES = Object.freeze(["black-horse-a-battle", "black-horse-b-battle"]);
const ENEMY_STARTS = Object.freeze({ "black-horse-a-battle": "f20", "black-horse-b-battle": "i23" });

// Esta arena usa coordenadas do mapa (a13-o24), fora do tabuleiro padrão
// a1-h8 validado por createPiece(). Mantemos a validação global intacta e
// adaptamos apenas as peças desta arena.
function createArenaPiece(data) {
  const piece = createPiece({ ...data, position: null });
  return { ...piece, position: data.position, status: "active" };
}
const isArenaSquare = (square) => typeof square === "string" &&
  /^[a-o](1[3-9]|2[0-4])$/.test(square) && !OBSTACLES.some((obstacle) => obstacle.square === square);
const FILE_INDEX = new Map([...FILES].map((file, index) => [file, index]));
const RANK_INDEX = new Map(RANKS.map((rank, index) => [rank, index]));
const KNIGHT_STEPS = [[2,1],[2,-1],[-2,1],[-2,-1],[1,2],[1,-2],[-1,2],[-1,-2]];
const ALL_DIRECTIONS = [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]];
const STRAIGHT_DIRECTIONS = [[1,0],[-1,0],[0,1],[0,-1]];
const DIAGONAL_DIRECTIONS = [[1,1],[1,-1],[-1,1],[-1,-1]];
function squareAt(file, rank) {
  if (file < 0 || file >= FILES.length || rank < 0 || rank >= RANKS.length) return null;
  return FILES[file] + RANKS[rank];
}
function movesFor(pieces, id) {
  const piece = pieces.find((entry) => entry.id === id && entry.status === "active");
  if (!piece) return [];
  const file = FILE_INDEX.get(piece.position[0]);
  const rank = RANK_INDEX.get(String(piece.position).slice(1));
  if (file === undefined || rank === undefined) return [];
  const moves = [];
  const occupant = (square) => pieces.find((entry) => entry.status === "active" && entry.position === square) ?? null;
  if (piece.type === PIECE_TYPES.KNIGHT) {
    for (const [dr, df] of KNIGHT_STEPS) {
      const square = squareAt(file + df, rank + dr);
      const target = square && isArenaSquare(square) ? occupant(square) : null;
      if (square && isArenaSquare(square) && (!target || target.color !== piece.color)) moves.push(square);
    }
    return moves;
  }
  if (piece.type === PIECE_TYPES.PAWN) {
    const direction = piece.attributes?.movementDirection ?? (piece.color === PIECE_COLORS.WHITE ? 1 : -1);
    const forward = squareAt(file, rank + direction);
    if (forward && isArenaSquare(forward) && !occupant(forward)) moves.push(forward);
    for (const fileOffset of [-1, 1]) {
      const diagonal = squareAt(file + fileOffset, rank + direction);
      const target = diagonal && isArenaSquare(diagonal) ? occupant(diagonal) : null;
      if (target && target.color !== piece.color) moves.push(diagonal);
    }
    return moves;
  }
  // Makemake: até 3 casas verticalmente pela coluna e 1 na diagonal.
  if (piece.type === PIECE_TYPES.MAGICIAN) {
    for (const dr of [-1, 1]) {
      for (let distance = 1; distance <= 3; distance += 1) {
        const square = squareAt(file, rank + dr * distance);
        if (!square || !isArenaSquare(square)) break;
        const target = occupant(square);
        if (target?.color === piece.color) break;
        moves.push(square);
        if (target) break;
      }
    }
    for (const [dr, df] of DIAGONAL_DIRECTIONS) {
      const square = squareAt(file + df, rank + dr);
      if (!square || !isArenaSquare(square)) continue;
      const target = occupant(square);
      if (!target || target.color !== piece.color) moves.push(square);
    }
    return moves;
  }
  const directions = piece.type === PIECE_TYPES.JESTER ? ALL_DIRECTIONS
    : piece.type === PIECE_TYPES.BISHOP ? DIAGONAL_DIRECTIONS : [];
  const maxDistance = piece.type === PIECE_TYPES.JESTER ? 3
    : Math.max(FILES.length, RANKS.length);
  for (const [dr, df] of directions) {
    for (let distance = 1; distance <= maxDistance; distance += 1) {
      const square = squareAt(file + df * distance, rank + dr * distance);
      if (!square || !isArenaSquare(square)) break;
      const target = occupant(square);
      if (target?.color === piece.color) break;
      moves.push(square);
      if (target) break;
    }
  }
  return moves;
}

export const BLACK_HORSE_PAIR_RESULT = Object.freeze({
  ACTIVE: "active", CHECKMATE: "checkmate", ELIMINATION: "elimination", TIMEOUT: "timeout", DEFEAT: "defeat",
});

function isThreatened(battle, target, position = target.position) {
  const pieces = battle.pieces
    .filter((piece) => !(piece.color === PIECE_COLORS.WHITE && piece.status === "active" && piece.position === position))
    .map((piece) => piece.id === target.id ? { ...piece, position } : piece);
  const simulated = { ...battle, pieces };
  return pieces.some((piece) => piece.color === PIECE_COLORS.WHITE && piece.status === "active" &&
    filterMakemakeAbilityRestrictions(simulated, piece.id, movesFor(pieces, piece.id)).includes(position));
}
function getSafeMoves(battle, target) {
  if (!target || target.status !== "active") return [];
  return filterMakemakeAbilityRestrictions(battle, target.id, movesFor(battle.pieces, target.id))
    .filter((destination) => !isThreatened(battle, target, destination));
}
function isMated(battle, target) {
  return target?.status === "active" && isThreatened(battle, target) && getSafeMoves(battle, target).length === 0;
}
function getProgress(battle, id) {
  return battle.metadata?.checkmateProgress?.[id] ?? { count: 0, required: 1 };
}
function countMates(battle, targetId, newlyMated) {
  if (!newlyMated) return battle;
  const current = getProgress(battle, targetId);
  return {
    ...battle,
    metadata: {
      ...battle.metadata,
      checkmateProgress: {
        ...battle.metadata.checkmateProgress,
        [targetId]: { ...current, count: Math.min(1, current.count + 1) },
      },
    },
  };
}
function createInitialPieces() {
  return [
    createArenaPiece({ id: ENEMIES[0], type: PIECE_TYPES.KNIGHT, color: PIECE_COLORS.BLACK,
      position: "f20", name: "Cavalo Preto A",
      attributes: { mapCoordinate: "f20", storedXP: 371, storedGCC: 15, arenaId: "black-horse-pair-a13-o24" } }),
    createArenaPiece({ id: ENEMIES[1], type: PIECE_TYPES.KNIGHT, color: PIECE_COLORS.BLACK,
      position: "i23", name: "Cavalo Preto B",
      attributes: { mapCoordinate: "i23", storedXP: 371, storedGCC: 15, arenaId: "black-horse-pair-a13-o24" } }),
    createArenaPiece({ id: "joker-pawn-battle", type: PIECE_TYPES.JESTER, color: PIECE_COLORS.WHITE,
      position: "d14", name: "Joker Pawn", attributes: { characterId: "joker-pawn", arenaId: "black-horse-pair-a13-o24" } }),
    createArenaPiece({ id: "makemake-battle", type: PIECE_TYPES.MAGICIAN, color: PIECE_COLORS.WHITE,
      position: "e14", name: "Makemake", attributes: { characterId: "makemake", arenaId: "black-horse-pair-a13-o24" } }),
  ];
}
function finalize(battle) {
  const a = getPieceById(battle.pieces, ENEMIES[0]);
  const b = getPieceById(battle.pieces, ENEMIES[1]);
  const aCaptured = a?.status === "captured";
  const bCaptured = b?.status === "captured";
  const progress = battle.metadata.checkmateProgress;
  const result = [a, b].some((piece) => piece?.status === "captured" && piece.color === PIECE_COLORS.BLACK)
    ? aCaptured && bCaptured ? BLACK_HORSE_PAIR_RESULT.ELIMINATION : BLACK_HORSE_PAIR_RESULT.ACTIVE
    : progress[ENEMIES[0]].count >= 1 && progress[ENEMIES[1]].count >= 1
      ? BLACK_HORSE_PAIR_RESULT.CHECKMATE
      : BLACK_HORSE_PAIR_RESULT.ACTIVE;
  return {
    ...battle, result,
    status: result === BLACK_HORSE_PAIR_RESULT.ACTIVE ? BATTLE_STATUS.ACTIVE
      : result === BLACK_HORSE_PAIR_RESULT.DEFEAT ? BATTLE_STATUS.ABANDONED
      : result === BLACK_HORSE_PAIR_RESULT.ELIMINATION ? BATTLE_STATUS.ELIMINATION : BATTLE_STATUS.CHECKMATE,
    metadata: {
      ...battle.metadata,
      checkmateProgress: progress,
      enemyPieceIds: ENEMIES,
      defeatedHorseIds: ENEMIES.filter((id) => getPieceById(battle.pieces, id)?.status === "captured"),
    },
  };
}
function isPlayerDefeated(battle) {
  return ["joker-pawn-battle", "makemake-battle"].some((id) => getPieceById(battle.pieces, id)?.status === "captured");
}

export function createBlackHorsePairBattle({ makemakeAura = null, now } = {}) {
  const battle = createBattle({
    id: "black-horse-pair-a13-o24",
    pieces: createInitialPieces(),
    firstTurn: PIECE_COLORS.WHITE,
    metadata: {
      participantCharacterIds: ["joker-pawn", "makemake"],
      arenaId: "black-horse-pair-a13-o24",
      boardSize: { columns: 15, rows: 12 },
      durationSeconds: 180,
      makemakeAura: makemakeAura ?? undefined,
      enemyPieceIds: ENEMIES,
      checkmateProgress: {
        [ENEMIES[0]]: { count: 0, required: 1 },
        [ENEMIES[1]]: { count: 0, required: 1 },
      },
    },
  });
  if (Number.isFinite(now)) {
    battle.metadata.timerStartedAt = now;
    battle.metadata.timerDeadline = now + 180_000;
  }
  return {
    ...battle, result: BLACK_HORSE_PAIR_RESULT.ACTIVE,
    board: {
      files: FILES, ranks: RANKS, size: { columns: 15, rows: 12 },
      mapArea: { from: "a13", to: "o24" },
      obstacles: OBSTACLES,
    },
  };
}

export function getBlackHorsePairBattleLegalMoves(battle, pieceId) {
  if (!battle || battle.status !== BATTLE_STATUS.ACTIVE) return [];
  const piece = getPieceById(battle.pieces, pieceId);
  if (!piece || piece.color !== battle.turn || piece.status !== "active") return [];
  return filterMakemakeAbilityRestrictions(battle, pieceId, movesFor(battle.pieces, pieceId));
}
function updateMateCounters(before, after, playerMove) {
  if (!playerMove) return { battle: after, newlyMatedIds: [] };
  let next = after;
  const newlyMatedIds = [];
  for (const id of ENEMIES) {
    const target = getPieceById(next.pieces, id);
    const wasMated = isMated(before, getPieceById(before.pieces, id));
    const nowMated = isMated(next, target);
    if (nowMated && !wasMated) newlyMatedIds.push(id);
    next = countMates(next, id, nowMated && !wasMated);
  }
  return { battle: next, newlyMatedIds };
}
function resetFormationAfterMate(battle, newlyMatedIds, winningPieceId) {
  if (!newlyMatedIds.length) return battle;
  const used = new Set();
  const activePieces = battle.pieces.filter((piece) => piece.status === "active");
  const nextPositions = new Map();

  // Protagonistas e aliados retornam às casas iniciais da batalha.
  // Apenas os dois Cavalos Pretos são reposicionados aleatoriamente.
  const initialPositions = battle.metadata?.initialPiecePositions ?? {};
  const friendlyPieces = activePieces.filter((piece) => !ENEMIES.includes(piece.id));
  const friendlyPositions = new Map();
  for (const piece of friendlyPieces) {
    const initialPosition = initialPositions[piece.id] ?? piece.position;
    if (initialPosition) friendlyPositions.set(piece.id, initialPosition);
    if (initialPosition) used.add(initialPosition);
  }

  const distanceToFriendly = (square) => {
    const file = FILES.indexOf(square[0]);
    const rank = RANKS.indexOf(String(square).slice(1));
    if (file < 0 || rank < 0) return -1;
    if (!friendlyPieces.length) return Number.POSITIVE_INFINITY;
    return Math.min(...friendlyPieces.map((ally) => {
      const position = friendlyPositions.get(ally.id) ?? ally.position;
      const allyFile = FILES.indexOf(position[0]);
      const allyRank = RANKS.indexOf(String(position).slice(1));
      return Math.abs(file - allyFile) + Math.abs(rank - allyRank);
    }));
  };

  for (const piece of activePieces) {
    if (!ENEMIES.includes(piece.id)) continue;
    const previous = piece.position;
    let candidates = [...FILES].flatMap((file) => RANKS.map((rank) => file + rank))
      .filter((square) => isArenaSquare(square) && !used.has(square) && square !== previous);
    if (!candidates.length) {
      candidates = [...FILES].flatMap((file) => RANKS.map((rank) => file + rank))
        .filter((square) => isArenaSquare(square) && !used.has(square));
    }
    if (!candidates.length) continue;

    // Mantém os inimigos preferencialmente a 4 casas dos aliados; depois 3.
    const atFour = candidates.filter((square) => distanceToFriendly(square) >= 4);
    const atThree = candidates.filter((square) => distanceToFriendly(square) >= 3);
    let preferred = atFour.length ? atFour : atThree.length ? atThree : candidates;
    if (!atFour.length && !atThree.length) {
      const maxDistance = Math.max(...preferred.map(distanceToFriendly));
      preferred = preferred.filter((square) => distanceToFriendly(square) === maxDistance);
    }
    const destination = preferred[Math.floor(Math.random() * preferred.length)];
    nextPositions.set(piece.id, destination);
    used.add(destination);
  }

  const nextPieces = battle.pieces.map((piece) => {
    if (friendlyPositions.has(piece.id)) {
      return { ...piece, position: friendlyPositions.get(piece.id) };
    }
    return nextPositions.has(piece.id) ? { ...piece, position: nextPositions.get(piece.id) } : piece;
  });
  const progress = battle.metadata.checkmateProgress;
  const remaining = ENEMIES.reduce((total, id) =>
    total + Math.max(0, progress[id].required - progress[id].count), 0);
  const names = newlyMatedIds.map((id) => id === ENEMIES[0] ? "Cavalo Preto A" : "Cavalo Preto B");
  const notice = `${names.join(" e ")} ${names.length > 1 ? "receberam" : "recebeu"} xeque-mate! Restam ${remaining} xeques-mates para vencer.`;
  const indicators = newlyMatedIds.map((id) => ({
    symbol: "💔",
    label: `Xeque-mate em ${id === ENEMIES[0] ? "Cavalo Preto A" : "Cavalo Preto B"}`,
    pieceIds: [id],
    priority: 10,
    duration: 3200,
  }));
  indicators.push({
    symbol: "🌟", label: "Lance extraordinário: xeque-mate",
    pieceIds: [winningPieceId], priority: 11, duration: 3200,
  });
  const rewardedBattle = addBattleTimeBonus(battle, newlyMatedIds.length);
  const lastEvaluation = {
    ...(battle.lastEvaluation ?? {}),
    indicators: [...(battle.lastEvaluation?.indicators ?? []), ...indicators],
    analyzedAt: Date.now(),
    movedPieceId: winningPieceId,
  };
  const completedBothHorses = ENEMIES.every((id) =>
    progress[id].count >= progress[id].required
  );
  if (completedBothHorses) {
    return {
      ...rewardedBattle,
      metadata: { ...rewardedBattle.metadata, preVictoryNotice: notice },
      lastEvaluation,
    };
  }
  return {
    ...rewardedBattle,
    pieces: nextPieces,
    // O xeque-mate encerra a rodada; a próxima começa pelo jogador.
    turn: PIECE_COLORS.WHITE,
    metadata: {
      ...rewardedBattle.metadata,
      battleRound: (battle.metadata.battleRound ?? 1) + 1,
      roundTransitionFromPositions: Object.fromEntries(
        battle.pieces.filter((piece) => piece.status === "active").map((piece) => [piece.id, piece.position])
      ),
      preVictoryNotice: notice,
    },
    lastEvaluation,
  };
}

export function playBlackHorsePairBattleMove(battle, pieceId, destination, options = {}) {
  if (!battle || battle.status !== BATTLE_STATUS.ACTIVE) throw new Error("A batalha dos Cavalos Pretos não está ativa.");
  if (!isArenaSquare(destination)) throw new Error("O destino está fora da arena ou bloqueado por uma construção/laguinho.");
  if (!getBlackHorsePairBattleLegalMoves(battle, pieceId).includes(destination)) throw new Error("Movimento inválido ou bloqueado.");
  const moved = performBattleMove(battle, pieceId, destination, {
    ...options,
    legalMoves: getBlackHorsePairBattleLegalMoves(battle, pieceId),
    allowCustomCoordinates: true,
  });
  const released = releaseMakemakeEffectsAfterMove(moved, pieceId);
  const cleanNotice = { ...released, metadata: { ...released.metadata, preVictoryNotice: battle.turn === PIECE_COLORS.WHITE ? null : battle.metadata?.preVictoryNotice ?? null } };
  const { battle: counted, newlyMatedIds } = updateMateCounters(
    battle, cleanNotice, battle.turn === PIECE_COLORS.WHITE
  );
  const next = resetFormationAfterMate(counted, newlyMatedIds, pieceId);
  const finalized = finalize(next);
  if (isPlayerDefeated(finalized)) return { ...finalized, result: BLACK_HORSE_PAIR_RESULT.DEFEAT, status: BATTLE_STATUS.ABANDONED };
  return finalized;
}
export function playBlackHorsePairMakemakeAbility(battle, abilityId, params = {}) {
  if (!battle || battle.status !== BATTLE_STATUS.ACTIVE) throw new Error("A batalha dos Cavalos Pretos não está ativa.");
  const destinations = [params.destination, ...(params.destinations ?? [])].filter(Boolean);
  if (destinations.some((square) => !isArenaSquare(square))) throw new Error("O poder não pode ocupar obstáculos ou sair da arena.");
  const usedAbility = performMakemakeAbility(battle, abilityId, params);
  const cleanNotice = { ...usedAbility, metadata: { ...usedAbility.metadata, preVictoryNotice: null } };
  const { battle: counted, newlyMatedIds } = updateMateCounters(battle, cleanNotice, true);
  const winningPieceId = usedAbility.lastAbility?.pieceId ?? "makemake-battle";
  const next = resetFormationAfterMate(counted, newlyMatedIds, winningPieceId);
  const finalized = finalize(next);
  if (isPlayerDefeated(finalized)) return { ...finalized, result: BLACK_HORSE_PAIR_RESULT.DEFEAT, status: BATTLE_STATUS.ABANDONED };
  return finalized;
}
export function chooseBlackHorsePairBotMove(battle) {
  if (!battle || battle.turn !== PIECE_COLORS.BLACK || battle.status !== BATTLE_STATUS.ACTIVE) return null;
  const options = ENEMIES.flatMap((id) => {
    const horse = getPieceById(battle.pieces, id);
    if (!horse || horse.status !== "active" || isMated(battle, horse)) return [];
    return filterMakemakeAbilityRestrictions(battle, id, movesFor(battle.pieces, id)).map((destination) => ({
      pieceId: id, destination,
      capture: battle.pieces.some((piece) => piece.status === "active" &&
        piece.color === PIECE_COLORS.WHITE && piece.position === destination),
    }));
  });
  if (!options.length) return null;

  // A IA prioriza destinos fora do alcance de todas as peças brancas.
  // Se não houver nenhuma casa segura, ainda faz um movimento possível.
  const safeOptions = options.filter((option) => {
    const horse = getPieceById(battle.pieces, option.pieceId);
    return horse && !isThreatened(battle, horse, option.destination);
  });
  const candidates = safeOptions.length ? safeOptions : options;

  // Capturas continuam tendo prioridade, mas nunca sobre uma casa insegura
  // quando existe ao menos uma alternativa segura.
  return candidates.find((option) => option.capture) ??
    candidates[Math.floor(Math.random() * candidates.length)];
}
export function updateBlackHorsePairBattleTimer(battle, now) {
  const updated = updateBattleTimer(battle, now);
  return updated.status === BATTLE_STATUS.TIME_EXPIRED
    ? { ...updated, result: BLACK_HORSE_PAIR_RESULT.TIMEOUT } : updated;
}
export function getBlackHorsePairBattleTimer(battle, now) {
  return getBattleTimerSnapshot(battle, now);
}
export function skipBlackHorsePairBattleTurn(battle, reason = "no-legal-moves") {
  const skipped = skipBattleTurn(battle, reason);
  return finalize(skipped);
}
export function getBlackHorsePairBattleActivePieces(battle) {
  return getActivePieces(battle.pieces);
}
