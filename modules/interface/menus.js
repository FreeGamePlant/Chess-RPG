/**
 * Chess RPG - Menus
 *
 * Responsabilidade:
 * Construir e atualizar os menus principais do jogo usando elementos HTML
 * acessíveis. A lógica dos estados continua centralizada em core/game.js.
 *
 * Este módulo não contém estilos visuais: as classes CSS são definidas
 * para que index.css possa personalizar a aparência posteriormente.
 */

import {
  getGameState,
  subscribeToGameState,
  GAME_STATES,
} from "../core/gameState.js";

import {
  startExploration,
  resumeGame,
  pauseGame,
  returnToMainMenu,
} from "../core/game.js";

export const MENU_TYPES = Object.freeze({
  MAIN: "main",
  PAUSE: "pause",
  GAME_OVER: "gameOver",
});

const menuSystems = new WeakSet();

function validateRoot(root) {
  if (
    !root ||
    typeof root.appendChild !== "function" ||
    typeof root.ownerDocument?.createElement !== "function"
  ) {
    throw new TypeError("Informe um elemento HTML válido para receber os menus.");
  }
}

function createElement(document, tag, className, text = "") {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text) element.textContent = text;
  return element;
}

function applyMenuBackground(container, visibleMenu, imageUrl) {
  if (visibleMenu === MENU_TYPES.MAIN) {
    // Fundo aplicado diretamente ao contêiner do menu: não depende de
    // um elemento <img> separado nem de seletores CSS condicionais.
    container.style.backgroundImage =
      `linear-gradient(rgba(7, 9, 15, 0.22), rgba(7, 9, 15, 0.22)), url("${imageUrl}")`;
    container.style.backgroundColor = "#10131b";
    container.style.backgroundSize = "cover";
    container.style.backgroundPosition = "center";
    container.style.backgroundRepeat = "no-repeat";
  } else {
    container.style.backgroundImage =
      "linear-gradient(90deg, rgba(7, 9, 15, 0.45), rgba(7, 9, 15, 0.12), rgba(7, 9, 15, 0.45))";
    container.style.backgroundColor = "transparent";
  }
}

function createButton(document, label, action, className = "chess-rpg-button") {
  const button = createElement(document, "button", className, label);
  button.type = "button";
  button.dataset.action = action;
  return button;
}

function createPanel(document, type, title, description) {
  const section = createElement(
    document,
    "section",
    `chess-rpg-menu chess-rpg-menu--${type}`
  );

  section.dataset.menu = type;
  section.setAttribute("aria-labelledby", `chess-rpg-menu-title-${type}`);
  section.hidden = true;

  const heading = createElement(
    document,
    "h2",
    "chess-rpg-menu__title",
    title
  );

  heading.id = `chess-rpg-menu-title-${type}`;

  const paragraph = createElement(
    document,
    "p",
    "chess-rpg-menu__description",
    description
  );

  section.append(heading, paragraph);
  return section;
}

function assertMenuSystem(system) {
  if (
    !system ||
    typeof system !== "object" ||
    !menuSystems.has(system) ||
    system.status !== "active"
  ) {
    throw new TypeError("Sistema de menus inválido ou já encerrado.");
  }
}

/**
 * Cria os menus e os conecta às mudanças de estado do jogo.
 *
 * options.root: elemento HTML que receberá os menus.
 * options.onOpenSettings: callback opcional para abrir configurações.
 */
export function createMenuSystem(options = {}) {
  const root = options.root ?? globalThis.document?.querySelector("#app");
  validateRoot(root);

  if (
    options.onOpenSettings !== undefined &&
    typeof options.onOpenSettings !== "function"
  ) {
    throw new TypeError("onOpenSettings precisa ser uma função.");
  }

  const document = root.ownerDocument;
  const container = createElement(
    document,
    "div",
    "chess-rpg-menus"
  );

  container.setAttribute("aria-label", "Menus do Chess RPG");

  // Resolve a imagem a partir deste módulo, respeitando a subpasta do GitHub Pages.
  const menuBackgroundUrl = new URL("../../assets/img/chessRPG.png", import.meta.url).href;

  const mainMenu = createPanel(
    document,
    MENU_TYPES.MAIN,
    "Chess RPG",
    "O mundo do xadrez está esperando por você."
  );

  const startButton = createButton(
    document,
    "Iniciar aventura",
    "start-game",
    "chess-rpg-button chess-rpg-button--primary"
  );

  mainMenu.append(startButton);

  if (options.onLoadCampaign) {
    mainMenu.append(createButton(document, "Carregar campanha", "load-campaign"));
  }

  if (options.onOpenSettings) {
    const settingsButton = createButton(
      document,
      "Configurações",
      "open-settings"
    );
    mainMenu.append(settingsButton);
  }

  const pauseMenu = createPanel(
    document,
    MENU_TYPES.PAUSE,
    "Jogo pausado",
    "Sua aventura está em pausa."
  );

  pauseMenu.append(
    createButton(
      document,
      "Continuar Jogo",
      "resume-game",
      "chess-rpg-button chess-rpg-button--primary"
    ),
    createButton(document, "Opções", "open-settings"),
    createButton(document, "Sair e Salvar", "exit-save")
  );

  const gameOverMenu = createPanel(
    document,
    MENU_TYPES.GAME_OVER,
    "Fim de jogo",
    "Esta jornada chegou ao fim."
  );

  gameOverMenu.append(
    createButton(
      document,
      "Voltar ao menu principal",
      "main-menu",
      "chess-rpg-button chess-rpg-button--primary"
    )
  );

  container.append(mainMenu, pauseMenu, gameOverMenu);
  root.appendChild(container);

  const system = {
    root,
    container,
    panels: {
      [MENU_TYPES.MAIN]: mainMenu,
      [MENU_TYPES.PAUSE]: pauseMenu,
      [MENU_TYPES.GAME_OVER]: gameOverMenu,
    },
    options,
    status: "active",
    visibleMenu: null,
    unsubscribe: null,
  };

  function renderMenus(state = getGameState()) {
    const visibleMenu = state.current === GAME_STATES.MAIN_MENU
      ? MENU_TYPES.MAIN
      : state.current === GAME_STATES.GAME_OVER
        ? MENU_TYPES.GAME_OVER
        : state.isPaused
          ? MENU_TYPES.PAUSE
          : null;

    const previousVisibleMenu = system.visibleMenu;
    if (visibleMenu === MENU_TYPES.PAUSE) {
      const progression = system.options.getProgression?.() ?? { phase: "THE GLOOMY FOG!", act: 1 };
      const description = pauseMenu.querySelector(".chess-rpg-menu__description");
      if (description) description.textContent =
        `FASE ATUAL: ${progression.phase} • ATO ATUAL: ${progression.act}`;
    }
    for (const [type, panel] of Object.entries(system.panels)) {
      const visible = type === visibleMenu;
      if (!visible && panel.contains(panel.ownerDocument.activeElement)) {
        panel.ownerDocument.activeElement.blur();
      }
      panel.hidden = !visible;
      // O atributo hidden já remove o painel da árvore de acessibilidade.
      // Evitamos aria-hidden em ancestrais que ainda possam manter foco.
      panel.removeAttribute("aria-hidden");
    }

    if (visibleMenu && previousVisibleMenu !== visibleMenu) {
      const visiblePanel = system.panels[visibleMenu];
      visiblePanel?.querySelector('button:not([disabled]), [href], input:not([disabled])')?.focus();
    }

    system.visibleMenu = visibleMenu;
    container.dataset.visibleMenu = visibleMenu ?? "none";
    applyMenuBackground(container, visibleMenu, menuBackgroundUrl);
  }

  function handleClick(event) {
    const button = event.target.closest?.("button[data-action]");

    if (!button || !container.contains(button) || button.disabled) {
      return;
    }

    system.options.onMenuSound?.(button.dataset.action);

    switch (button.dataset.action) {
      case "start-game":
        startExploration();
        break;

      case "resume-game":
        resumeGame();
        break;

      case "main-menu":
        returnToMainMenu();
        break;

      case "save-campaign":
        system.options.onSaveCampaign?.();
        break;

      case "exit-save":
        system.options.onSaveCampaign?.();
        returnToMainMenu();
        break;

      case "load-campaign":
        system.options.onLoadCampaign?.();
        break;

      case "open-settings":
        system.options.onOpenSettings?.();
        break;

      default:
        break;
    }
  }

  container.addEventListener("click", handleClick);

  system.unsubscribe = subscribeToGameState(renderMenus);
  menuSystems.add(system);
  renderMenus();

  return system;
}

/** Abre o menu de pausa se o jogo estiver em exploração ou batalha. */
export function openPauseMenu(system) {
  assertMenuSystem(system);

  const state = getGameState();

  if (
    ![GAME_STATES.EXPLORATION, GAME_STATES.BATTLE].includes(state.current) ||
    state.isPaused
  ) {
    return false;
  }

  pauseGame();
  return true;
}

/** Fecha o menu de pausa e retoma o jogo. */
export function closePauseMenu(system) {
  assertMenuSystem(system);

  const state = getGameState();

  if (!state.isPaused) return false;

  resumeGame();
  return true;
}

/** Atualiza manualmente a apresentação dos menus. */
export function refreshMenus(system) {
  assertMenuSystem(system);
  renderSystemMenus(system);
  return getMenuSnapshot(system);
}

function renderSystemMenus(system) {
  const state = getGameState();

  const visibleMenu = state.current === GAME_STATES.MAIN_MENU
    ? MENU_TYPES.MAIN
    : state.current === GAME_STATES.GAME_OVER
      ? MENU_TYPES.GAME_OVER
      : state.isPaused
        ? MENU_TYPES.PAUSE
        : null;

  for (const [type, panel] of Object.entries(system.panels)) {
    const visible = type === visibleMenu;
    panel.hidden = !visible;
    panel.setAttribute("aria-hidden", String(!visible));
  }

  system.visibleMenu = visibleMenu;
  system.container.dataset.visibleMenu = visibleMenu ?? "none";
  applyMenuBackground(system.container, visibleMenu, new URL("../../assets/img/chessRPG.png", import.meta.url).href);
}

/** Retorna o menu visível e o estado do sistema. */
export function getMenuSnapshot(system) {
  assertMenuSystem(system);

  return {
    status: system.status,
    visibleMenu: system.visibleMenu,
    availableMenus: Object.keys(system.panels),
  };
}

/** Desconecta os eventos e remove os elementos criados pelo sistema. */
export function destroyMenuSystem(system) {
  assertMenuSystem(system);

  system.unsubscribe?.();
  system.container.remove();
  system.status = "disposed";
  menuSystems.delete(system);

  return true;
}
