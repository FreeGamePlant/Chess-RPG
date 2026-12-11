/**
 * Chess RPG - World Pieces
 *
 * Responsabilidade:
 * Criar, posicionar e sincronizar os modelos 3D das peças no mundo.
 * Os dados oficiais continuam em modules/chess/pieces.js; este módulo
 * conecta cada registro lógico ao modelo visual correspondente.
 */

import { PIECE_TYPES } from "../chess/pieces.js";
import {
  createCharacterModel,
  hasCharacter,
} from "../characters/characters.js";
import { syncWorldBoardOccupancy } from "./worldBoard.js";
import { createStandardChessPieceModel } from "../characters/standardChessPiece.js?v=stauntonRookHorseBishop02";

export const WORLD_PIECE_DEFAULTS = Object.freeze({
  renderMode: "world",
  whiteColor: 0xe8e5dc,
  blackColor: 0x343943,
  heightOffset: 0,
});

const worldPieceCollections = new WeakSet();

const CHARACTER_ID_BY_PIECE_TYPE = Object.freeze({
  [PIECE_TYPES.PAWN]: "pawn",
  [PIECE_TYPES.KNIGHT]: "horse",
  [PIECE_TYPES.BISHOP]: "bishop",
  [PIECE_TYPES.ROOK]: "rook",
  [PIECE_TYPES.QUEEN]: "queen",
  [PIECE_TYPES.KING]: "king",
  [PIECE_TYPES.JOKER_PAWN]: "joker-pawn",
  [PIECE_TYPES.JOKER]: "joker",
  [PIECE_TYPES.JESTER]: "jester",
  [PIECE_TYPES.WIZARD]: "wizard",
  [PIECE_TYPES.MAGICIAN]: "magician",
  [PIECE_TYPES.CARDINAL]: "cardinal",
});

function assertThree(THREE) {
  if (
    !THREE ||
    typeof THREE.Group !== "function" ||
    typeof THREE.Vector3 !== "function"
  ) {
    throw new TypeError("Uma instância válida do Three.js é necessária.");
  }
}

function assertWorld(world) {
  if (
    !world ||
    !world.layers ||
    !world.layers.pieces ||
    typeof world.layers.pieces.add !== "function"
  ) {
    throw new TypeError("O mundo precisa possuir a camada layers.pieces.");
  }
}

function assertWorldBoard(board) {
  if (
    !board ||
    board.status !== "active" ||
    !board.group ||
    !Number.isFinite(board.tileSize)
  ) {
    throw new TypeError("Um tabuleiro visual ativo é necessário.");
  }
}

function assertPieceCollection(collection) {
  if (
    !collection ||
    typeof collection !== "object" ||
    !worldPieceCollections.has(collection) ||
    collection.status === "disposed"
  ) {
    throw new TypeError("Coleção de peças visuais inválida ou descartada.");
  }
}

function validatePiece(piece) {
  if (
    !piece ||
    typeof piece !== "object" ||
    typeof piece.id !== "string" ||
    typeof piece.type !== "string" ||
    !["white", "black"].includes(piece.color) ||
    !["active", "reserve", "captured"].includes(piece.status)
  ) {
    throw new TypeError("Registro lógico de peça inválido.");
  }

  if (piece.status === "active" && (
    typeof piece.position !== "string" ||
    !/^[a-h][1-8]$/.test(piece.position)
  )) {
    throw new TypeError("Peças ativas precisam ter uma posição algébrica válida.");
  }
}

function getCharacterId(pieceType) {
  const characterId = CHARACTER_ID_BY_PIECE_TYPE[pieceType];

  if (!characterId || !hasCharacter(characterId)) {
    throw new Error(
      `Não existe modelo visual registrado para a peça "${pieceType}". ` +
      "Registre o personagem em modules/characters/ antes de renderizá-lo."
    );
  }

  return characterId;
}

/**
 * Converte uma casa algébrica em posição 3D usando a transformação
 * do próprio tabuleiro, respeitando sua posição e rotação no mundo.
 */
export function getWorldPositionForSquare(THREE, board, squareName, heightOffset = 0) {
  assertThree(THREE);
  assertWorldBoard(board);

  if (typeof squareName !== "string" || !/^[a-h][1-8]$/.test(squareName)) {
    throw new TypeError(`Casa algébrica inválida: ${squareName}`);
  }

  const file = squareName.charCodeAt(0) - 97;
  const rank = Number(squareName[1]);
  const row = 8 - rank;

  const localPosition = new THREE.Vector3(
    (file - 3.5) * board.tileSize,
    board.tileHeight + Number(heightOffset),
    (row - 3.5) * board.tileSize
  );

  board.group.updateWorldMatrix(true, false);
  return board.group.localToWorld(localPosition);
}

/**
 * Cria uma coleção que gerencia os modelos 3D de um conjunto de peças.
 * A lista recebida deve conter os registros lógicos de pieces.js.
 */
export function createWorldPieces(THREE, world, board, pieces, options = {}) {
  assertThree(THREE);
  assertWorld(world);
  assertWorldBoard(board);

  if (!Array.isArray(pieces)) {
    throw new TypeError("pieces precisa ser uma lista de registros lógicos.");
  }

  const collection = {
    THREE,
    world,
    board,
    options: {
      ...WORLD_PIECE_DEFAULTS,
      ...options,
    },
    models: new Map(),
    status: "active",
  };

  worldPieceCollections.add(collection);

  try {
    for (const piece of pieces) {
      validatePiece(piece);

      if (piece.status === "active") {
        addWorldPiece(collection, piece);
      }
    }
    syncWorldBoardOccupancy(board, pieces);
  } catch (error) {
    disposeWorldPieces(collection);
    throw error;
  }

  return collection;
}

/** Cria e adiciona o modelo 3D de uma peça individual. */
export function addWorldPiece(collection, piece, options = {}) {
  assertPieceCollection(collection);
  validatePiece(piece);

  if (piece.status !== "active") {
    throw new Error("Somente peças ativas podem receber modelos no tabuleiro.");
  }

  if (collection.models.has(piece.id)) {
    throw new Error(`A peça visual "${piece.id}" já existe.`);
  }

  const characterId = getCharacterId(piece.type);
  const color = piece.color === "white"
    ? collection.options.whiteColor
    : collection.options.blackColor;

  const modelOptions = {
    primaryColor: color,
    color,
    ...options.characterOptions,
  };

  const standardTypes = new Set(["pawn", "horse", "bishop", "rook", "queen", "king"]);
  const model = standardTypes.has(characterId) && collection.options.renderMode === "world"
    ? createStandardChessPieceModel(collection.THREE, characterId, modelOptions)
    : createCharacterModel(
      collection.THREE,
      characterId,
      collection.options.renderMode,
      modelOptions
    );

  if (!model || typeof model.position?.set !== "function") {
    throw new TypeError(`O modelo de "${characterId}" não retornou um objeto 3D válido.`);
  }

  model.name = `WorldPiece-${piece.id}`;
  model.userData.pieceId = piece.id;
  model.userData.pieceType = piece.type;
  model.userData.characterId = characterId;
  model.userData.color = piece.color;
  model.userData.square = piece.position;

  const position = getWorldPositionForSquare(
    collection.THREE,
    collection.board,
    piece.position,
    collection.options.heightOffset
  );

  model.position.copy(position);
  collection.world.layers.pieces.add(model);

  collection.models.set(piece.id, {
    model,
    pieceType: piece.type,
    color: piece.color,
    square: piece.position,
  });

  return model;
}

/**
 * Sincroniza a coleção visual com a lista lógica atual.
 * Modelos de peças capturadas/reservadas são removidos do tabuleiro.
 */
export function syncWorldPieces(collection, pieces) {
  assertPieceCollection(collection);

  if (!Array.isArray(pieces)) {
    throw new TypeError("pieces precisa ser uma lista de registros lógicos.");
  }

  const activeIds = new Set();

  for (const piece of pieces) {
    validatePiece(piece);

    if (piece.status !== "active") continue;

    activeIds.add(piece.id);

    const existing = collection.models.get(piece.id);

    if (!existing) {
      addWorldPiece(collection, piece);
      continue;
    }

    if (existing.pieceType !== piece.type || existing.color !== piece.color) {
      collection.world.layers.pieces.remove(existing.model);
      disposeModelResources(existing.model);
      collection.models.delete(piece.id);
      addWorldPiece(collection, piece);
      continue;
    }

    const position = getWorldPositionForSquare(
      collection.THREE,
      collection.board,
      piece.position,
      collection.options.heightOffset
    );

    existing.model.position.copy(position);
    existing.model.userData.square = piece.position;
    existing.square = piece.position;
  }

  for (const [pieceId, entry] of collection.models) {
    if (!activeIds.has(pieceId)) {
      collection.world.layers.pieces.remove(entry.model);
      disposeModelResources(entry.model);
      collection.models.delete(pieceId);
    }
  }

  // A mesma sincronização atualiza as casas do tabuleiro e seus metadados.
  syncWorldBoardOccupancy(collection.board, pieces);

  return getWorldPiecesSnapshot(collection);
}

/** Retorna o modelo visual de uma peça pelo ID lógico. */
export function getWorldPieceModel(collection, pieceId) {
  assertPieceCollection(collection);
  return collection.models.get(pieceId)?.model ?? null;
}

/** Remove o modelo visual de uma peça sem alterar seu registro lógico. */
export function removeWorldPiece(collection, pieceId) {
  assertPieceCollection(collection);

  const entry = collection.models.get(pieceId);
  if (!entry) return false;

  collection.world.layers.pieces.remove(entry.model);
  disposeModelResources(entry.model);
  collection.models.delete(pieceId);

  return true;
}

/** Retorna um resumo das peças atualmente renderizadas. */
export function getWorldPiecesSnapshot(collection) {
  assertPieceCollection(collection);

  return {
    status: collection.status,
    count: collection.models.size,
    pieces: Array.from(collection.models, ([id, entry]) => ({
      id,
      type: entry.pieceType,
      color: entry.color,
      square: entry.square,
    })),
  };
}

/** Remove todos os modelos e libera os recursos pertencentes a esta coleção. */
export function disposeWorldPieces(collection) {
  if (
    !collection ||
    typeof collection !== "object" ||
    !worldPieceCollections.has(collection)
  ) {
    return false;
  }

  for (const entry of collection.models.values()) {
    collection.world.layers.pieces.remove(entry.model);
    disposeModelResources(entry.model);
  }

  collection.models.clear();
  collection.status = "disposed";
  worldPieceCollections.delete(collection);

  return true;
}

/**
 * Libera geometrias, materiais e texturas exclusivas do modelo.
 * Recursos compartilhados entre modelos são deduplicados nesta passagem.
 */
function disposeModelResources(root) {
  const geometries = new Set();
  const materials = new Set();
  const textures = new Set();

  root.traverse((object) => {
    if (object.geometry) geometries.add(object.geometry);

    const objectMaterials = Array.isArray(object.material)
      ? object.material
      : object.material
        ? [object.material]
        : [];

    for (const material of objectMaterials) {
      materials.add(material);

      for (const value of Object.values(material)) {
        if (value?.isTexture) textures.add(value);
      }
    }
  });

  for (const texture of textures) texture.dispose();
  for (const material of materials) material.dispose();
  for (const geometry of geometries) geometry.dispose();
}
