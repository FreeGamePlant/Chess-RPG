// modules/chess/movement.js
// Calcula os destinos possíveis das peças no tabuleiro.
// Este módulo não decide xeque, xeque-mate, roque ou en passant;
// essas regras completas pertencem a chessRules.js.

import { PIECE_TYPES, PIECE_COLORS } from "./pieces.js";

const FILES = "abcdefgh";
const RANKS = "12345678";

function isValidPosition(position) {
  return (
    typeof position === "string" &&
    /^[a-h][1-8]$/.test(position)
  );
}

function toCoordinates(position) {
  if (!isValidPosition(position)) {
    throw new TypeError(`Posição inválida: ${position}`);
  }

  return [Number(position[1]) - 1, FILES.indexOf(position[0])];
}

function toPosition(rank, file) {
  if (rank < 0 || rank > 7 || file < 0 || file > 7) {
    return null;
  }

  return `${FILES[file]}${RANKS[rank]}`;
}

function findPiece(pieces, pieceId) {
  if (!Array.isArray(pieces)) {
    throw new TypeError("A lista de peças precisa ser um array.");
  }

  const piece = pieces.find((current) => current.id === pieceId);

  if (!piece) {
    throw new Error(`Peça não encontrada: ${pieceId}`);
  }

  if (piece.status !== "active" || !isValidPosition(piece.position)) {
    throw new Error("A peça precisa estar ativa e posicionada no tabuleiro.");
  }

  return piece;
}

function getOccupant(pieces, position) {
  return pieces.find(
    (piece) => piece.position === position && piece.status === "active"
  ) ?? null;
}

function canEnterSquare(pieces, piece, position) {
  const occupant = getOccupant(pieces, position);
  return occupant === null || occupant.color !== piece.color;
}

function addStep(pieces, piece, destinations, rank, file) {
  const position = toPosition(rank, file);

  if (!position || !canEnterSquare(pieces, piece, position)) {
    return false;
  }

  destinations.push(position);
  return getOccupant(pieces, position) === null;
}

function addSlidingMoves(
  pieces,
  piece,
  destinations,
  directions,
  maxDistance = Infinity
) {
  const [rank, file] = toCoordinates(piece.position);

  for (const [rankStep, fileStep] of directions) {
    for (let distance = 1; distance <= maxDistance; distance += 1) {
      const position = toPosition(
        rank + rankStep * distance,
        file + fileStep * distance
      );

      if (!position) {
        break;
      }

      const occupant = getOccupant(pieces, position);

      if (occupant?.color === piece.color) {
        break;
      }

      destinations.push(position);

      // Uma captura encerra o caminho daquela direção.
      if (occupant) {
        break;
      }
    }
  }
}

const DIAGONAL_DIRECTIONS = [
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
];

const STRAIGHT_DIRECTIONS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

const KING_DIRECTIONS = [
  ...DIAGONAL_DIRECTIONS,
  ...STRAIGHT_DIRECTIONS,
];

const KNIGHT_DIRECTIONS = [
  [2, 1],
  [2, -1],
  [-2, 1],
  [-2, -1],
  [1, 2],
  [1, -2],
  [-1, 2],
  [-1, -2],
];

// Calcula os destinos que respeitam o movimento e a ocupação das casas.
// São movimentos pseudo-legais: ainda não verifica se o próprio rei ficará em xeque.
export function getPseudoLegalMoves(pieces, pieceId) {
  const piece = findPiece(pieces, pieceId);
  const destinations = [];
  const [rank, file] = toCoordinates(piece.position);

  switch (piece.type) {
    case PIECE_TYPES.PAWN:
    case PIECE_TYPES.JOKER_PAWN: {
      // Em batalhas comuns, um peão que alcança a última fileira
      // inverte sua direção. Sem esse atributo, usa a direção tradicional.
      const direction =
        piece.attributes?.movementDirection === 1 ||
        piece.attributes?.movementDirection === -1
          ? piece.attributes.movementDirection
          : piece.color === PIECE_COLORS.WHITE
            ? 1
            : -1;
      const startingRank = piece.color === PIECE_COLORS.WHITE ? 1 : 6;
      const canAdvanceTwoSquares =
        piece.attributes?.hasReversedDirection !== true;
      const oneStep = toPosition(rank + direction, file);

      if (oneStep && !getOccupant(pieces, oneStep)) {
        destinations.push(oneStep);

        const twoSteps = toPosition(rank + direction * 2, file);

        if (
          rank === startingRank &&
          canAdvanceTwoSquares &&
          twoSteps &&
          !getOccupant(pieces, twoSteps)
        ) {
          destinations.push(twoSteps);
        }
      }

      for (const fileStep of [-1, 1]) {
        const capturePosition = toPosition(rank + direction, file + fileStep);
        const target = capturePosition
          ? getOccupant(pieces, capturePosition)
          : null;

        if (target && target.color !== piece.color) {
          destinations.push(capturePosition);
        }
      }

      break;
    }

    case PIECE_TYPES.KNIGHT:
      for (const [rankStep, fileStep] of KNIGHT_DIRECTIONS) {
        const position = toPosition(rank + rankStep, file + fileStep);

        if (position && canEnterSquare(pieces, piece, position)) {
          destinations.push(position);
        }
      }
      break;

    case PIECE_TYPES.BISHOP:
      addSlidingMoves(pieces, piece, destinations, DIAGONAL_DIRECTIONS);
      break;

    case PIECE_TYPES.ROOK:
      addSlidingMoves(pieces, piece, destinations, STRAIGHT_DIRECTIONS);
      break;

    case PIECE_TYPES.QUEEN:
      addSlidingMoves(pieces, piece, destinations, KING_DIRECTIONS);
      break;

    case PIECE_TYPES.KING:
      for (const [rankStep, fileStep] of KING_DIRECTIONS) {
        const position = toPosition(rank + rankStep, file + fileStep);

        if (position && canEnterSquare(pieces, piece, position)) {
          destinations.push(position);
        }
      }
      break;

    case PIECE_TYPES.CARDINAL:
      // O Cardeal combina o movimento diagonal do bispo
      // com um passo horizontal para a esquerda ou para a direita.
      addSlidingMoves(pieces, piece, destinations, DIAGONAL_DIRECTIONS);

      for (const fileStep of [-1, 1]) {
        const position = toPosition(rank, file + fileStep);

        if (position && canEnterSquare(pieces, piece, position)) {
          destinations.push(position);
        }
      }
      break;

    case PIECE_TYPES.JOKER:
    case PIECE_TYPES.WIZARD:
      // Joker e Wizard se movimentam como o rei: uma casa em qualquer direção.
      for (const [rankStep, fileStep] of KING_DIRECTIONS) {
        const position = toPosition(rank + rankStep, file + fileStep);

        if (position && canEnterSquare(pieces, piece, position)) {
          destinations.push(position);
        }
      }
      break;

    case PIECE_TYPES.JESTER:
      // Jester percorre até 3 casas em todas as 8 direções:
      // frente, trás, esquerda, direita e as 4 diagonais.
      // Não atravessa outras peças.
      addSlidingMoves(
        pieces,
        piece,
        destinations,
        KING_DIRECTIONS,
        3
      );
      break;

    case PIECE_TYPES.MAGICIAN:
      // Makemake: até 3 casas na horizontal ou vertical.
      addSlidingMoves(
        pieces,
        piece,
        destinations,
        STRAIGHT_DIRECTIONS,
        3
      );

      // Nas diagonais, pode avançar somente 1 casa em qualquer sentido.
      addSlidingMoves(
        pieces,
        piece,
        destinations,
        DIAGONAL_DIRECTIONS,
        1
      );
      break;

    default:
      throw new Error(`Movimento não implementado para: ${piece.type}`);
  }

  return [...new Set(destinations)];
}


/**
 * Gera movimentos para arenas com coordenadas próprias, reutilizando as mesmas
 * regras de cada tipo de peça. isSquareAllowed aplica limites e obstáculos
 * específicos da arena sem duplicar a lógica de movimentação.
 */
export function getPseudoLegalMovesOnBoard(
  pieces,
  pieceId,
  { files = FILES, ranks = RANKS, isSquareAllowed = () => true } = {}
) {
  if (!Array.isArray(pieces)) throw new TypeError("A lista de peças precisa ser um array.");
  const piece = pieces.find((entry) => entry.id === pieceId);
  if (!piece || piece.status !== "active" || typeof piece.position !== "string") return [];

  const fileList = Array.from(files, (value) => String(value));
  const rankList = Array.from(ranks, (value) => String(value));
  const file = fileList.indexOf(piece.position[0]);
  const rank = rankList.indexOf(piece.position.slice(1));
  if (file < 0 || rank < 0) return [];

  const occupied = (square) => pieces.find(
    (entry) => entry.status === "active" && entry.position === square
  ) ?? null;
  const squareAt = (targetFile, targetRank) =>
    fileList[targetFile] !== undefined && rankList[targetRank] !== undefined
      ? fileList[targetFile] + rankList[targetRank]
      : null;
  const allowed = (square) => Boolean(square) && isSquareAllowed(square);
  const destinations = [];
  const addStep = (df, dr) => {
    const square = squareAt(file + df, rank + dr);
    if (!allowed(square)) return;
    const target = occupied(square);
    if (!target || target.color !== piece.color) destinations.push(square);
  };
  const slide = (directions, maxDistance = Infinity) => {
    for (const [df, dr] of directions) {
      for (let distance = 1; distance <= maxDistance; distance += 1) {
        const square = squareAt(file + df * distance, rank + dr * distance);
        if (!allowed(square)) break;
        const target = occupied(square);
        if (target?.color === piece.color) break;
        destinations.push(square);
        if (target) break;
      }
    }
  };

  const straight = [[1,0],[-1,0],[0,1],[0,-1]];
  const diagonal = [[1,1],[1,-1],[-1,1],[-1,-1]];
  const allDirections = [...straight, ...diagonal];

  switch (piece.type) {
    case PIECE_TYPES.PAWN:
    case PIECE_TYPES.JOKER_PAWN: {
      const direction = piece.attributes?.movementDirection === 1 ||
        piece.attributes?.movementDirection === -1
        ? piece.attributes.movementDirection
        : piece.color === PIECE_COLORS.WHITE ? 1 : -1;
      const forward = squareAt(file, rank + direction);
      if (allowed(forward) && !occupied(forward)) destinations.push(forward);
      for (const df of [-1, 1]) {
        const targetSquare = squareAt(file + df, rank + direction);
        const target = targetSquare && allowed(targetSquare) ? occupied(targetSquare) : null;
        if (target && target.color !== piece.color) destinations.push(targetSquare);
      }
      break;
    }
    case PIECE_TYPES.KNIGHT:
      for (const [df, dr] of [[1,2],[2,1],[-1,2],[-2,1],[1,-2],[2,-1],[-1,-2],[-2,-1]]) {
        addStep(df, dr);
      }
      break;
    case PIECE_TYPES.BISHOP:
      slide(diagonal);
      break;
    case PIECE_TYPES.ROOK:
      slide(straight);
      break;
    case PIECE_TYPES.QUEEN:
      slide(allDirections);
      break;
    case PIECE_TYPES.KING:
    case PIECE_TYPES.JOKER:
    case PIECE_TYPES.WIZARD:
      for (const [df, dr] of allDirections) addStep(df, dr);
      break;
    case PIECE_TYPES.CARDINAL:
      slide(diagonal);
      addStep(-1, 0);
      addStep(1, 0);
      break;
    case PIECE_TYPES.JESTER:
      slide(allDirections, 3);
      break;
    case PIECE_TYPES.MAGICIAN:
      // Makemake: até 3 casas na horizontal ou vertical; diagonais de 1 casa.
      slide(straight, 3);
      slide(diagonal, 1);
      break;
    default:
      return [];
  }

  return [...new Set(destinations)];
}

// Verifica se um destino está entre os movimentos pseudo-legais da peça.
export function canMoveTo(pieces, pieceId, destination) {
  if (!isValidPosition(destination)) {
    return false;
  }

  return getPseudoLegalMoves(pieces, pieceId).includes(destination);
}

// Retorna as casas entre a origem e o destino de um movimento em linha reta.
// Retorna uma lista vazia quando as casas não estão alinhadas em linha/diagonal.
export function getPathBetween(from, to) {
  const [fromRank, fromFile] = toCoordinates(from);
  const [toRank, toFile] = toCoordinates(to);
  const rankDifference = toRank - fromRank;
  const fileDifference = toFile - fromFile;

  const isStraight = rankDifference === 0 || fileDifference === 0;
  const isDiagonal = Math.abs(rankDifference) === Math.abs(fileDifference);

  if ((!isStraight && !isDiagonal) || (rankDifference === 0 && fileDifference === 0)) {
    return [];
  }

  const rankStep = Math.sign(rankDifference);
  const fileStep = Math.sign(fileDifference);
  const distance = Math.max(
    Math.abs(rankDifference),
    Math.abs(fileDifference)
  );

  const path = [];

  for (let step = 1; step < distance; step += 1) {
    path.push(toPosition(
      fromRank + rankStep * step,
      fromFile + fileStep * step
    ));
  }

  return path;
}
