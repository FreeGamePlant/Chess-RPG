// modules/battle/makemakeAbilities.js
// Regras exclusivas dos cinco poderes de Makemake.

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
  const rank = Number(square.slice(1)) - 1;
  if (file < 0 || rank < 0 || rank >= ranks.length || !ranks.includes(String(rank + 1))) return null;
  return { file, rank };
}

function squareAt(file, rank, files, ranks) {
  if (file < 0 || rank < 0 || file >= files.length || rank >= ranks.length) return null;
  return files[file] + String(rank + 1);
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
  const fileStep = Math.sign(df);
  const rankStep = Math.sign(dr);
  const squares = [];
  for (let step = 1; step <= steps; step += 1) {
    squares.push(squareAt(a.file + fileStep * step, a.rank + rankStep * step, files, ranks));
  }
  return squares;
}

function requireEmptySquare(pieces, square, files, ranks) {
  if (!coordinates(square, files, ranks)) throw new Error("A casa escolhida está fora da arena.");
  if (occupantAt(pieces, square)) throw new Error("O destino precisa estar vazio.");
}

function nextTurn(battle, pieces, abilityId, details, aura) {
  const nextTurn = battle.turn === PIECE_COLORS.WHITE ? PIECE_COLORS.BLACK : PIECE_COLORS.WHITE;
  const historyEntry = {
    type: "ability",
    abilityId,
    playedBy: battle.turn,
    details: { ...details },
    turnNumber: battle.moveHistory.length + 1,
    timestamp: Date.now(),
  };
  return {
    ...battle,
    pieces,
    turn: nextTurn,
    metadata: {
      ...battle.metadata,
      makemakeAura: aura,
      darkBarriers: abilityId === "extensaoSombria"
        ? [...(battle.metadata?.darkBarriers ?? []), ...details.squares]
        : battle.metadata?.darkBarriers ?? [],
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
    if (!target) throw new Error("Escolha uma peça ativa para reposicionar.");
    requireEmptySquare(pieces, params.destination, files, ranks);
    const path = alignedPath(target.position, params.destination, files, ranks);
    if (!path) throw new Error("O tentáculo precisa seguir uma linha reta ou diagonal.");
    if (path.slice(0, -1).some((square) => occupantAt(pieces, square))) {
      throw new Error("O tentáculo não pode atravessar outra peça.");
    }
    const previousPosition = target.position;
    target.position = params.destination;
    details.pieceId = target.id;
    details.from = previousPosition;
    details.destination = params.destination;
    if (isMakemake(target)) {
      battle = { ...battle, metadata: { ...battle.metadata, darkBarriers: [], trappedPieceId: null } };
    }
  } else if (abilityId === "ilusionismo") {
    const target = activePiece(pieces, params.pieceId);
    if (!target) throw new Error("Escolha uma peça ativa para copiar.");
    const requestedDestinations = Array.isArray(params.destinations)
      ? params.destinations
      : [params.destination];
    const destinations = [...new Set(requestedDestinations.filter(Boolean))].slice(0, 2);
    if (destinations.length < 1) throw new Error("Escolha pelo menos uma casa vazia para criar uma cópia.");
    for (const square of destinations) requireEmptySquare(pieces, square, files, ranks);
    const originalPosition = target.position;
    const positions = [originalPosition, ...destinations];
    const truePosition = params.trueDestination && positions.includes(params.trueDestination)
      ? params.trueDestination
      : positions[Math.floor(Math.random() * positions.length)];
    target.position = truePosition;
    const illusions = positions.filter((square) => square !== truePosition).map((square, index) => ({
      id: `illusion-${target.id}-${Date.now()}-${index}`,
      sourcePieceId: target.id,
      type: target.type,
      color: target.color,
      name: target.name,
      position: square,
      fake: true,
      createdBy: "makemake",
    }));
    details.pieceId = target.id;
    details.illusions = illusions;
    details.truePosition = truePosition;
    if (isMakemake(target)) {
      battle = { ...battle, metadata: { ...battle.metadata, darkBarriers: [], trappedPieceId: null } };
    }
  } else if (abilityId === "extensaoSombria") {
    const endpoint = params.destination;
    const path = alignedPath(makemake.position, endpoint, files, ranks);
    if (!path || path.length > 3) throw new Error("A barreira pode alcançar até três casas em linha reta ou diagonal.");
    if (path.some((square) => occupantAt(pieces, square))) {
      throw new Error("Os tentáculos não podem atravessar peças.");
    }
    const existing = new Set(battle.metadata?.darkBarriers ?? []);
    if (path.some((square) => existing.has(square))) throw new Error("Já existe uma barreira nesse caminho.");
    details.squares = path;
    details.makemakePosition = makemake.position;
  } else if (abilityId === "truque") {
    requireEmptySquare(pieces, params.destination, files, ranks);
    details.from = makemake.position;
    details.destination = params.destination;
    makemake.position = params.destination;
    delete makemake.attributes?.trappedPieceId;
    return nextTurn({
      ...battle,
      metadata: { ...battle.metadata, trappedPieceId: null, darkBarriers: [] },
    }, pieces, abilityId, details, aura);
  } else if (abilityId === "aprisionamento") {
    const target = activePiece(pieces, params.pieceId);
    if (!target || target.color === makemake.color) throw new Error("Escolha uma peça adversária ativa.");
    if (battle.metadata?.trappedPieceId) throw new Error("Já existe uma peça aprisionada.");
    const path = alignedPath(makemake.position, target.position, files, ranks);
    if (!path || path.length > 3) throw new Error("O alvo precisa estar a até três casas, em linha reta ou diagonal.");
    if (path.slice(0, -1).some((square) => occupantAt(pieces, square))) {
      throw new Error("Não é possível aprisionar através de outra peça.");
    }
    details.trappedPieceId = target.id;
    details.position = target.position;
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
    metadata: {
      ...battle.metadata,
      darkBarriers: [],
      trappedPieceId: null,
    },
  };
}
