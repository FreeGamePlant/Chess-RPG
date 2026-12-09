// Chess RPG — ponto de entrada da aplicação.
// Protótipo inicial: cena 3D, Joker Pawn controlável, Makemake como acompanhante visual,
// menus, diálogos, notificações, câmera e colisões básicas.

import * as THREE from "three";

import { initializeGame } from "./modules/core/game.js";
import {
  GAME_STATES,
  getGameState,
  subscribeToGameState,
} from "./modules/core/gameState.js";

import { createBoard } from "./modules/chess/board.js";
import { createPiece, PIECE_TYPES, PIECE_COLORS } from "./modules/chess/pieces.js";

import { createWorld, enterWorld } from "./modules/world/world.js";
import { createWorldBoard, disposeWorldBoard } from "./modules/world/worldBoard.js";
import {
  createWorldPieces,
  getWorldPieceModel,
  getWorldPositionForSquare,
  disposeWorldPieces,
} from "./modules/world/worldPieces.js";
import { createWorldController, pressWorldKey, releaseWorldKey, clearWorldInput } from "./modules/world/controlWorld.js";
import { createWorldLimitations } from "./modules/world/worldLimitationsBoxes.js";
import { createExploration, updateExploration, pauseExploration, resumeExploration, stopExploration } from "./modules/world/exploration.js";
import { createWorldCamera, setCameraFollowTarget, updateWorldCamera, resizeWorldCamera, disposeWorldCamera } from "./modules/world/camera.js";

import { createCharacterModel } from "./modules/characters/characters.js";
import { createMenuSystem, openPauseMenu, closePauseMenu } from "./modules/interface/menus.js";
import { createDialogSystem } from "./modules/interface/dialogs.js";
import { createNotificationSystem, notify, NOTIFICATION_TYPES } from "./modules/interface/notifications.js";

const app = document.querySelector("#app");
const viewport = document.querySelector("#game-viewport");

if (!app || !viewport) {
  throw new Error("A estrutura principal do Chess RPG não foi encontrada no index.html.");
}

let renderer;
let world;
let board;
let worldPieces;
let playerModel;
let companionModel;
let cameraController;
let explorationController;
let limitations;
let explorationSession = null;
let animationFrameId = 0;
let disposed = false;

const clock = new THREE.Clock();

function showStartupError(error) {
  console.error("Chess RPG:", error);
  const panel = document.createElement("section");
  panel.className = "chess-rpg-error";
  const title = document.createElement("h2");
  title.textContent = "Não foi possível iniciar o Chess RPG";
  const message = document.createElement("p");
  message.textContent = error?.message || "Ocorreu um erro inesperado ao iniciar o jogo.";
  panel.append(title, message);
  app.appendChild(panel);
}

function createInitialLogicalBoard() {
  const logicalBoard = createBoard();

  // A cena inicial é uma demonstração narrativa, não uma partida tradicional.
  // Mantemos as 64 casas, mas posicionamos apenas Joker Pawn em e4.
  for (const row of logicalBoard) {
    for (const square of row) {
      square.piece = null;
      square.color = null;
    }
  }

  const playerSquare = logicalBoard.flat().find((square) => square.square === "e4");
  playerSquare.piece = "P";
  playerSquare.color = PIECE_COLORS.WHITE;

  return logicalBoard;
}

function createScene() {
  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(viewport.clientWidth || window.innerWidth, viewport.clientHeight || window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.domElement.setAttribute("aria-label", "Visualização 3D do Chess RPG");
  viewport.replaceChildren(renderer.domElement);

  world = createWorld(THREE, {
    name: "Chess RPG — Reino do Xadrez",
    backgroundColor: 0x171923,
    worldSize: 100,
  });
  enterWorld(world);

  board = createWorldBoard(THREE, world, {
    logicalBoard: createInitialLogicalBoard(),
    tileSize: 2,
    position: { x: 0, y: 0, z: 0 },
  });

  const playerPiece = createPiece({
    id: "joker-pawn-player",
    type: PIECE_TYPES.JOKER_PAWN,
    color: PIECE_COLORS.WHITE,
    position: "e4",
    name: "Joker Pawn",
  });

  worldPieces = createWorldPieces(THREE, world, board, [playerPiece]);
  playerModel = getWorldPieceModel(worldPieces, playerPiece.id);

  companionModel = createCharacterModel(THREE, "makemake", "world");
  companionModel.name = "MakemakeCompanion";
  companionModel.position.copy(
    getWorldPositionForSquare(THREE, board, "d4", 0)
  );
  world.layers.pieces.add(companionModel);

  explorationController = createWorldController({ moveSpeed: 4, runMultiplier: 1.7 });
  limitations = createWorldLimitations(THREE, { worldSize: world.size });

  cameraController = createWorldCamera(THREE, {
    aspect: (viewport.clientWidth || window.innerWidth) / (viewport.clientHeight || window.innerHeight),
    position: { x: 1, y: 8, z: 12 },
    target: { x: 1, y: 1, z: 1 },
  });
  setCameraFollowTarget(cameraController, playerModel);
}

function createInterface() {
  initializeGame();

  const menus = createMenuSystem({ root: app });
  const dialogs = createDialogSystem({ root: app });
  const notifications = createNotificationSystem({ root: app, maxVisible: 4 });

  return { menus, dialogs, notifications };
}

function handleGameStateChange(state, ui) {
  if (state.current === GAME_STATES.EXPLORATION) {
    if (!explorationSession) {
      explorationSession = createExploration({
        THREE,
        world,
        controller: explorationController,
        camera: cameraController.camera,
        limitations,
        character: playerModel,
      });
      notify(ui.notifications, "Joker Pawn e Makemake chegaram ao Reino do Xadrez.", {
        type: NOTIFICATION_TYPES.SUCCESS,
        title: "Aventura iniciada",
      });
    } else if (state.isPaused) {
      pauseExploration(explorationSession);
    } else {
      resumeExploration(explorationSession);
    }
    return;
  }

  if (explorationSession && state.current === GAME_STATES.MAIN_MENU) {
    stopExploration(explorationSession);
    explorationSession = null;
  }

  if (explorationSession && state.isPaused) {
    pauseExploration(explorationSession);
  }
}

function handleKeyDown(event, ui) {
  if (event.code === "Escape") {
    const state = getGameState();

    if ([GAME_STATES.EXPLORATION, GAME_STATES.BATTLE].includes(state.current)) {
      if (state.isPaused) closePauseMenu(ui.menus);
      else openPauseMenu(ui.menus);
    }
    return;
  }

  if (explorationSession?.status !== "active") return;

  if (pressWorldKey(explorationController, event.code)) {
    event.preventDefault();
  }
}

function handleKeyUp(event) {
  releaseWorldKey(explorationController, event.code);
}

function animate() {
  if (disposed) return;

  animationFrameId = window.requestAnimationFrame(animate);
  const deltaTime = clock.getDelta();

  if (explorationSession?.status === "active") {
    updateExploration(explorationSession, deltaTime);
  }

  updateWorldCamera(cameraController, deltaTime);
  renderer.render(world.scene, cameraController.camera);
}

function handleResize() {
  if (!renderer || !cameraController) return;

  const width = viewport.clientWidth || window.innerWidth;
  const height = viewport.clientHeight || window.innerHeight;

  renderer.setSize(width, height);
  resizeWorldCamera(cameraController, width, height);
}

function cleanup() {
  if (disposed) return;
  disposed = true;

  window.cancelAnimationFrame(animationFrameId);
  clearWorldInput(explorationController);

  if (explorationSession) stopExploration(explorationSession);

  disposeWorldPieces(worldPieces);
  disposeWorldBoard(board);
  disposeWorldCamera(cameraController);
  renderer.dispose();
}

try {
  createScene();
  const ui = createInterface();

  subscribeToGameState((state) => handleGameStateChange(state, ui));

  window.addEventListener("keydown", (event) => handleKeyDown(event, ui));
  window.addEventListener("keyup", handleKeyUp);
  window.addEventListener("blur", () => clearWorldInput(explorationController));
  window.addEventListener("resize", handleResize);
  window.addEventListener("pagehide", cleanup, { once: true });

  animate();

  // API de desenvolvimento para conectar os próximos sistemas sem expor
  // variáveis globais individuais.
  window.chessRPG = Object.freeze({
    THREE,
    world,
    board,
    worldPieces,
    playerModel,
    companionModel,
    cameraController,
    explorationController,
    ui,
    getState: getGameState,
  });
} catch (error) {
  showStartupError(error);
}
