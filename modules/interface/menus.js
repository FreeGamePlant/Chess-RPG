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
  SETTINGS: "settings",
  DEVELOPMENT_START: "developmentStart",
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
function createSettingsPanel(document) {
  const panel = createPanel(
    document,
    MENU_TYPES.SETTINGS,
    "Opções da Aventura",
    "Ajuste o áudio da sua jornada."
  );
  const content = createElement(document, "div", "chess-rpg-settings");
  const soundRow = createElement(document, "label", "chess-rpg-settings__toggle");
  soundRow.textContent = "Efeitos sonoros";
  const soundEnabled = document.createElement("input");
  soundEnabled.type = "checkbox";
  soundEnabled.dataset.setting = "soundEnabled";
  soundEnabled.setAttribute("aria-label", "Ativar efeitos sonoros");
  soundRow.append(soundEnabled);

  const volumeRow = createElement(document, "label", "chess-rpg-settings__volume");
  const volumeLabel = createElement(document, "span", "", "Volume dos efeitos");
  const volumeOutput = createElement(document, "output", "chess-rpg-settings__value", "24%");
  volumeOutput.dataset.settingOutput = "soundVolume";
  const volume = document.createElement("input");
  volume.type = "range";
  volume.min = "0";
  volume.max = "100";
  volume.step = "1";
  volume.value = "24";
  volume.dataset.setting = "soundVolume";
  volume.setAttribute("aria-label", "Volume dos efeitos sonoros");
  volumeRow.append(volumeLabel, volumeOutput, volume);
  content.append(soundRow, volumeRow);
  panel.append(content,
    createButton(document, "Restaurar padrão", "reset-settings"),
    createButton(document, "Voltar", "close-settings", "chess-rpg-button chess-rpg-button--primary")
  );
  panel.settingsInputs = { soundEnabled, volume, volumeOutput };
  return panel;
}

export function createMenuSystem(options = {}) {
  const root = options.root ?? globalThis.document?.querySelector("#app");
  validateRoot(root);

  if (
    options.onOpenSettings !== undefined &&
    typeof options.onOpenSettings !== "function"
  ) {
    throw new TypeError("onOpenSettings precisa ser uma função.");
  }
  if (options.onSettingsChange !== undefined && typeof options.onSettingsChange !== "function") {
    throw new TypeError("onSettingsChange precisa ser uma função.");
  }
  if (options.onStartAct !== undefined && typeof options.onStartAct !== "function") {
    throw new TypeError("onStartAct precisa ser uma função.");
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

  if (options.onStartAct) {
    mainMenu.append(createButton(
      document,
      "Iniciar aventura em...",
      "open-development-start"
    ));
  }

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

  const developmentStartMenu = createPanel(
    document,
    MENU_TYPES.DEVELOPMENT_START,
    "Iniciar aventura em...",
    "Selecione um ato da fase THE GLOOMY FOG! para começar diretamente nele."
  );
  developmentStartMenu.append(
    createButton(document, "Ato 1 — Reino do Xadrez", "start-act-1", "chess-rpg-button chess-rpg-button--primary"),
    createButton(document, "Ato 2 — A Névoa Sombria", "start-act-2"),
    createButton(document, "Ato 3 — Região em desenvolvimento", "start-act-3"),
    createButton(document, "Voltar", "close-development-start")
  );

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

  const settingsMenu = createSettingsPanel(document);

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

  container.append(mainMenu, developmentStartMenu, pauseMenu, settingsMenu, gameOverMenu);
  root.appendChild(container);

  const system = {
    root,
    container,
    panels: {
      [MENU_TYPES.MAIN]: mainMenu,
      [MENU_TYPES.DEVELOPMENT_START]: developmentStartMenu,
      [MENU_TYPES.PAUSE]: pauseMenu,
      [MENU_TYPES.SETTINGS]: settingsMenu,
      [MENU_TYPES.GAME_OVER]: gameOverMenu,
    },
    options,
    status: "active",
    visibleMenu: null,
    settingsOpen: false,
    developmentActMenuOpen: false,
    settingsReturnMenu: MENU_TYPES.MAIN,
    unsubscribe: null,
  };

  function syncSettingsPanel() {
    const settings = system.options.getSettings?.() ?? { soundEnabled: true, soundVolume: 0.24 };
    settingsMenu.settingsInputs.soundEnabled.checked = settings.soundEnabled !== false;
    const volume = Math.round(Math.max(0, Math.min(1, Number(settings.soundVolume ?? 0.24))) * 100);
    settingsMenu.settingsInputs.volume.value = String(volume);
    settingsMenu.settingsInputs.volumeOutput.textContent = volume + "%";
  }

  function publishSettings() {
    const settings = {
      soundEnabled: settingsMenu.settingsInputs.soundEnabled.checked,
      soundVolume: Number(settingsMenu.settingsInputs.volume.value) / 100,
    };
    settingsMenu.settingsInputs.volumeOutput.textContent =
      Math.round(settings.soundVolume * 100) + "%";
    system.options.onSettingsChange?.(settings);
  }

  system.syncSettingsPanel = syncSettingsPanel;

  function renderMenus(state = getGameState()) {
    const visibleMenu = state.current === GAME_STATES.MAIN_MENU
      ? MENU_TYPES.MAIN
      : state.current === GAME_STATES.GAME_OVER
        ? MENU_TYPES.GAME_OVER
        : state.isPaused
          ? MENU_TYPES.PAUSE
          : null;

    if (system.settingsOpen && state.current !== GAME_STATES.MAIN_MENU && !state.isPaused) {
      system.settingsOpen = false;
    }
    const resolvedVisibleMenu = system.settingsOpen
      ? MENU_TYPES.SETTINGS
      : system.developmentActMenuOpen && state.current === GAME_STATES.MAIN_MENU
        ? MENU_TYPES.DEVELOPMENT_START
        : visibleMenu;
    const previousVisibleMenu = system.visibleMenu;
    if (resolvedVisibleMenu === MENU_TYPES.PAUSE) {
      const progression = system.options.getProgression?.() ?? { phase: "THE GLOOMY FOG!", act: 1 };
      const description = pauseMenu.querySelector(".chess-rpg-menu__description");
      if (description) description.textContent =
        `FASE ATUAL: ${progression.phase} • ATO ATUAL: ${progression.act}`;
    }
    for (const [type, panel] of Object.entries(system.panels)) {
      const visible = type === resolvedVisibleMenu;
      if (!visible && panel.contains(panel.ownerDocument.activeElement)) {
        panel.ownerDocument.activeElement.blur();
      }
      panel.hidden = !visible;
      // O atributo hidden já remove o painel da árvore de acessibilidade.
      // Evitamos aria-hidden em ancestrais que ainda possam manter foco.
      panel.removeAttribute("aria-hidden");
    }

    if (resolvedVisibleMenu && previousVisibleMenu !== resolvedVisibleMenu) {
      const visiblePanel = system.panels[resolvedVisibleMenu];
      visiblePanel?.querySelector('button:not([disabled]), [href], input:not([disabled])')?.focus();
    }

    system.visibleMenu = resolvedVisibleMenu;
    container.dataset.visibleMenu = resolvedVisibleMenu ?? "none";
    applyMenuBackground(container, resolvedVisibleMenu, menuBackgroundUrl);
    if (resolvedVisibleMenu === MENU_TYPES.SETTINGS) syncSettingsPanel();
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

      case "open-development-start":
        system.developmentActMenuOpen = true;
        renderMenus();
        break;

      case "close-development-start":
        system.developmentActMenuOpen = false;
        renderMenus();
        break;

      case "start-act-1":
      case "start-act-2":
      case "start-act-3": {
        const act = Number(button.dataset.action.slice(-1));
        system.developmentActMenuOpen = false;
        startExploration();
        system.options.onStartAct?.(act);
        break;
      }

      case "resume-game":
        resumeGame();
        break;

      case "main-menu":
        returnToMainMenu();
        break;

      case "save-campaign":
        system.options.onSaveCampaign?.();
        break;

      case "exit-save": {
        const saved = system.options.onSaveCampaign?.();
        if (saved) returnToMainMenu();
        break;
      }

      case "load-campaign":
        system.options.onLoadCampaign?.();
        break;

      case "open-settings":
        system.settingsReturnMenu = system.visibleMenu === MENU_TYPES.PAUSE
          ? MENU_TYPES.PAUSE : MENU_TYPES.MAIN;
        system.settingsOpen = true;
        system.options.onOpenSettings?.();
        renderMenus();
        break;

      case "close-settings":
        system.settingsOpen = false;
        renderMenus();
        break;

      case "reset-settings":
        settingsMenu.settingsInputs.soundEnabled.checked = true;
        settingsMenu.settingsInputs.volume.value = "24";
        publishSettings();
        break;

      default:
        break;
    }
  }

  container.addEventListener("click", handleClick);
  container.addEventListener("input", (event) => {
    if (event.target?.dataset?.setting === "soundVolume") publishSettings();
  });
  container.addEventListener("change", (event) => {
    if (event.target?.dataset?.setting === "soundEnabled") publishSettings();
  });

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

  const baseMenu = state.current === GAME_STATES.MAIN_MENU
    ? MENU_TYPES.MAIN
    : state.current === GAME_STATES.GAME_OVER
      ? MENU_TYPES.GAME_OVER
      : state.isPaused
        ? MENU_TYPES.PAUSE
        : null;
  if (system.settingsOpen && state.current !== GAME_STATES.MAIN_MENU && !state.isPaused) {
    system.settingsOpen = false;
  }
  const visibleMenu = system.settingsOpen ? MENU_TYPES.SETTINGS
    : system.developmentActMenuOpen && state.current === GAME_STATES.MAIN_MENU
      ? MENU_TYPES.DEVELOPMENT_START : baseMenu;
  if (visibleMenu === MENU_TYPES.PAUSE) {
    const progression = system.options.getProgression?.() ?? { phase: "THE GLOOMY FOG!", act: 1 };
    const description = system.panels[MENU_TYPES.PAUSE].querySelector(".chess-rpg-menu__description");
    if (description) description.textContent =
      `FASE ATUAL: ${progression.phase} • ATO ATUAL: ${progression.act}`;
  }
  if (visibleMenu === MENU_TYPES.SETTINGS) system.syncSettingsPanel?.();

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
