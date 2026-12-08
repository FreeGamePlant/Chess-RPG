// modules/core/game.js
// Inicializa o Chess RPG e coordena os sistemas principais.

import {
  GAME_STATES,
  getGameState,
  setGameState,
  setGamePaused,
  setActiveDialog,
} from "./gameState.js";

let isInitialized = false;

// Inicializa a estrutura principal do jogo.
// Os demais sistemas serão conectados aqui conforme forem desenvolvidos.
export function initializeGame() {
  if (isInitialized) {
    return getGameState();
  }

  setGameState(GAME_STATES.MAIN_MENU);
  isInitialized = true;

  console.info("Chess RPG inicializado.");

  return getGameState();
}

// Inicia ou retoma uma campanha na exploração.
export function startExploration() {
  ensureInitialized();
  setGameState(GAME_STATES.EXPLORATION);

  return getGameState();
}

// Inicia uma batalha.
export function startBattle() {
  ensureInitialized();
  setGameState(GAME_STATES.BATTLE);

  return getGameState();
}

// Retorna ao menu principal.
export function returnToMainMenu() {
  ensureInitialized();
  setActiveDialog(null);
  setGameState(GAME_STATES.MAIN_MENU);

  return getGameState();
}

// Pausa o jogo.
export function pauseGame() {
  ensureInitialized();
  setGamePaused(true);

  return getGameState();
}

// Retoma o jogo.
export function resumeGame() {
  ensureInitialized();
  setGamePaused(false);

  return getGameState();
}

// Abre um diálogo sem substituir o estado principal.
export function openDialog(dialog) {
  ensureInitialized();
  setActiveDialog(dialog);

  return getGameState();
}

// Fecha o diálogo atual.
export function closeDialog() {
  ensureInitialized();
  setActiveDialog(null);

  return getGameState();
}

// Encerra a campanha atual.
export function endGame() {
  ensureInitialized();
  setActiveDialog(null);
  setGameState(GAME_STATES.GAME_OVER);

  return getGameState();
}

function ensureInitialized() {
  if (!isInitialized) {
    throw new Error(
      "O Chess RPG ainda não foi inicializado. Chame initializeGame() primeiro."
    );
  }
}
