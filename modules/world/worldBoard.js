/**
 * Chess RPG - World Board
 *
 * Responsabilidade:
 * Renderizar um tabuleiro lógico 8x8 como cenário tridimensional.
 * A lógica das casas e das peças permanece em modules/chess/board.js;
 * este módulo cuida somente da representação visual no mundo.
 */

import { BOARD_SIZE, createBoard } from "../chess/board.js";

export const WORLD_BOARD_DEFAULTS = Object.freeze({
  tileSize: 2,
  tileHeight: 0.18,
  baseThickness: 0.35,
  lightSquareColor: 0xd8d2c4,
  darkSquareColor: 0x53616d,
  baseColor: 0x292d36,
  highlightColor: 0x35d07f,
  position: Object.freeze({ x: 0, y: 0, z: 0 }),
});

const worldBoards = new WeakSet();

function validateThree(THREE) {
  if (
    !THREE ||
    typeof THREE.Group !== "function" ||
    typeof THREE.Mesh !== "function" ||
    typeof THREE.BoxGeometry !== "function" ||
    typeof THREE.MeshStandardMaterial !== "function"
  ) {
    throw new TypeError("Uma instância válida do Three.js é necessária.");
  }
}

function validateWorld(world) {
  if (
    !world ||
    !world.layers ||
    !world.layers.board ||
    typeof world.layers.board.add !== "function"
  ) {
    throw new TypeError("O mundo precisa possuir a camada layers.board.");
  }
}

function validateBoard(board) {
  if (
    !Array.isArray(board) ||
    board.length !== BOARD_SIZE ||
    board.some((row) => !Array.isArray(row) || row.length !== BOARD_SIZE)
  ) {
    throw new TypeError("O tabuleiro visual precisa conter 8 linhas e 8 colunas.");
  }
}

/**
 * Cria um tabuleiro 3D e o adiciona à camada de tabuleiros do mundo.
 *
 * Cada casa guarda sua coordenada algébrica em userData.square,
 * permitindo que sistemas de seleção conectem o visual à lógica do xadrez.
 */
export function createWorldBoard(THREE, world, options = {}) {
  validateThree(THREE);
  validateWorld(world);

  const config = {
    ...WORLD_BOARD_DEFAULTS,
    ...options,
    position: {
      ...WORLD_BOARD_DEFAULTS.position,
      ...(options.position ?? {}),
    },
  };

  const tileSize = Number(config.tileSize);
  const tileHeight = Number(config.tileHeight);
  const baseThickness = Number(config.baseThickness);

  if (!Number.isFinite(tileSize) || tileSize <= 0) {
    throw new RangeError("tileSize precisa ser maior que zero.");
  }

  if (!Number.isFinite(tileHeight) || tileHeight <= 0) {
    throw new RangeError("tileHeight precisa ser maior que zero.");
  }

  if (!Number.isFinite(baseThickness) || baseThickness <= 0) {
    throw new RangeError("baseThickness precisa ser maior que zero.");
  }

  const logicalBoard = options.logicalBoard ?? createBoard();
  validateBoard(logicalBoard);

  const group = new THREE.Group();
  group.name = options.name ?? "ChessRPGWorldBoard";

  const totalSize = BOARD_SIZE * tileSize;
  const baseGeometry = new THREE.BoxGeometry(
    totalSize + tileSize * 0.18,
    baseThickness,
    totalSize + tileSize * 0.18
  );

  const baseMaterial = new THREE.MeshStandardMaterial({
    color: config.baseColor,
    roughness: 0.82,
    metalness: 0.08,
  });

  const base = new THREE.Mesh(baseGeometry, baseMaterial);
  base.name = "BoardBase";
  base.position.y = -baseThickness / 2;
  base.receiveShadow = true;
  group.add(base);

  const tileGeometry = new THREE.BoxGeometry(
    tileSize * 0.985,
    tileHeight,
    tileSize * 0.985
  );

  const lightMaterial = new THREE.MeshStandardMaterial({
    color: config.lightSquareColor,
    roughness: 0.72,
  });

  const darkMaterial = new THREE.MeshStandardMaterial({
    color: config.darkSquareColor,
    roughness: 0.78,
  });

  const squares = new Map();

  for (let row = 0; row < BOARD_SIZE; row += 1) {
    for (let column = 0; column < BOARD_SIZE; column += 1) {
      const logicalSquare = logicalBoard[row][column];
      const squareName = logicalSquare.square;

      const isLight = (row + column) % 2 === 1;
      const mesh = new THREE.Mesh(
        tileGeometry,
        isLight ? lightMaterial : darkMaterial
      );

      mesh.name = `Square-${squareName}`;
      mesh.position.set(
        (column - (BOARD_SIZE - 1) / 2) * tileSize,
        tileHeight / 2,
        (row - (BOARD_SIZE - 1) / 2) * tileSize
      );

      mesh.receiveShadow = true;
      mesh.userData.square = squareName;
      mesh.userData.row = row;
      mesh.userData.column = column;
      mesh.userData.piece = logicalSquare.piece;
      mesh.userData.color = logicalSquare.color;

      group.add(mesh);
      squares.set(squareName, mesh);
    }
  }

  group.position.set(
    config.position.x,
    config.position.y,
    config.position.z
  );

  world.layers.board.add(group);

  const board = {
    THREE,
    world,
    group,
    base,
    squares,
    logicalBoard,
    tileSize,
    tileHeight,
    totalSize,
    highlights: new Map(),
    resources: {
      geometries: new Set([baseGeometry, tileGeometry]),
      materials: new Set([baseMaterial, lightMaterial, darkMaterial]),
    },
    status: "active",
  };

  worldBoards.add(board);
  return board;
}

/** Retorna o objeto 3D correspondente a uma casa, como "e4". */
export function getBoardSquareMesh(board, squareName) {
  assertWorldBoard(board);
  return board.squares.get(String(squareName).toLowerCase()) ?? null;
}

/**
 * Destaca uma casa sem alterar o material compartilhado das outras casas.
 * O destaque é uma camada visual separada sobre a casa.
 */
export function setBoardSquareHighlight(board, squareName, options = {}) {
  assertWorldBoard(board);

  const name = String(squareName).toLowerCase();
  const square = board.squares.get(name);

  if (!square) {
    throw new RangeError(`Casa inexistente no tabuleiro: ${squareName}`);
  }

  clearBoardSquareHighlight(board, name);

  const geometry = new board.THREE.BoxGeometry(
    board.tileSize * 0.88,
    0.025,
    board.tileSize * 0.88
  );

  const material = new board.THREE.MeshStandardMaterial({
    color: options.color ?? WORLD_BOARD_DEFAULTS.highlightColor,
    emissive: options.color ?? WORLD_BOARD_DEFAULTS.highlightColor,
    emissiveIntensity: options.emissiveIntensity ?? 0.25,
    transparent: true,
    opacity: options.opacity ?? 0.48,
    depthWrite: false,
  });

  const overlay = new board.THREE.Mesh(geometry, material);
  overlay.name = `Highlight-${name}`;
  overlay.position.set(
    square.position.x,
    board.tileHeight + 0.018,
    square.position.z
  );

  board.group.add(overlay);
  board.highlights.set(name, overlay);
  board.resources.geometries.add(geometry);
  board.resources.materials.add(material);

  return overlay;
}

/** Remove o destaque de uma casa específica. */
export function clearBoardSquareHighlight(board, squareName) {
  assertWorldBoard(board);

  const name = String(squareName).toLowerCase();
  const overlay = board.highlights.get(name);

  if (!overlay) return false;

  board.group.remove(overlay);
  overlay.geometry.dispose();
  overlay.material.dispose();
  board.resources.geometries.delete(overlay.geometry);
  board.resources.materials.delete(overlay.material);
  board.highlights.delete(name);

  return true;
}

/** Remove todos os destaques ativos. */
export function clearBoardHighlights(board) {
  assertWorldBoard(board);

  for (const squareName of [...board.highlights.keys()]) {
    clearBoardSquareHighlight(board, squareName);
  }
}

/** Atualiza a informação de peça associada a uma casa visual. */
export function updateWorldBoardSquare(board, squareName, piece, color = null) {
  assertWorldBoard(board);

  const name = String(squareName).toLowerCase();
  const square = board.squares.get(name);

  if (!square) {
    throw new RangeError(`Casa inexistente no tabuleiro: ${squareName}`);
  }

  square.userData.piece = piece;
  square.userData.color = color;

  const row = square.userData.row;
  const column = square.userData.column;

  board.logicalBoard[row][column] = {
    ...board.logicalBoard[row][column],
    piece,
    color,
  };

  return square;
}


/**
 * Atualiza automaticamente a ocupação lógica de todas as casas a partir
 * da lista oficial de peças. Peças capturadas/reservadas deixam a casa vazia.
 */
export function syncWorldBoardOccupancy(board, pieces) {
  assertWorldBoard(board);

  if (!Array.isArray(pieces)) {
    throw new TypeError("pieces precisa ser uma lista de peças.");
  }

  const occupiedSquares = new Map();

  for (const piece of pieces) {
    if (!piece || typeof piece !== "object") {
      throw new TypeError("A lista contém um registro de peça inválido.");
    }
    if (piece.status !== "active") continue;
    if (typeof piece.position !== "string" || !/^[a-h][1-8]$/.test(piece.position)) {
      throw new TypeError("Peças ativas precisam possuir uma casa válida.");
    }
    if (occupiedSquares.has(piece.position)) {
      throw new Error(`Duas peças estão tentando ocupar ${piece.position}.`);
    }
    occupiedSquares.set(piece.position, piece);
  }

  for (const squareName of board.squares.keys()) {
    const piece = occupiedSquares.get(squareName) ?? null;
    const squareMesh = updateWorldBoardSquare(
      board,
      squareName,
      piece?.type ?? null,
      piece?.color ?? null
    );
    squareMesh.userData.pieceId = piece?.id ?? null;
  }

  return {
    occupiedSquares: occupiedSquares.size,
    emptySquares: board.squares.size - occupiedSquares.size,
  };
}

/** Retorna informações do tabuleiro sem expor os objetos 3D. */
export function getWorldBoardSnapshot(board) {
  assertWorldBoard(board);

  return {
    name: board.group.name,
    status: board.status,
    tileSize: board.tileSize,
    totalSize: board.totalSize,
    squareCount: board.squares.size,
    highlightedSquares: [...board.highlights.keys()],
    position: {
      x: board.group.position.x,
      y: board.group.position.y,
      z: board.group.position.z,
    },
  };
}

/**
 * Remove o tabuleiro do mundo e libera geometrias e materiais criados por ele.
 * Não descarta recursos pertencentes a outros módulos.
 */
export function disposeWorldBoard(board) {
  assertWorldBoard(board);

  if (board.status === "disposed") return false;

  board.world.layers.board.remove(board.group);
  board.resources.geometries.forEach((geometry) => geometry.dispose());
  board.resources.materials.forEach((material) => material.dispose());

  board.highlights.clear();
  board.squares.clear();
  board.status = "disposed";
  worldBoards.delete(board);

  return true;
}

function assertWorldBoard(board) {
  if (
    !board ||
    typeof board !== "object" ||
    !worldBoards.has(board) ||
    board.status === "disposed"
  ) {
    throw new TypeError("Tabuleiro visual inválido ou já descartado.");
  }
}
