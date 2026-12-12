// modules/battle/makemakeAbilities.js
// Regras compartilhadas dos cinco poderes de Makemake em todas as arenas.

import { PIECE_COLORS } from "../chess/pieces.js";
import { spendMakemakeAura } from "./makemakeAura.js?v=auraSystem03";

export const MAKEMAKE_ABILITIES = Object.freeze({
  tentaculada: Object.freeze({ name: "Tentaculada", cost: 3 }),
  ilusionismo: Object.freeze({ name: "Ilusionismo", cost: 8 }),
  extensaoSombria: Object.freeze({ name: "Extensão Sombria", cost: 6 }),
  truque: Object.freeze({ name: "Truque", cost: 5 }),
  aprisionamento: Object.freeze({ name: "Aprisionamento", cost: 7 }),
});

function activePiece(pieces, id) {
  return pieces.find((piece) => piece.id === id && piece.status === "active") ?? null;
}
function isMakemake(piece) {
  return piece?.attributes?.characterId === "makemake" || piece?.id === "makemake-battle";
}
function coordinates(square, files, ranks) {
  if (typeof square !== "string") return null;
  const file = files.indexOf(square[0]);
  const rank = ranks.indexOf(String(square).slice(1));
  if (file < 0 || rank < 0 || rank >= ranks.length) return null;
  return { file, rank };
}
function squareAt(file, rank, files, ranks) {
  if (file < 0 || rank < 0 || file >= files.length || rank >= ranks.length) return null;
  return files[file] + ranks[rank];
}
function occupantAt(pieces, square) {
  return pieces.find((piece) => piece.status === "active" && piece.position === square) ?? null;
}
function alignedPath(from, to, files, ranks) {
  const a = coordinates(from, files, ranks);
  const b = coordinates(to, files, ranks);
  if (!a || !b || from === to) return null;
  const df = b.file - a.file;
  const dr = b.rank - a.rank;
  if (df !== 0 && dr !== 0 && Math.abs(df) !== Math.abs(dr)) return null;
  const steps = Math.max(Math.abs(df), Math.abs(dr));
  const squares = [];
  for (let step = 1; step <= steps; step += 1) {
    squares.push(squareAt(a.file + Math.sign(df) * step, a.rank + Math.sign(dr) * step, files, ranks));
  }
  return squares;
}
function blockedSquares(battle) {
  return new Set([
    ...(battle.board?.obstacles ?? []).map((obstacle) => obstacle.square),
    ...(battle.metadata?.darkBarriers ?? []),
  ]);
}
function requireEmptySquare(battle, pieces, square, files, ranks) {
  if (!coordinates(square, files, ranks)) throw new Error("A casa escolhida está fora da arena.");
  if (occupantAt(pieces, square)) throw new Error("O destino precisa estar vazio.");
  if (blockedSquares(battle).has(square)) throw new Error("Essa casa está bloqueada por um obstáculo ou tentáculo.");
}
function nextTurn(battle, pieces, abilityId, details, aura) {
  const nextTurn = battle.turn === PIECE_COLORS.WHITE ? PIECE_COLORS.BLACK : PIECE_COLORS.WHITE;
  const historyEntry = {
    type: "ability", abilityId, playedBy: battle.turn, details: { ...details },
    turnNumber: battle.moveHistory.length + 1, timestamp: Date.now(),
  };
  return {
    ...battle, pieces, turn: nextTurn,
    metadata: {
      ...battle.metadata,
      makemakeAura: aura,
      darkBarriers: abilityId === "extensaoSombria"
        ? [...new Set([...(battle.metadata?.darkBarriers ?? []), ...details.squares])]
        : battle.metadata?.darkBarriers ?? [],
      darkTentacles: abilityId === "extensaoSombria"
        ? [...(battle.metadata?.darkTentacles ?? []), {
            id: `dark-tentacle-${Date.now()}`,
            from: details.makemakePosition,
            to: details.destination,
            squares: [...details.squares],
          }]
        : battle.metadata?.darkTentacles ?? [],
      illusions: abilityId === "ilusionismo"
        ? [...(battle.metadata?.illusions ?? []), ...details.illusions]
        : battle.metadata?.illusions ?? [],
      trappedPieceId: abilityId === "aprisionamento"
        ? details.trappedPieceId
        : battle.metadata?.trappedPieceId ?? null,
    },
    moveHistory: [...battle.moveHistory, historyEntry],
    lastAbility: { abilityId, ...details, timestamp: Date.now() },
    updatedAt: Date.now(),
  };
}

export function performMakemakeAbility(battle, abilityId, params = {}) {
  if (!battle || battle.status !== "active") throw new Error("A batalha não está ativa.");
  if (battle.turn !== PIECE_COLORS.WHITE) throw new Error("Makemake só pode usar poderes no turno aliado.");
  const makemakeId = battle.pieces.find((piece) => piece.status === "active" && isMakemake(piece))?.id;
  if (!makemakeId) throw new Error("Makemake não está presente nesta batalha.");
  if (!Object.hasOwn(MAKEMAKE_ABILITIES, abilityId)) throw new Error("Poder de Makemake desconhecido.");

  const files = battle.board?.files ?? "abcde";
  const ranks = battle.board?.ranks ?? "12345";
  const pieces = battle.pieces.map((piece) => ({ ...piece, attributes: { ...piece.attributes } }));
  const makemake = activePiece(pieces, makemakeId);
  const aura = spendMakemakeAura(battle.metadata?.makemakeAura, abilityId);
  const details = {};

  if (abilityId === "tentaculada") {
    const target = activePiece(pieces, params.pieceId);
    if (!target || isMakemake(target)) throw new Error("Escolha uma peça ativa diferente de Makemake.");
    requireEmptySquare(battle, pieces, params.destination, files, ranks);
    const previousPosition = target.position;
    target.position = params.destination;
    details.pieceId = target.id;
    details.from = previousPosition;
    details.destination = params.destination;
    details.makemakePosition = makemake.position;
  } else if (abilityId === "ilusionismo") {
    const target = activePiece(pieces, params.pieceId);
    if (!target) throw new Error("Escolha uma peça ativa para copiar.");
    const requestedDestinations = Array.isArray(params.destinations)
      ? params.destinations : [params.destination];
    const destinations = [...new Set(requestedDestinations.filter(Boolean))].slice(0, 2);
    if (destinations.length < 1) throw new Error("Escolha pelo menos uma casa vazia para criar uma cópia.");
    for (const square of destinations) requireEmptySquare(battle, pieces, square, files, ranks);
    const originalPosition = target.position;
    const positions = [originalPosition, ...destinations];
    const truePosition = params.trueDestination && positions.includes(params.trueDestination)
      ? params.trueDestination : positions[Math.floor(Math.random() * positions.length)];
    target.position = truePosition;
    const illusions = positions.filter((square) => square !== truePosition).map((square, index) => ({
      id: `illusion-${target.id}-${Date.now()}-${index}`,
      sourcePieceId: target.id, type: target.type, color: target.color, name: target.name,
      position: square, fake: true, createdBy: "makemake", revealed: false,
    }));
    details.pieceId = target.id;
    details.from = originalPosition;
    details.illusions = illusions;
    details.truePosition = truePosition;
    if (isMakemake(target)) {
      battle = { ...battle, metadata: { ...battle.metadata, darkBarriers: [], darkTentacles: [], trappedPieceId: null } };
    }
  } else if (abilityId === "extensaoSombria") {
    const endpoint = params.destination;
    const path = alignedPath(makemake.position, endpoint, files, ranks);
    if (!path) throw new Error("Escolha uma casa em linha reta ou diagonal para estender o tentáculo.");
    if (path.some((square) => occupantAt(pieces, square))) {
      throw new Error("Os tentáculos não podem atravessar peças.");
    }
    const blocked = blockedSquares(battle);
    if (path.some((square) => blocked.has(square))) throw new Error("Esse caminho já está ocupado por um obstáculo ou tentáculo.");
    details.squares = path;
    details.makemakePosition = makemake.position;
    details.destination = endpoint;
  } else if (abilityId === "truque") {
    requireEmptySquare(battle, pieces, params.destination, files, ranks);
    details.from = makemake.position;
    details.destination = params.destination;
    // Teletransporte altera a posição lógica de imediato; a arena reproduz
    // o desaparecimento e reaparecimento sem animação de caminhada.
    makemake.position = params.destination;
    delete makemake.attributes?.trappedPieceId;
    return nextTurn({
      ...battle,
      metadata: { ...battle.metadata, trappedPieceId: null, darkBarriers: [], darkTentacles: [] },
    }, pieces, abilityId, details, aura);
  } else if (abilityId === "aprisionamento") {
    const target = activePiece(pieces, params.pieceId);
    if (!target || target.color === makemake.color) throw new Error("Escolha uma peça adversária ativa.");
    if (battle.metadata?.trappedPieceId) throw new Error("Já existe uma peça aprisionada.");
    const path = alignedPath(makemake.position, target.position, files, ranks);
    if (!path || path.length === 0) throw new Error("O alvo precisa estar em linha reta ou diagonal em relação a Makemake.");
    if (path.slice(0, -1).some((square) => occupantAt(pieces, square))) {
      throw new Error("Não é possível aprisionar através de outra peça.");
    }
    details.trappedPieceId = target.id;
    details.position = target.position;
    details.makemakePosition = makemake.position;
  }
  return nextTurn(battle, pieces, abilityId, details, aura);
}

export function filterMakemakeAbilityRestrictions(battle, pieceId, legalMoves) {
  const piece = activePiece(battle?.pieces ?? [], pieceId);
  let moves = [...legalMoves];
  const barriers = new Set(battle?.metadata?.darkBarriers ?? []);
  if (barriers.size && piece) {
    const files = battle.board?.files ?? "abcde";
    const ranks = battle.board?.ranks ?? "12345";
    moves = moves.filter((destination) => {
      if (barriers.has(destination)) return false;
      const path = alignedPath(piece.position, destination, files, ranks);
      return !path || !path.some((square) => barriers.has(square));
    });
  }
  if (battle?.metadata?.trappedPieceId === pieceId) return [];
  return moves;
}

export function releaseMakemakeEffectsAfterMove(battle, movedPieceId) {
  const piece = activePiece(battle?.pieces ?? [], movedPieceId);
  if (!piece || !isMakemake(piece)) return battle;
  if (!battle.metadata?.darkBarriers?.length && !battle.metadata?.trappedPieceId) return battle;
  return {
    ...battle,
    metadata: { ...battle.metadata, darkBarriers: [], darkTentacles: [], trappedPieceId: null },
  };
}
