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

function isSpecialLeader(piece) {
  return piece?.type === PIECE_TYPES.KING ||
    piece?.attributes?.characterId === "joker-pawn" ||
    piece?.attributes?.characterId === "makemake" ||
    piece?.type === PIECE_TYPES.MAGICIAN;
}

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

function findPotentialForks(pieces, attackerColor) {
  const opportunities = [];
  for (const attacker of active(pieces).filter((piece) => piece.color === attackerColor)) {
    let moves = [];
    try { moves = getPseudoLegalMoves(pieces, attacker.id); } catch { continue; }
    for (const destination of moves) {
      if (pieceAt(pieces, destination)) continue;
      const hypothetical = pieces.map((piece) =>
        piece.id === attacker.id ? { ...piece, position: destination } : piece
      );
      const moved = hypothetical.find((piece) => piece.id === attacker.id);
      const targets = attacksFrom(hypothetical, moved)
        .filter((target) => target.color !== attackerColor && (MATERIAL_VALUE[target.type] ?? 1) >= 3);
      if (targets.length >= 2) opportunities.push({ attacker, destination, targets });
    }
  }
  return opportunities;
}

function findImmediateMateThreat(pieces, attackerColor, defenderColor) {
  if (!hasBothKings(pieces)) return null;
  for (const attacker of active(pieces).filter((piece) => piece.color === attackerColor)) {
    let moves = [];
    try { moves = getPseudoLegalMoves(pieces, attacker.id); } catch { continue; }
    for (const destination of moves) {
      const target = pieceAt(pieces, destination);
      const hypothetical = pieces.map((piece) => {
        if (piece.id === attacker.id) return { ...piece, position: destination };
        if (target && piece.id === target.id) return { ...piece, status: "captured", position: null };
        return piece;
      });
      try {
        if (isKingInCheck(hypothetical, attackerColor)) continue;
        if (isCheckmate(hypothetical, defenderColor)) {
          return { attacker, king: hypothetical.find((piece) => piece.color === defenderColor && piece.type === PIECE_TYPES.KING) };
        }
      } catch { /* Ignora posições não convencionais. */ }
    }
  }
  return null;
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
        indicators.push(indicator("🌟", "Lance extraordinário: xeque-mate", [movedPieceId], 11));
        indicators.push(indicator("✴️", "Vitória", [movedPieceId, ...after.filter((piece) => piece.color === moverColor && isSpecialLeader(piece)).map((piece) => piece.id)], 10));
      } else if (isKingInCheck(after, enemyColor)) {
        const king = after.find((piece) => piece.color === enemyColor && piece.type === PIECE_TYPES.KING);
        indicators.push(indicator("☠️", "Xeque: ameaça ao rei", [king?.id], 8));
      }
    } catch { /* Batalhas customizadas podem ter regras próprias de rei. */ }
  }

  const threatenedLeaders = after.filter((piece) =>
    piece.color === moverColor && isSpecialLeader(piece) &&
    isAttacked(after, piece) && !isDefended(after, piece)
  );
  for (const leader of threatenedLeaders) {
    indicators.push(indicator("‼️", "Personagem principal em perigo", [leader.id], 8));
  }

  const movedBefore = before.find((piece) => piece.id === movedPieceId);
  const capturedByMover = captured.filter((piece) => piece.color === enemyColor);
  const capturedValue = capturedByMover.reduce((sum, piece) => sum + (MATERIAL_VALUE[piece.type] ?? 1), 0);
  const movedThreatened = movedPiece ? isAttacked(after, movedPiece) : false;
  const movedDefended = movedPiece ? isDefended(after, movedPiece) : false;
  const movedWasThreatened = movedBefore ? isAttacked(before, movedBefore) : false;
  const escapedThreat = movedWasThreatened && movedPiece && !movedThreatened;
  const movedTargets = movedPiece ? attacksFrom(after, movedPiece) : [];
  const givesCheck = hasBothKings(after) && (() => {
    try { return isKingInCheck(after, enemyColor); } catch { return false; }
  })();
  const ownPotentialForksBefore = findPotentialForks(before, moverColor);
  const ownPotentialForksAfter = findPotentialForks(after, moverColor);
  const enemyPotentialForks = findPotentialForks(after, enemyColor);
  if (enemyPotentialForks.length) {
    const fork = enemyPotentialForks[0];
    indicators.push(indicator("❗❗🍴", "Possível garfada do inimigo no próximo lance",
      [fork.attacker.id, ...fork.targets.map((piece) => piece.id)], 6));
    if (!movedTargets.length && capturedValue === 0) {
      indicators.push(indicator("❓🍴", "O lance não evitou uma possível garfada",
        [movedPieceId, ...fork.targets.map((piece) => piece.id)], 5));
    }
  }
  if (ownPotentialForksBefore.length && !ownPotentialForksAfter.length && ownForks.length === 0) {
    const fork = ownPotentialForksBefore[0];
    indicators.push(indicator("❌🍴", "Oportunidade de garfada perdida",
      [fork.attacker.id, ...fork.targets.map((piece) => piece.id)], 4));
  }

  if (movedBefore?.type === PIECE_TYPES.PAWN && movedPiece?.type === PIECE_TYPES.QUEEN &&
      !isAttacked(after, movedPiece)) {
    indicators.push(indicator("👑", "Promoção segura para rainha", [movedPiece.id], 7));
  }

  const immediateMate = findImmediateMateThreat(after, enemyColor, moverColor);
  if (immediateMate) {
    const leaders = after.filter((piece) => piece.color === moverColor && isSpecialLeader(piece));
    const king = immediateMate.king;
    indicators.push(indicator("⚠️", "O adversário pode aplicar xeque-mate no próximo lance",
      [king?.id, ...leaders.map((piece) => piece.id)], 10));
    for (const leader of leaders) {
      if (isAttacked(after, leader)) {
        indicators.push(indicator("☠️", "Personagem principal sob ameaça de xeque-mate", [leader.id], 9));
      }
    }
  }

  if (movedPiece) {
    let quality = null;
    let label = "";
    if (movedThreatened && !movedDefended && (MATERIAL_VALUE[movedPiece.type] ?? 1) >= 5 && capturedValue < 5) {
      quality = "❓❓";
      label = "Lance muito ruim: peça valiosa ficou sem defesa";
    } else if (movedThreatened && !movedDefended && capturedValue === 0) {
      quality = "⁉️";
      label = "Lance sem ganho tático e perigoso";
    } else if (movedThreatened && movedDefended) {
      quality = "‼️";
      label = "Peça ficou sob ameaça, mas possui defesa";
    } else if (capturedValue >= 9 || ownForks.length > 0) {
      quality = "💫";
      label = "Lance magnífico";
    } else if (givesCheck && capturedValue > 0) {
      quality = "❕";
      label = "Lance excepcional";
    } else if (givesCheck || escapedThreat) {
      quality = "⭐";
      label = givesCheck ? "Lance excelente: xeque" : "Lance excelente: saiu de uma ameaça";
    } else if (capturedValue >= 3) {
      quality = "👌";
      label = "Lance ótimo: ganhou material";
    } else if (movedTargets.length > 0 || capturedValue > 0) {
      quality = "👍";
      label = "Lance bom";
    } else if (movedThreatened) {
      quality = "❗";
      label = "Lance potencialmente perigoso";
    } else if (ownPotentialForksBefore.length && !ownPotentialForksAfter.length) {
      quality = "❌";
      label = "Chance tática perdida";
    } else if (movedTargets.length === 0 && capturedValue === 0 && !givesCheck) {
      quality = "❓";
      label = "Lance sem impacto tático claro";
    }
    if (quality) indicators.push(indicator(quality, label, [movedPiece.id], 2));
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
