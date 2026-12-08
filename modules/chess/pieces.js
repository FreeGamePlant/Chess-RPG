// modules/chess/pieces.js
// Cria e administra as instâncias individuais das peças.
// As regras de movimento e a validação de jogadas pertencem a movement.js e chessRules.js.

export const PIECE_TYPES = Object.freeze({
  PAWN: "pawn",
  KNIGHT: "knight",
  BISHOP: "bishop",
  ROOK: "rook",
  QUEEN: "queen",
  KING: "king",
  JOKER_PAWN: "jokerPawn",
  JOKER: "joker",
  JESTER: "jester",
  WIZARD: "wizard",
  MAGICIAN: "magician",
  CARDINAL: "cardinal",
});

export const PIECE_COLORS = Object.freeze({
  WHITE: "white",
  BLACK: "black",
});

const VALID_TYPES = new Set(Object.values(PIECE_TYPES));
const VALID_COLORS = new Set(Object.values(PIECE_COLORS));
const FILES = "abcdefgh";

let generatedId = 0;

// Gera um identificador para peças criadas sem ID próprio.
function createId() {
  generatedId += 1;
  return `piece-${generatedId}`;
}

function validatePosition(position) {
  if (position !== null && (
    typeof position !== "string" ||
    !/^[a-h][1-8]$/.test(position)
  )) {
    throw new TypeError(`Posição inválida: ${position}`);
  }
}

function validatePieceData({ type, color, position }) {
  if (!VALID_TYPES.has(type)) {
    throw new TypeError(`Tipo de peça inválido: ${type}`);
  }

  if (!VALID_COLORS.has(color)) {
    throw new TypeError(`Cor de peça inválida: ${color}`);
  }

  validatePosition(position);
}

// Cria uma peça individual, com identidade própria.
export function createPiece({
  id,
  type,
  color,
  position = null,
  name = null,
  attributes = {},
}) {
  validatePieceData({ type, color, position });

  if (id !== undefined && (typeof id !== "string" || id.trim() === "")) {
    throw new TypeError("O ID da peça precisa ser um texto não vazio.");
  }

  if (name !== null && typeof name !== "string") {
    throw new TypeError("O nome da peça precisa ser um texto ou null.");
  }

  if (!attributes || typeof attributes !== "object" || Array.isArray(attributes)) {
    throw new TypeError("Os atributos da peça precisam ser um objeto.");
  }

  return {
    id: id?.trim() || createId(),
    type,
    color,
    position,
    name,
    status: position === null ? "reserve" : "active",
    attributes: { ...attributes },
    capturedBy: null,
  };
}

// Cria as 32 peças da posição inicial tradicional do xadrez.
export function createStandardPieces() {
  const pieces = [];
  const backRank = [
    PIECE_TYPES.ROOK,
    PIECE_TYPES.KNIGHT,
    PIECE_TYPES.BISHOP,
    PIECE_TYPES.QUEEN,
    PIECE_TYPES.KING,
    PIECE_TYPES.BISHOP,
    PIECE_TYPES.KNIGHT,
    PIECE_TYPES.ROOK,
  ];

  for (let column = 0; column < 8; column += 1) {
    const file = FILES[column];

    pieces.push(createPiece({
      id: `black-${backRank[column]}-${file}8`,
      type: backRank[column],
      color: PIECE_COLORS.BLACK,
      position: `${file}8`,
    }));

    pieces.push(createPiece({
      id: `black-pawn-${file}7`,
      type: PIECE_TYPES.PAWN,
      color: PIECE_COLORS.BLACK,
      position: `${file}7`,
    }));

    pieces.push(createPiece({
      id: `white-pawn-${file}2`,
      type: PIECE_TYPES.PAWN,
      color: PIECE_COLORS.WHITE,
      position: `${file}2`,
    }));

    pieces.push(createPiece({
      id: `white-${backRank[column]}-${file}1`,
      type: backRank[column],
      color: PIECE_COLORS.WHITE,
      position: `${file}1`,
    }));
  }

  return pieces;
}

// Retorna uma peça pelo seu identificador.
export function getPieceById(pieces, pieceId) {
  validatePieces(pieces);
  return pieces.find((piece) => piece.id === pieceId) ?? null;
}

// Retorna a peça ativa que ocupa uma casa.
export function getPieceAt(pieces, position) {
  validatePieces(pieces);
  validatePosition(position);

  return pieces.find(
    (piece) => piece.position === position && piece.status === "active"
  ) ?? null;
}

// Lista as peças de uma cor.
export function getPiecesByColor(pieces, color) {
  validatePieces(pieces);

  if (!VALID_COLORS.has(color)) {
    throw new TypeError(`Cor de peça inválida: ${color}`);
  }

  return pieces.filter((piece) => piece.color === color);
}

// Lista apenas as peças que ainda estão ativas no tabuleiro.
export function getActivePieces(pieces) {
  validatePieces(pieces);
  return pieces.filter((piece) => piece.status === "active");
}

// Atualiza a posição de uma peça. Não verifica se o movimento é permitido.
export function movePiece(pieces, pieceId, destination) {
  validatePieces(pieces);
  validatePosition(destination);

  if (destination === null) {
    throw new TypeError("Use capturePiece() para retirar uma peça do tabuleiro.");
  }

  const piece = getPieceById(pieces, pieceId);

  if (!piece) {
    throw new Error(`Peça não encontrada: ${pieceId}`);
  }

  if (piece.status !== "active") {
    throw new Error("Somente uma peça ativa pode ser movimentada.");
  }

  const occupied = getPieceAt(pieces, destination);

  if (occupied && occupied.id !== pieceId) {
    throw new Error(`A casa ${destination} já está ocupada por outra peça.`);
  }

  return pieces.map((current) =>
    current.id === pieceId
      ? { ...current, position: destination }
      : current
  );
}

// Marca uma peça como capturada, preservando sua identidade e seus dados.
export function capturePiece(pieces, pieceId, capturedBy = null) {
  validatePieces(pieces);

  const piece = getPieceById(pieces, pieceId);

  if (!piece) {
    throw new Error(`Peça não encontrada: ${pieceId}`);
  }

  if (piece.status !== "active") {
    throw new Error("Somente uma peça ativa pode ser capturada.");
  }

  if (capturedBy !== null && typeof capturedBy !== "string") {
    throw new TypeError("capturedBy precisa ser o ID de uma peça ou null.");
  }

  return pieces.map((current) =>
    current.id === pieceId
      ? { ...current, position: null, status: "captured", capturedBy }
      : current
  );
}

// Promove uma peça sem trocar sua identidade, preservando atributos e histórico.
export function promotePiece(pieces, pieceId, newType) {
  validatePieces(pieces);

  if (!VALID_TYPES.has(newType) || newType === PIECE_TYPES.PAWN) {
    throw new TypeError("O novo tipo de promoção precisa ser uma peça válida que não seja peão.");
  }

  const piece = getPieceById(pieces, pieceId);

  if (!piece) {
    throw new Error(`Peça não encontrada: ${pieceId}`);
  }

  if (piece.type !== PIECE_TYPES.PAWN || piece.status !== "active") {
    throw new Error("Somente um peão ativo pode ser promovido.");
  }

  return pieces.map((current) =>
    current.id === pieceId
      ? { ...current, type: newType }
      : current
  );
}

// Cria uma cópia independente da lista de peças e de seus atributos.
export function clonePieces(pieces) {
  validatePieces(pieces);

  return pieces.map((piece) => ({
    ...piece,
    attributes: { ...piece.attributes },
  }));
}

function validatePieces(pieces) {
  if (!Array.isArray(pieces)) {
    throw new TypeError("A lista de peças precisa ser um array.");
  }

  const ids = new Set();

  for (const piece of pieces) {
    if (!piece || typeof piece !== "object" || typeof piece.id !== "string") {
      throw new TypeError("A lista contém uma peça inválida.");
    }

    if (ids.has(piece.id)) {
      throw new Error(`ID de peça duplicado: ${piece.id}`);
    }

    ids.add(piece.id);
  }
}
