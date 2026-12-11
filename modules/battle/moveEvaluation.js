// modules/battle/moveEvaluation.js
// Avaliação tática pós-jogada e avisos associados às peças.
// A análise é heurística: prioriza ameaças concretas, capturas e xeque.

import { PIECE_TYPES } from "../chess/pieces.js";
import { getPseudoLegalMoves } from "../chess/movement.js";
import { isKingInCheck, isCheckmate } from "../chess/chessRules.js";

const MATERIAL_VALUE = Object.freeze({
  [PIECE_TYPES.PAWN]: 1,
  [PIECE_TYPES.JOKER_PAWN]: 3,
  [PIECE_TYPES.KNIGHT]: 3,
  [PIECE_TYPES.BISHOP]: 3,
  [PIECE_TYPES.ROOK]: 5,
  [PIECE_TYPES.QUEEN]: 9,
  [PIECE_TYPES.JESTER]: 7,
  [PIECE_TYPES.JOKER]: 7,
  [PIECE_TYPES.WIZARD]: 7,
  [PIECE_TYPES.MAGICIAN]: 8,
  [PIECE_TYPES.CARDINAL]: 6,
  [PIECE_TYPES.KING]: 100,
});

const SPECIAL_LEADERS = new Set([
  PIECE_TYPES.KING,
  PIECE_TYPES.JOKER_PAWN,
  PIECE_TYPES.MAGICIAN,
]);

function active(pieces) {
  return pieces.filter((piece) => piece.status === "active");
}

function pieceAt(pieces, square) {
  return pieces.find((piece) => piece.status === "active" && piece.position === square) ?? null;
}

function attacksFrom(pieces, piece) {
  try {
    return getPseudoLegalMoves(pieces, piece.id)
      .map((square) => pieceAt(pieces, square))
      .filter((target) => target && target.color !== piece.color);
  } catch {
    return [];
  }
}

function isDefended(pieces, target) {
  return active(pieces).some((piece) => piece.color === target.color &&
    piece.id !== target.id && (() => {
      try { return getPseudoLegalMoves(pieces, piece.id).includes(target.position); }
      catch { return false; }
    })());
}

function isAttacked(pieces, target) {
  return active(pieces).some((piece) => piece.color !== target.color &&
    (() => {
      try { return getPseudoLegalMoves(pieces, piece.id).includes(target.position); }
      catch { return false; }
    })());
}

function hasBothKings(pieces) {
  return ["white", "black"].every((color) =>
    active(pieces).filter((piece) => piece.color === color && piece.type === PIECE_TYPES.KING).length === 1
  );
}

function indicator(symbol, label, pieceIds, priority = 1) {
  return { symbol, label, pieceIds: [...new Set(pieceIds.filter(Boolean))], priority, duration: 2600 };
}

function findForks(pieces, attackerColor) {
  const forks = [];
  for (const attacker of active(pieces).filter((piece) => piece.color === attackerColor)) {
    const targets = attacksFrom(pieces, attacker);
    const valuable = targets.filter((target) => (MATERIAL_VALUE[target.type] ?? 1) >= 3);
    if (valuable.length >= 2) {
      forks.push({ attacker, targets: valuable });
    }
  }
  return forks;
}

export function evaluateChessMove({ beforePieces, afterPieces, movedPieceId, moverColor }) {
  if (!Array.isArray(beforePieces) || !Array.isArray(afterPieces) ||
      !["white", "black"].includes(moverColor)) {
    throw new TypeError("Informe as posições anterior/posterior e a cor que jogou.");
  }

  const before = active(beforePieces);
  const after = active(afterPieces);
  const enemyColor = moverColor === "white" ? "black" : "white";
  const movedPiece = after.find((piece) => piece.id === movedPieceId);
  const indicators = [];

  const captured = before.filter((piece) =>
    !after.some((next) => next.id === piece.id && next.status === "active")
  );
  for (const lost of captured) {
    // O jogador controla o lado branco; o aviso de perda da rainha
    // acompanha a rainha aliada mesmo quando o adversário faz a captura.
    if (lost.color === "white" && lost.type === PIECE_TYPES.QUEEN) {
      indicators.push(indicator("🛘", "Rainha aliada eliminada", [lost.id], 5));
    }
  }

  const alliedQueenThreats = after
    .filter((piece) => piece.color === "white")
    .flatMap((attacker) => attacksFrom(after, attacker)
      .filter((target) => target.color === "black" && target.type === PIECE_TYPES.QUEEN)
      .map((target) => ({ attacker, target })));
  for (const threat of alliedQueenThreats) {
    indicators.push(indicator("🗻", "Rainha adversária ameaçada", [threat.target.id, threat.attacker.id], 5));
  }

  const enemyForks = findForks(after, enemyColor);
  for (const fork of enemyForks) {
    const targets = fork.targets.filter((piece) => piece.color === moverColor);
    if (targets.length >= 2) {
      indicators.push(indicator("❗🍴", "Garfada do inimigo", [fork.attacker.id, ...targets.map((piece) => piece.id)], 5));
    }
  }

  const ownForks = findForks(after, moverColor);
  for (const fork of ownForks) {
    const targets = fork.targets.filter((piece) => piece.color === enemyColor);
    if (targets.length >= 2) {
      indicators.push(indicator("🍴", "Oportunidade de garfada", [fork.attacker.id, ...targets.map((piece) => piece.id)], 4));
    }
  }

  for (const threatened of after.filter((piece) => piece.color === moverColor && isAttacked(after, piece) && !isDefended(after, piece))) {
    indicators.push(indicator("💀", "Peça ameaçada sem defesa", [threatened.id], 4));
  }

  if (hasBothKings(after)) {
    try {
      if (isCheckmate(after, enemyColor)) {
        const king = after.find((piece) => piece.color === enemyColor && piece.type === PIECE_TYPES.KING);
        indicators.push(indicator("💔", "Xeque-mate", [movedPieceId, king?.id], 10));
        indicators.push(indicator("✴️", "Vitória", [movedPieceId, ...after.filter((piece) => piece.color === moverColor && SPECIAL_LEADERS.has(piece.type)).map((piece) => piece.id)], 10));
      } else if (isKingInCheck(after, enemyColor)) {
        const king = after.find((piece) => piece.color === enemyColor && piece.type === PIECE_TYPES.KING);
        indicators.push(indicator("☠️", "Xeque: ameaça ao rei", [king?.id], 8));
      }
    } catch { /* Batalhas customizadas podem ter regras próprias de rei. */ }
  }

  const threatenedLeaders = after.filter((piece) =>
    piece.color === moverColor && SPECIAL_LEADERS.has(piece.type) &&
    isAttacked(after, piece) && !isDefended(after, piece)
  );
  for (const leader of threatenedLeaders) {
    indicators.push(indicator("‼️", "Personagem principal em perigo", [leader.id], 8));
  }

  const unique = new Map();
  for (const item of indicators) {
    const key = item.symbol + ":" + item.pieceIds.slice().sort().join(",");
    if (!unique.has(key)) unique.set(key, item);
  }

  return {
    moverColor,
    movedPieceId,
    indicators: [...unique.values()].sort((a, b) => b.priority - a.priority),
    analyzedAt: Date.now(),
  };
}
