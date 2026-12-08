// modules/chess/board.js
// Cria e administra o tabuleiro lógico de xadrez e suas 64 casas.
// A renderização visual e as regras de movimento ficam em módulos separados.

export const BOARD_SIZE = 8;
export const FILES = Object.freeze(["a", "b", "c", "d", "e", "f", "g", "h"]);

const INITIAL_POSITION = [
  ["r", "n", "b", "q", "k", "b", "n", "r"],
  ["p", "p", "p", "p", "p", "p", "p", "p"],
  [null, null, null, null, null, null, null, null],
  [null, null, null, null, null, null, null, null],
  [null, null, null, null, null, null, null, null],
  [null, null, null, null, null, null, null, null],
  ["P", "P", "P", "P", "P", "P", "P", "P"],
  ["R", "N", "B", "Q", "K", "B", "N", "R"],
];

// Converte coordenadas algébricas (ex.: "e4") para índices [linha, coluna].
export function algebraicToCoordinates(square) {
  if (typeof square !== "string" || !/^[a-h][1-8]$/.test(square)) {
    throw new TypeError(`Casa inválida: ${square}`);
  }

  return [8 - Number(square[1]), FILES.indexOf(square[0])];
}

// Converte índices [linha, coluna] para coordenadas algébricas.
export function coordinatesToAlgebraic(row, column) {
  validateCoordinates(row, column);
  return `${FILES[column]}${8 - row}`;
}

// Verifica se uma posição pertence ao tabuleiro.
export function isInsideBoard(row, column) {
  return (
    Number.isInteger(row) &&
    Number.isInteger(column) &&
    row >= 0 &&
    row < BOARD_SIZE &&
    column >= 0 &&
    column < BOARD_SIZE
  );
}

function validateCoordinates(row, column) {
  if (!isInsideBoard(row, column)) {
    throw new RangeError(`Coordenadas fora do tabuleiro: [${row}, ${column}]`);
  }
}

// Cria um tabuleiro novo na posição inicial padrão.
export function createBoard() {
  return INITIAL_POSITION.map((rank, row) =>
    rank.map((piece, column) => ({
      square: coordinatesToAlgebraic(row, column),
      row,
      column,
      color: piece === null ? null : piece === piece.toUpperCase() ? "white" : "black",
      piece,
    }))
  );
}

// Retorna uma casa usando coordenadas numéricas.
export function getSquare(board, row, column) {
  validateBoard(board);
  validateCoordinates(row, column);
  return board[row][column];
}

// Retorna uma casa usando notação algébrica, como "e4".
export function getSquareByName(board, square) {
  const [row, column] = algebraicToCoordinates(square);
  return getSquare(board, row, column);
}

// Atualiza o conteúdo de uma casa sem alterar as demais casas.
export function setSquare(board, row, column, piece) {
  validateBoard(board);
  validateCoordinates(row, column);
  validatePiece(piece);

  const updatedBoard = cloneBoard(board);
  updatedBoard[row][column] = {
    ...updatedBoard[row][column],
    color: piece === null ? null : piece === piece.toUpperCase() ? "white" : "black",
    piece,
  };

  return updatedBoard;
}

// Cria uma cópia independente do tabuleiro.
export function cloneBoard(board) {
  validateBoard(board);
  return board.map((rank) => rank.map((square) => ({ ...square })));
}

// Retorna todas as casas em uma lista, útil para interfaces e sistemas de análise.
export function getAllSquares(board) {
  validateBoard(board);
  return board.flat().map((square) => ({ ...square }));
}

// Restaura a posição inicial padrão.
export function resetBoard() {
  return createBoard();
}

function validateBoard(board) {
  if (
    !Array.isArray(board) ||
    board.length !== BOARD_SIZE ||
    board.some((rank) => !Array.isArray(rank) || rank.length !== BOARD_SIZE)
  ) {
    throw new TypeError("Tabuleiro inválido: são necessárias 8 linhas com 8 casas cada.");
  }
}

function validatePiece(piece) {
  if (piece !== null && !/^[prnbqkPRNBQK]$/.test(piece)) {
    throw new TypeError(`Peça inválida: ${piece}`);
  }
}
