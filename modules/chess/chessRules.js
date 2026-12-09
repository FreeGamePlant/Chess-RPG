// modules/chess/chessRules.js
// Valida jogadas completas: segurança do rei, xeque, xeque-mate,
// afogamento e condições para roque.
// Movimentos especiais de personagens continuam definidos em movement.js.

import { PIECE_TYPES, PIECE_COLORS } from "./pieces.js";
import { getPseudoLegalMoves } from "./movement.js";

const FILES = "abcdefgh";
const OPPOSITE_COLOR = {
  [PIECE_COLORS.WHITE]: PIECE_COLORS.BLACK,
  [PIECE_COLORS.BLACK]: PIECE_COLORS.WHITE,
};

function validatePieces(pieces) {
  if (!Array.isArray(pieces)) {
    throw new TypeError("A lista de peças precisa ser um array.");
  }
}

function isValidSquare(square) {
  return typeof square === "string" && /^[a-h][1-8]$/.test(square);
}

function getPieceAt(pieces, square) {
  return pieces.find(
    (piece) => piece.status === "active" && piece.position === square
  ) ?? null;
}

function getKing(pieces, color) {
  const kings = pieces.filter(
    (piece) =>
      piece.status === "active" &&
      piece.color === color &&
      piece.type === PIECE_TYPES.KING
  );

  if (kings.length !== 1) {
    throw new Error(`Era esperado exatamente um rei ativo da cor: ${color}.`);
  }

  return kings[0];
}

function squareCoordinates(square) {
  return [Number(square[1]) - 1, FILES.indexOf(square[0])];
}

function offsetSquare(square, rankOffset, fileOffset) {
  const [rank, file] = squareCoordinates(square);
  const nextRank = rank + rankOffset;
  const nextFile = file + fileOffset;

  if (nextRank < 0 || nextRank > 7 || nextFile < 0 || nextFile > 7) {
    return null;
  }

  return `${FILES[nextFile]}${nextRank + 1}`;
}

function isPawnAttackingSquare(pawn, targetSquare) {
  const direction =
    pawn.attributes?.movementDirection === 1 ||
    pawn.attributes?.movementDirection === -1
      ? pawn.attributes.movementDirection
      : pawn.color === PIECE_COLORS.WHITE
        ? 1
        : -1;
  const [pawnRank, pawnFile] = squareCoordinates(pawn.position);
  const [targetRank, targetFile] = squareCoordinates(targetSquare);

  return (
    targetRank === pawnRank + direction &&
    Math.abs(targetFile - pawnFile) === 1
  );
}

// Verifica se uma casa está sob ataque de alguma peça da cor indicada.
// Para peões, considera somente as diagonais de captura, nunca o avanço.
export function isSquareAttacked(pieces, square, byColor) {
  validatePieces(pieces);

  if (!isValidSquare(square)) {
    throw new TypeError(`Casa inválida: ${square}`);
  }

  if (!Object.values(PIECE_COLORS).includes(byColor)) {
    throw new TypeError(`Cor inválida: ${byColor}`);
  }

  return pieces.some((piece) => {
    if (piece.status !== "active" || piece.color !== byColor) {
      return false;
    }

    if (piece.type === PIECE_TYPES.PAWN ||
        piece.type === PIECE_TYPES.JOKER_PAWN) {
      return isPawnAttackingSquare(piece, square);
    }

    return getPseudoLegalMoves(pieces, piece.id).includes(square);
  });
}

// Retorna true quando o rei da cor indicada está sob ataque.
export function isKingInCheck(pieces, color) {
  validatePieces(pieces);

  if (!Object.values(PIECE_COLORS).includes(color)) {
    throw new TypeError(`Cor inválida: ${color}`);
  }

  const king = getKing(pieces, color);
  return isSquareAttacked(pieces, king.position, OPPOSITE_COLOR[color]);
}

function simulateMove(pieces, piece, destination) {
  return pieces
    .filter((current) => !(
      current.status === "active" &&
      current.position === destination &&
      current.color !== piece.color
    ))
    .map((current) =>
      current.id === piece.id
        ? { ...current, position: destination }
        : current
    );
}

function getCastlingDestinations(pieces, king, castlingRights) {
  if (!castlingRights || typeof castlingRights !== "object") {
    return [];
  }

  const homeRank = king.color === PIECE_COLORS.WHITE ? "1" : "8";
  const enemyColor = OPPOSITE_COLOR[king.color];
  const kingStart = `e${homeRank}`;

  if (king.position !== kingStart || isKingInCheck(pieces, king.color)) {
    return [];
  }

  const rights = castlingRights[king.color];
  if (!rights) return [];

  const destinations = [];
  const options = [
    {
      enabled: rights.kingSide,
      rookSquare: `h${homeRank}`,
      emptySquares: [`f${homeRank}`, `g${homeRank}`],
      safeSquares: [`f${homeRank}`, `g${homeRank}`],
      destination: `g${homeRank}`,
    },
    {
      enabled: rights.queenSide,
      rookSquare: `a${homeRank}`,
      emptySquares: [`d${homeRank}`, `c${homeRank}`, `b${homeRank}`],
      safeSquares: [`d${homeRank}`, `c${homeRank}`],
      destination: `c${homeRank}`,
    },
  ];

  for (const option of options) {
    if (!option.enabled) continue;

    const rook = getPieceAt(pieces, option.rookSquare);
    if (
      !rook ||
      rook.color !== king.color ||
      rook.type !== PIECE_TYPES.ROOK
    ) {
      continue;
    }

    if (option.emptySquares.some((square) => getPieceAt(pieces, square))) {
      continue;
    }

    const passesThroughCheck = option.safeSquares.some((square) =>
      isSquareAttacked(pieces, square, enemyColor)
    );

    if (!passesThroughCheck) {
      destinations.push(option.destination);
    }
  }

  return destinations;
}

// Retorna somente movimentos que não deixam o próprio rei em xeque.
// castlingRights é opcional e deve informar os direitos ainda disponíveis.
export function getLegalMoves(pieces, pieceId, options = {}) {
  validatePieces(pieces);

  const piece = pieces.find((current) => current.id === pieceId);
  if (!piece) {
    throw new Error(`Peça não encontrada: ${pieceId}`);
  }

  if (piece.status !== "active" || !isValidSquare(piece.position)) {
    throw new Error("A peça precisa estar ativa e posicionada no tabuleiro.");
  }

  const candidates = getPseudoLegalMoves(pieces, pieceId);
  const legalMoves = candidates.filter((destination) => {
    // O rei nunca é capturado como uma peça comum: a partida termina
    // por xeque-mate. Também impede que a busca de jogadas trate isso
    // como uma saída legal durante a avaliação de xeque-mate.
    const target = getPieceAt(pieces, destination);
    if (target?.type === PIECE_TYPES.KING) {
      return false;
    }

    const simulated = simulateMove(pieces, piece, destination);
    return !isKingInCheck(simulated, piece.color);
  });

  if (piece.type === PIECE_TYPES.KING) {
    legalMoves.push(
      ...getCastlingDestinations(pieces, piece, options.castlingRights)
    );
  }

  return [...new Set(legalMoves)];
}

// Verifica se uma peça pode alcançar legalmente uma casa.
export function isLegalMove(pieces, pieceId, destination, options = {}) {
  if (!isValidSquare(destination)) return false;
  return getLegalMoves(pieces, pieceId, options).includes(destination);
}

// Verifica se o jogador está em xeque-mate: rei em xeque e nenhuma jogada legal.
export function isCheckmate(pieces, color, options = {}) {
  validatePieces(pieces);

  if (!isKingInCheck(pieces, color)) return false;

  return !pieces.some(
    (piece) =>
      piece.status === "active" &&
      piece.color === color &&
      getLegalMoves(pieces, piece.id, options).length > 0
  );
}

// Verifica afogamento: não está em xeque, mas não possui jogadas legais.
export function isStalemate(pieces, color, options = {}) {
  validatePieces(pieces);

  if (isKingInCheck(pieces, color)) return false;

  return !pieces.some(
    (piece) =>
      piece.status === "active" &&
      piece.color === color &&
      getLegalMoves(pieces, piece.id, options).length > 0
  );
}

// Confere se um peão chegou à última fileira e pode ser promovido.
// A escolha e a alteração do tipo da peça ficam em pieces.js.
export function canPromotePawn(piece, destination) {
  if (
    !piece ||
    piece.status !== "active" ||
    piece.type !== PIECE_TYPES.PAWN ||
    !isValidSquare(destination)
  ) {
    return false;
  }

  return piece.color === PIECE_COLORS.WHITE
    ? destination[1] === "8"
    : destination[1] === "1";
}

// Retorna as cores adversárias de uma cor válida.
export function getOppositeColor(color) {
  if (!OPPOSITE_COLOR[color]) {
    throw new TypeError(`Cor inválida: ${color}`);
  }

  return OPPOSITE_COLOR[color];
}
