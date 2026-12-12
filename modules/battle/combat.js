// modules/battle/combat.js
// Resolve movimentos e capturas de uma batalha.
// Este módulo usa as regras de xadrez; não controla interface, câmera ou animações.

import {
  PIECE_TYPES,
  PIECE_COLORS,
  getPieceById,
  getPieceAt,
  movePiece,
  capturePiece,
  promotePiece,
  clonePieces,
} from "../chess/pieces.js";
import {
  isLegalMove,
  canPromotePawn,
} from "../chess/chessRules.js";
import { getPseudoLegalMoves } from "../chess/movement.js";

export const BATTLE_TYPES = Object.freeze({
  COMMON: "common",
  SERIOUS: "serious",
});

const PROMOTION_TYPES = new Set([
  PIECE_TYPES.QUEEN,
  PIECE_TYPES.ROOK,
  PIECE_TYPES.BISHOP,
  PIECE_TYPES.KNIGHT,
]);

function validateBattleType(battleType) {
  if (!Object.values(BATTLE_TYPES).includes(battleType)) {
    throw new TypeError(`Tipo de batalha inválido: ${battleType}`);
  }
}

function getInitialPawnDirection(piece) {
  if (piece.attributes?.movementDirection === 1 ||
      piece.attributes?.movementDirection === -1) {
    return piece.attributes.movementDirection;
  }

  return piece.color === PIECE_COLORS.WHITE ? 1 : -1;
}

// Resolve uma jogada e retorna uma nova lista de peças, sem alterar a original.
// Em batalha comum, um peão que alcança a última fileira inverte sua direção.
// Em batalha séria, a promoção tradicional precisa ser escolhida pelo chamador.
export function resolveCombatMove({
  pieces,
  pieceId,
  destination,
  battleType = BATTLE_TYPES.COMMON,
  promotionType = null,
  castlingRights = null,
  legalMoves = null,
  allowCustomCoordinates = false,
  boardRanks = null,
}) {
  validateBattleType(battleType);

  if (!Array.isArray(pieces)) {
    throw new TypeError("A lista de peças precisa ser um array.");
  }

  const piece = getPieceById(pieces, pieceId);

  if (!piece || piece.status !== "active") {
    throw new Error("A peça escolhida não está ativa nesta batalha.");
  }

  const hasOwnKing = pieces.some(
    (current) =>
      current.status === "active" &&
      current.color === piece.color &&
      current.type === PIECE_TYPES.KING
  );

  // Em batalhas menores sem rei, usamos o movimento da peça e a ocupação
  // das casas. Quando há rei aliado, também aplicamos a segurança do rei.
  const legal = Array.isArray(legalMoves)
    ? legalMoves.includes(destination)
    : hasOwnKing
      ? isLegalMove(pieces, pieceId, destination, { castlingRights })
      : getPseudoLegalMoves(pieces, pieceId).includes(destination);

  if (!legal) {
    throw new Error(`Movimento ilegal: ${piece.position} para ${destination}.`);
  }

  const target = allowCustomCoordinates
    ? pieces.find((current) => current.status === "active" && current.position === destination) ?? null
    : getPieceAt(pieces, destination);

  if (target?.type === PIECE_TYPES.KING) {
    throw new Error("O rei não é capturado: a batalha termina por xeque-mate.");
  }

  let nextPieces = clonePieces(pieces);
  const events = [];

  if (target) {
    nextPieces = capturePiece(nextPieces, target.id, piece.id);
    events.push({
      type: "piece-captured",
      pieceId: target.id,
      capturedBy: piece.id,
    });
  }

  nextPieces = allowCustomCoordinates
    ? nextPieces.map((current) => current.id === piece.id
        ? { ...current, position: destination, status: "active" }
        : current)
    : movePiece(nextPieces, piece.id, destination);

  // Se o rei percorreu duas colunas, a jogada foi um roque:
  // a torre correspondente também precisa ser deslocada.
  const [fromFile, fromRank] = piece.position;
  const [toFile] = destination;

  if (
    piece.type === PIECE_TYPES.KING &&
    fromRank === destination[1] &&
    Math.abs(toFile.charCodeAt(0) - fromFile.charCodeAt(0)) === 2
  ) {
    const kingSide = toFile > fromFile;
    const rookFrom = kingSide ? `h${fromRank}` : `a${fromRank}`;
    const rookTo = kingSide ? `f${fromRank}` : `d${fromRank}`;
    const rook = getPieceAt(nextPieces, rookFrom);

    if (!rook || rook.type !== PIECE_TYPES.ROOK || rook.color !== piece.color) {
      throw new Error("Não foi possível concluir o roque: torre não encontrada.");
    }

    nextPieces = movePiece(nextPieces, rook.id, rookTo);
    events.push({
      type: "castling",
      kingId: piece.id,
      rookId: rook.id,
      side: kingSide ? "king-side" : "queen-side",
    });
  }

  const movedPiece = getPieceById(nextPieces, piece.id);

  const pawnDirection = piece.type === PIECE_TYPES.PAWN ? getInitialPawnDirection(piece) : 0;
  const arenaRanks = Array.isArray(boardRanks)
    ? boardRanks.map(String)
    : typeof boardRanks === "string"
      ? [...boardRanks].map(String)
      : null;
  const firstArenaRank = arenaRanks?.[0] ?? "1";
  const lastArenaRank = arenaRanks?.[arenaRanks.length - 1] ?? "8";
  const pawnTravelEdge = pawnDirection > 0
    ? String(piece.attributes?.forwardEdgeRank ?? lastArenaRank)
    : String(piece.attributes?.backwardEdgeRank ?? firstArenaRank);
  const reachedPawnTravelEdge = piece.type === PIECE_TYPES.PAWN &&
    destination[1] === pawnTravelEdge;

  if (
    piece.type === PIECE_TYPES.PAWN &&
    (canPromotePawn(movedPiece, destination) || reachedPawnTravelEdge)
  ) {
    if (battleType === BATTLE_TYPES.COMMON) {
      const nextDirection = -getInitialPawnDirection(piece);
      nextPieces = nextPieces.map((current) =>
        current.id === piece.id
          ? {
              ...current,
              attributes: {
                ...current.attributes,
                movementDirection: nextDirection,
                hasReversedDirection: true,
              },
            }
          : current
      );

      events.push({
        type: "pawn-direction-reversed",
        pieceId: piece.id,
        movementDirection: nextDirection,
      });
    } else {
      if (!PROMOTION_TYPES.has(promotionType)) {
        throw new Error(
          "Em batalha séria, informe uma peça válida para promover o peão."
        );
      }

      nextPieces = promotePiece(nextPieces, piece.id, promotionType);
      events.push({
        type: "pawn-promoted",
        pieceId: piece.id,
        newType: promotionType,
      });
    }
  } else if (
    piece.type === PIECE_TYPES.JOKER_PAWN &&
    (destination[1] === (piece.color === PIECE_COLORS.WHITE ? "8" : "1"))
  ) {
    if (battleType === BATTLE_TYPES.COMMON) {
      const nextDirection = -getInitialPawnDirection(piece);
      nextPieces = nextPieces.map((current) =>
        current.id === piece.id
          ? {
              ...current,
              attributes: {
                ...current.attributes,
                movementDirection: nextDirection,
                hasReversedDirection: true,
              },
            }
          : current
      );
      events.push({
        type: "pawn-direction-reversed",
        pieceId: piece.id,
        movementDirection: nextDirection,
      });
    } else {
      // Joker Pawn tem progressão narrativa própria; sua promoção em batalha
      // séria precisa de uma regra específica antes de ser automatizada.
      events.push({
        type: "joker-pawn-promotion-rule-pending",
        pieceId: piece.id,
      });
    }
  } else if (promotionType !== null) {
    throw new Error("Só é possível escolher promoção quando um peão alcança a última fileira.");
  }

  return {
    pieces: nextPieces,
    movedPiece: getPieceById(nextPieces, piece.id),
    capturedPiece: target ? { ...target } : null,
    events,
    move: {
      pieceId,
      from: piece.position,
      to: destination,
      pieceTypeBeforeMove: piece.type,
      pieceColor: piece.color,
    },
  };
}
