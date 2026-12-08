// modules/core/gameState.js
// Centraliza e controla o estado atual da partida.

export const GAME_STATES = Object.freeze({
  LOADING: "loading",
  MAIN_MENU: "mainMenu",
  EXPLORATION: "exploration",
  BATTLE: "battle",
  GAME_OVER: "gameOver",
});

// Pausa e diálogos são estados complementares:
// eles não substituem a situação principal do jogo.
const gameState = {
  current: GAME_STATES.LOADING,
  isPaused: false,
  activeDialog: null,
};

// Sistemas interessados podem acompanhar as mudanças de estado.
const listeners = new Set();

function notifyListeners() {
  const snapshot = getGameState();

  listeners.forEach((listener) => {
    listener(snapshot);
  });
}

// Retorna uma cópia para impedir alterações externas diretas.
export function getGameState() {
  return { ...gameState };
}

// Altera a situação principal do jogo.
export function setGameState(nextState) {
  const validStates = Object.values(GAME_STATES);

  if (!validStates.includes(nextState)) {
    throw new Error(`Estado de jogo inválido: ${nextState}`);
  }

  if (gameState.current === nextState) {
    return getGameState();
  }

  gameState.current = nextState;
  gameState.isPaused = false;
  notifyListeners();

  return getGameState();
}

// Pausa ou retoma o jogo sem perder a situação principal.
export function setGamePaused(isPaused) {
  const nextValue = Boolean(isPaused);

  if (gameState.isPaused === nextValue) {
    return getGameState();
  }

  gameState.isPaused = nextValue;
  notifyListeners();

  return getGameState();
}

// Define o diálogo ativo. Use null quando nenhum diálogo estiver aberto.
export function setActiveDialog(dialog) {
  gameState.activeDialog = dialog;
  notifyListeners();

  return getGameState();
}

// Registra uma função para receber futuras mudanças de estado.
// Retorna uma função que cancela a inscrição.
export function subscribeToGameState(listener) {
  if (typeof listener !== "function") {
    throw new TypeError("O observador do estado precisa ser uma função.");
  }

  listeners.add(listener);

  return () => {
    listeners.delete(listener);
  };
}
