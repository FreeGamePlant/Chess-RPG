import { renderPixelKaomojis } from "./pixelKaomoji.js?v=kaomojiScale02";

/**
 * Chess RPG - Dialog System
 *
 * Responsabilidade:
 * Exibir conversas narrativas, falas sequenciais e escolhas do jogador.
 * O conteúdo do diálogo é separado da apresentação para permitir que
 * histórias e personagens sejam cadastrados sem alterar este sistema.
 *
 * Utiliza o elemento nativo <dialog> em modo não modal: a conversa fica
 * visível sem bloquear completamente o mundo do jogo.
 */

import {
  getGameState,
  setActiveDialog,
} from "../core/gameState.js";

const dialogSystems = new WeakSet();

function validateRoot(root) {
  if (
    !root ||
    typeof root.appendChild !== "function" ||
    typeof root.ownerDocument?.createElement !== "function"
  ) {
    throw new TypeError("Informe um elemento HTML válido para receber os diálogos.");
  }
}

function validateDialogue(dialogue) {
  if (!dialogue || typeof dialogue !== "object" || !Array.isArray(dialogue.nodes)) {
    throw new TypeError("O diálogo precisa conter uma lista nodes.");
  }

  if (dialogue.nodes.length === 0) {
    throw new RangeError("O diálogo precisa possuir pelo menos uma fala.");
  }

  const nodeIds = new Set();

  for (const node of dialogue.nodes) {
    if (
      !node ||
      typeof node.id !== "string" ||
      !node.id.trim() ||
      typeof node.speaker !== "string" ||
      typeof node.text !== "string" ||
      !Object.prototype.hasOwnProperty.call(node, "lookAt") ||
      (node.lookAt !== null && (typeof node.lookAt !== "string" || !node.lookAt.trim()))
    ) {
      throw new TypeError('Cada fala precisa de id, speaker, text e lookAt válidos (nome da peça ou null).');
    }

    if (nodeIds.has(node.id)) {
      throw new Error(`ID de fala duplicado: ${node.id}`);
    }

    nodeIds.add(node.id);

    if (node.choices !== undefined && !Array.isArray(node.choices)) {
      throw new TypeError(`As escolhas da fala "${node.id}" precisam ser uma lista.`);
    }
    if (node.input !== undefined && (
      !node.input || typeof node.input !== "object" ||
      typeof node.input.id !== "string" || !node.input.id.trim() ||
      typeof node.input.nextId !== "string" || !node.input.nextId.trim()
    )) {
      throw new TypeError(`A entrada da fala "${node.id}" é inválida.`);
    }

    for (const choice of node.choices ?? []) {
      if (
        !choice ||
        typeof choice.id !== "string" ||
        typeof choice.label !== "string" ||
        typeof choice.nextId !== "string" ||
        !Object.prototype.hasOwnProperty.call(choice, "lookAt") ||
        (choice.lookAt !== null && (typeof choice.lookAt !== "string" || !choice.lookAt.trim()))
      ) {
        throw new TypeError(
          `Cada escolha da fala "${node.id}" precisa de id, label e nextId.`
        );
      }
    }
  }

  for (const node of dialogue.nodes) {
    if (node.nextId && !nodeIds.has(node.nextId)) {
      throw new Error(`A fala "${node.id}" aponta para um nextId inexistente.`);
    }
    if (node.input && !nodeIds.has(node.input.nextId)) {
      throw new Error(`A entrada da fala "${node.id}" aponta para uma próxima fala inexistente.`);
    }

    for (const choice of node.choices ?? []) {
      if (!nodeIds.has(choice.nextId)) {
        throw new Error(
          `A escolha "${choice.id}" aponta para uma fala inexistente.`
        );
      }
    }
  }

  const firstNodeId = dialogue.startId ?? dialogue.nodes[0].id;

  if (!nodeIds.has(firstNodeId)) {
    throw new Error(`A fala inicial "${firstNodeId}" não existe.`);
  }

  return firstNodeId;
}

function createElement(document, tag, className, text = "") {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text) element.textContent = text;
  return element;
}

function assertDialogSystem(system) {
  if (
    !system ||
    typeof system !== "object" ||
    !dialogSystems.has(system) ||
    system.status !== "active"
  ) {
    throw new TypeError("Sistema de diálogos inválido ou encerrado.");
  }
}

function findNode(session, nodeId) {
  return session.nodes.get(nodeId) ?? null;
}

/**
 * Cria o painel de diálogos e seus elementos.
 *
 * options.root: elemento HTML que receberá o painel.
 * options.onChoice: callback opcional (choice, dialogueId).
 * options.onComplete: callback opcional (dialogueId, result).
 */
export function createDialogSystem(options = {}) {
  const root = options.root ?? globalThis.document?.querySelector("#app");
  validateRoot(root);

  for (const callbackName of ["onChoice", "onComplete", "onNode", "onInputSubmit"]) {
    if (
      options[callbackName] !== undefined &&
      typeof options[callbackName] !== "function"
    ) {
      throw new TypeError(`${callbackName} precisa ser uma função.`);
    }
  }

  const document = root.ownerDocument;
  const element = document.createElement("dialog");
  element.className = "chess-rpg-dialog";
  element.setAttribute("aria-labelledby", "chess-rpg-dialog-speaker");
  element.setAttribute("aria-describedby", "chess-rpg-dialog-text");

  const header = createElement(document, "header", "chess-rpg-dialog__header");
  const speaker = createElement(
    document,
    "h2",
    "chess-rpg-dialog__speaker",
  );
  speaker.id = "chess-rpg-dialog-speaker";

  const closeButton = createElement(
    document,
    "button",
    "chess-rpg-dialog__close",
    "Fechar"
  );
  closeButton.type = "button";
  closeButton.setAttribute("aria-label", "Fechar diálogo");

  header.append(speaker, closeButton);

  const text = createElement(document, "p", "chess-rpg-dialog__text");
  text.id = "chess-rpg-dialog-text";

  const choices = createElement(
    document,
    "div",
    "chess-rpg-dialog__choices"
  );
  choices.setAttribute("aria-label", "Respostas disponíveis");

  const footer = createElement(
    document,
    "footer",
    "chess-rpg-dialog__footer"
  );

  const nextButton = createElement(
    document,
    "button",
    "chess-rpg-button chess-rpg-button--primary",
    "Continuar"
  );
  nextButton.type = "button";
  footer.append(nextButton);

  element.append(header, text, choices, footer);
  root.appendChild(element);

  const system = {
    root,
    element,
    speakerElement: speaker,
    textElement: text,
    choicesElement: choices,
    nextButton,
    closeButton,
    options,
    session: null,
    status: "active",
    autoAdvanceTimer: null,
    revealTimer: null,
    isTyping: false,
    revealComplete: true,
    fastForwardHeld: false,
    handleFastForwardKeyDown: null,
    handleFastForwardKeyUp: null,
    handleFastForwardBlur: null,
    gamepadMode: false,
    setGamepadMode(active) {
      const nextMode = Boolean(active);
      if (system.gamepadMode === nextMode) return;
      system.gamepadMode = nextMode;
      system.element.dataset.gamepadKeyboard = String(system.gamepadMode);
      const input = system.choicesElement.querySelector(".chess-rpg-dialog__input");
      const keyboard = system.choicesElement.querySelector(".chess-rpg-dialog__virtual-keyboard");
      if (input) {
        input.readOnly = false;
        input.inputMode = "text";
      }
      if (keyboard) keyboard.hidden = !system.gamepadMode;
      if (system.gamepadMode && keyboard && !keyboard.hidden) {
        keyboard.querySelector(".chess-rpg-dialog__virtual-key")?.focus({ preventScroll: true });
      } else if (input && input.isConnected) {
        input.focus({ preventScroll: true });
      }
    },
  };

  system.handleFastForwardKeyDown = (event) => {
    if (event.key !== "Shift" || !system.session || system.session.finished) return;
    system.fastForwardHeld = true;
  };
  system.handleFastForwardKeyUp = (event) => {
    if (event.key === "Shift") system.fastForwardHeld = false;
  };
  system.handleFastForwardBlur = () => { system.fastForwardHeld = false; };
  document.addEventListener("keydown", system.handleFastForwardKeyDown);
  document.addEventListener("keyup", system.handleFastForwardKeyUp);
  globalThis.addEventListener?.("blur", system.handleFastForwardBlur);

  function rememberChoiceSpeaker(choice) {
    const label = String(choice?.label ?? "").trim();
    const separator = label.indexOf(":");
    const speakerName = choice?.action
      ? String(choice.speaker ?? "Joker Pawn").trim()
      : separator >= 0 ? label.slice(0, separator).trim() : "";
    if (!speakerName || !system.session) return;
    const session = system.session;
    if (session.previousSpeaker &&
        session.previousSpeaker.toLocaleLowerCase("pt-BR") !== speakerName.toLocaleLowerCase("pt-BR")) {
      session.previousDifferentSpeaker = session.previousSpeaker;
    }
    session.previousSpeaker = speakerName;
  }

  function finishDialogue(result = "closed", closeElement = true) {
    const session = system.session;
    if (!session || session.finished) return false;

    session.finished = true;
    if (system.autoAdvanceTimer !== null) {
      globalThis.clearTimeout(system.autoAdvanceTimer);
      system.autoAdvanceTimer = null;
    }
    if (system.revealTimer !== null) {
      globalThis.clearTimeout(system.revealTimer);
      system.revealTimer = null;
    }
    system.isTyping = false;
    system.revealComplete = true;
    system.fastForwardHeld = false;
    system.session = null;

    if (closeElement && element.open) {
      element.close(result);
    }

    setActiveDialog(null);

    system.speakerElement.textContent = "";
    system.textElement.textContent = "";
    system.choicesElement.replaceChildren();
    system.nextButton.hidden = false;

    system.element.dataset.mode = "closed";
    options.onComplete?.(session.dialogueId, result);
    return true;
  }

  function renderNode(node) {
    if (system.autoAdvanceTimer !== null) {
      globalThis.clearTimeout(system.autoAdvanceTimer);
      system.autoAdvanceTimer = null;
    }
    if (system.revealTimer !== null) {
      globalThis.clearTimeout(system.revealTimer);
      system.revealTimer = null;
    }
    system.speakerElement.textContent = node.speaker;
    const displayText = node.text.replace(/\{\{([\w-]+)\}\}/g, (_, key) => system.session?.inputValues?.[key] ?? "");
    const typingTextNode = document.createTextNode("");
    system.textElement.replaceChildren(typingTextNode);
    system.isTyping = true;
    system.revealComplete = false;
    options.onNode?.({ ...node, text: displayText }, system.session?.dialogueId ?? null);
    system.choicesElement.replaceChildren();

    const hasChoices = (node.choices?.length ?? 0) > 0;
    system.element.dataset.mode = node.input ? "input" : hasChoices ? "choices" : "speaking";
    system.nextButton.hidden = true;

    const characters = [...displayText];
    let characterIndex = 0;
    const typingIntervalMs = Number.isFinite(node.typingIntervalMs)
      ? Math.max(12, node.typingIntervalMs)
      : Number.isFinite(options.typingIntervalMs)
        ? Math.max(12, options.typingIntervalMs)
        : 34;
    const finishTyping = () => {
      renderPixelKaomojis(system.textElement, displayText);
      system.isTyping = false;
      system.revealComplete = true;
      system.revealTimer = null;
      for (const control of system.choicesElement.querySelectorAll("button, input")) {
        control.disabled = false;
      }
      if (node.input && system.gamepadMode) {
        system.choicesElement.querySelector(".chess-rpg-dialog__virtual-key")?.focus({ preventScroll: true });
      }
      if ((Number.isFinite(node.autoAdvanceMs) || options.autoAdvance) && !hasChoices && !node.input) {
        const extraPause = Number.isFinite(node.autoAdvanceMs)
          ? Math.max(0, node.autoAdvanceMs)
          : Number.isFinite(options.speechPauseMs)
            ? Math.max(0, options.speechPauseMs)
            : 350;
        system.autoAdvanceTimer = globalThis.setTimeout(() => {
          system.autoAdvanceTimer = null;
          handleNext();
        }, extraPause);
      }
    };
    const revealNextCharacter = () => {
      if (!system.session || system.session.finished) return;
      if (characterIndex >= characters.length) {
        finishTyping();
        return;
      }
      const character = characters[characterIndex++];
      typingTextNode.appendData(character);
      if (character.toLocaleLowerCase() !== character.toLocaleUpperCase()) {
        options.onCharacter?.(character, node.speaker, system.session?.dialogueId ?? null);
      }
      const speedMultiplier = system.fastForwardHeld ? 4 : 1;
      const currentIntervalMs = Math.max(4, typingIntervalMs / speedMultiplier);
      const punctuationPause = /[,.!?;:…]/u.test(character) ? currentIntervalMs * 4 : 0;
      system.revealTimer = globalThis.setTimeout(revealNextCharacter, currentIntervalMs + punctuationPause);
    };
    revealNextCharacter();

    for (const choice of node.choices ?? []) {
      const label = choice.label.replace(/\{\{([\w-]+)\}\}/g, (_, key) => system.session?.inputValues?.[key] ?? "");
      const button = createElement(
        document,
        "button",
        "chess-rpg-button chess-rpg-dialog__choice",
        label
      );

      button.type = "button";
      button.disabled = true;
      button.dataset.choiceId = choice.id;
      button.addEventListener("click", () => {
        if (!system.session || system.session.finished) return;

        // A resposta escolhida também é uma fala encenada. Aguarda a
        // animação do balão antes de apresentar a reação do próximo personagem.
        const speechDuration = options.onChoice?.(choice, system.session.dialogueId);
        const delay = Number.isFinite(speechDuration) ? Math.max(0, speechDuration) : 0;
        if (delay > 0) rememberChoiceSpeaker(choice);
        for (const optionButton of system.choicesElement.querySelectorAll("button")) {
          optionButton.disabled = true;
        }
        if (delay > 0) {
          system.autoAdvanceTimer = globalThis.setTimeout(() => {
            system.autoAdvanceTimer = null;
            moveToNode(choice.nextId, choice.id);
          }, delay);
        } else {
          moveToNode(choice.nextId, choice.id);
        }
      });

      system.choicesElement.appendChild(button);
    }

    if (node.input) {
      const input = createElement(document, "input", "chess-rpg-dialog__input");
      input.type = "text";
      input.name = node.input.id;
      input.placeholder = node.input.placeholder ?? "Digite um nome";
      input.maxLength = Math.max(1, Math.min(24, Number(node.input.maxLength) || 20));
      input.autocomplete = "off";
      input.required = true;
      input.disabled = true;
      input.readOnly = false;
      input.inputMode = "text";
      input.value = system.session?.inputValues?.[node.input.id] ?? String(node.input.defaultValue ?? "");
      input.setAttribute("aria-label", node.input.label ?? "Texto");
      input.addEventListener("keydown", (event) => {
        if (event.key === "Enter") {
          event.preventDefault();
          submitInput();
        }
      });
      const keyboard = createElement(document, "div", "chess-rpg-dialog__virtual-keyboard");
      keyboard.hidden = !system.gamepadMode;
      keyboard.setAttribute("aria-label", "Teclado virtual para escolher o nome");

      const keyboardState = { mode: "letters", shift: false, caps: false };
      const keyboardRows = [];
      const modeRow = createElement(document, "div", "chess-rpg-dialog__virtual-keyboard-row chess-rpg-dialog__keyboard-modes");
      const modes = [
        ["ABC", "letters"], ["ÁÉÍ", "accented"], ["123", "numeric"], ["#+=", "symbols"],
      ];
      const allKeyboardButtons = [];
      const makeKeyboardButton = (label, row, column, action, extraClass = "") => {
        const button = createElement(document, "button", `chess-rpg-button chess-rpg-dialog__virtual-key ${extraClass}`.trim(), label);
        button.type = "button";
        button.disabled = system.isTyping;
        button.dataset.keyRow = String(row);
        button.dataset.keyColumn = String(column);
        button.dataset.virtualKey = label;
        if (action) button.addEventListener("click", () => {
          if (!system.session || system.session.finished || input.disabled) return;
          action();
        });
        allKeyboardButtons.push(button);
        return button;
      };
      const appendCharacter = (character) => {
        if (input.value.length >= input.maxLength) return;
        const start = input.selectionStart ?? input.value.length;
        const end = input.selectionEnd ?? start;
        input.setRangeText(character, start, end, "end");
        input.dispatchEvent(new Event("input", { bubbles: true }));
      };
      const renderKeyboard = () => {
        keyboard.replaceChildren();
        modeRow.replaceChildren();
        modes.forEach(([label, mode], index) => {
          const button = makeKeyboardButton(label, 0, index, () => {
            keyboardState.mode = mode;
            keyboardState.shift = false;
            renderKeyboard();
            keyboard.querySelector(`[data-key-row="0"][data-key-column="${index}"]`)?.focus({ preventScroll: true });
          }, keyboardState.mode === mode ? "chess-rpg-dialog__virtual-key--selected" : "");
          modeRow.appendChild(button);
        });
        keyboard.appendChild(modeRow);

        const rows = keyboardState.mode === "letters"
          ? ["qwertyuiop", "asdfghjkl", "zxcvbnm"]
          : keyboardState.mode === "accented"
            ? ["áàâãäåæ", "éèêëẽ", "íìîïóòôõö", "úùûüçñý"]
            : keyboardState.mode === "numeric"
              ? ["123", "456", "789", "0.,-"]
              : ["!@#$%&*()", "[]{}<>", "+-=_/\\|", "?:;'\"~`"];
        rows.forEach((characters, rowIndex) => {
          const rowElement = createElement(document, "div", "chess-rpg-dialog__virtual-keyboard-row");
          [...characters].forEach((character, columnIndex) => {
            const upper = keyboardState.caps !== keyboardState.shift;
            const displayed = upper ? character.toLocaleUpperCase() : character;
            rowElement.appendChild(makeKeyboardButton(displayed, rowIndex + 1, columnIndex, () => {
              appendCharacter(displayed);
              if (keyboardState.shift && !keyboardState.caps) {
                keyboardState.shift = false;
                renderKeyboard();
              }
            }));
          });
          keyboard.appendChild(rowElement);
        });

        const modifierRow = createElement(document, "div", "chess-rpg-dialog__virtual-keyboard-row");
        modifierRow.append(
          makeKeyboardButton("SHIFT", 5, 0, () => { keyboardState.shift = !keyboardState.shift; renderKeyboard(); keyboard.querySelector('[data-key-row="5"][data-key-column="0"]')?.focus({ preventScroll: true }); }, keyboardState.shift ? "chess-rpg-dialog__virtual-key--selected" : ""),
          makeKeyboardButton("CAPS", 5, 1, () => { keyboardState.caps = !keyboardState.caps; renderKeyboard(); keyboard.querySelector('[data-key-row="5"][data-key-column="1"]')?.focus({ preventScroll: true }); }, keyboardState.caps ? "chess-rpg-dialog__virtual-key--selected" : "")
        );
        keyboard.appendChild(modifierRow);

        const utilityRow = createElement(document, "div", "chess-rpg-dialog__virtual-keyboard-row");
        utilityRow.append(
          makeKeyboardButton("ESPAÇO", 6, 0, () => appendCharacter(" ")),
          makeKeyboardButton("APAGAR", 6, 1, () => {
            const start = input.selectionStart ?? input.value.length;
            const end = input.selectionEnd ?? start;
            if (start !== end) input.setRangeText("", start, end, "end");
            else if (start > 0) input.setRangeText("", start - 1, start, "end");
            input.dispatchEvent(new Event("input", { bubbles: true }));
          }),
          makeKeyboardButton("LIMPAR", 6, 2, () => {
            input.value = "";
            input.dispatchEvent(new Event("input", { bubbles: true }));
          })
        );
        keyboard.appendChild(utilityRow);
      };
      renderKeyboard();

      keyboard.addEventListener("keydown", (event) => {
        if (event.ctrlKey || event.metaKey) {
          input.focus({ preventScroll: true });
          return;
        }
        if (event.altKey) return;
        if (event.key.length === 1) {
          event.preventDefault();
          appendCharacter(event.key);
          input.focus({ preventScroll: true });
        } else if (event.key === "Backspace") {
          event.preventDefault();
          const start = input.selectionStart ?? input.value.length;
          const end = input.selectionEnd ?? start;
          if (start !== end) input.setRangeText("", start, end, "end");
          else if (start > 0) input.setRangeText("", start - 1, start, "end");
          input.dispatchEvent(new Event("input", { bubbles: true }));
          input.focus({ preventScroll: true });
        } else if (event.key === "Delete") {
          event.preventDefault();
          const start = input.selectionStart ?? input.value.length;
          const end = input.selectionEnd ?? start;
          if (start !== end) input.setRangeText("", start, end, "end");
          else if (start < input.value.length) input.setRangeText("", start, start + 1, "end");
          input.dispatchEvent(new Event("input", { bubbles: true }));
          input.focus({ preventScroll: true });
        }
      });

      input.addEventListener("input", () => {
        if ([...input.value].length > input.maxLength) {
          input.value = [...input.value].slice(0, input.maxLength).join("");
        }
      });
      input.addEventListener("paste", (event) => {
        event.preventDefault();
        const pasted = event.clipboardData?.getData("text/plain") ?? "";
        const start = input.selectionStart ?? input.value.length;
        const end = input.selectionEnd ?? start;
        const available = input.maxLength - (input.value.length - (end - start));
        const clipped = [...pasted].slice(0, Math.max(0, available)).join("");
        input.setRangeText(clipped, start, end, "end");
        input.dispatchEvent(new Event("input", { bubbles: true }));
      });
      const submitButton = createElement(
        document, "button", "chess-rpg-button chess-rpg-button--primary",
        node.input.submitLabel ?? "Confirmar"
      );
      submitButton.type = "button";
      submitButton.disabled = true;
      submitButton.dataset.virtualSubmit = "true";
      submitButton.dataset.keyRow = "7";
      submitButton.dataset.keyColumn = "1";
      const submitInput = () => {
        if (!system.session || system.session.finished) return;
        const value = input.value.trim().replace(/\s+/g, " ");
        if (!value) {
          input.setCustomValidity("Digite um nome antes de continuar.");
          input.reportValidity();
          return;
        }
        input.setCustomValidity("");
        system.session.inputValues[node.input.id] = value;
        options.onInputSubmit?.(value, system.session.dialogueId, node.id);
        moveToNode(node.input.nextId);
      };
      submitButton.addEventListener("click", submitInput);
      system.choicesElement.append(input, keyboard, submitButton);
      globalThis.requestAnimationFrame?.(() => {
        if (system.session && !system.session.finished && input.isConnected) {
          if (system.gamepadMode) keyboard.querySelector(".chess-rpg-dialog__virtual-key")?.focus({ preventScroll: true });
          else {
            input.focus({ preventScroll: true });
            input.select?.();
          }
        }
      });
    }

    system.nextButton.textContent = node.nextId
      ? "Continuar"
      : "Encerrar conversa";

  }

  function moveToNode(nodeId, selectedChoiceId = null) {
    const session = system.session;
    if (!session || session.finished) return false;

    const node = findNode(session, nodeId);

    if (!node) {
      finishDialogue("invalid-next-node");
      return false;
    }

    if (system.autoAdvanceTimer !== null) {
      globalThis.clearTimeout(system.autoAdvanceTimer);
      system.autoAdvanceTimer = null;
    }
    if (system.revealTimer !== null) {
      globalThis.clearTimeout(system.revealTimer);
      system.revealTimer = null;
    }
    session.currentNodeId = node.id;
    session.selectedChoiceId = selectedChoiceId;
    if (!node._lookAtExplicit) {
      node.lookAt = session.previousSpeaker &&
        session.previousSpeaker.toLocaleLowerCase("pt-BR") !== node.speaker.toLocaleLowerCase("pt-BR")
        ? session.previousSpeaker
        : session.previousDifferentSpeaker ?? null;
    }
    if (session.previousSpeaker &&
        session.previousSpeaker.toLocaleLowerCase("pt-BR") !== node.speaker.toLocaleLowerCase("pt-BR")) {
      session.previousDifferentSpeaker = session.previousSpeaker;
    }
    session.previousSpeaker = node.speaker;
    renderNode(node);

    setActiveDialog({
      id: session.dialogueId,
      nodeId: node.id,
      speaker: node.speaker,
    });

    return true;
  }

  function handleNext() {
    const session = system.session;
    if (!session || session.finished) return;

    const node = findNode(session, session.currentNodeId);
    if (!node) {
      finishDialogue("invalid-current-node");
      return;
    }

    if (node.choices?.length || node.input) return;
    if (system.autoAdvanceTimer !== null) {
      globalThis.clearTimeout(system.autoAdvanceTimer);
      system.autoAdvanceTimer = null;
    }

    if (node.nextId) {
      moveToNode(node.nextId);
    } else {
      finishDialogue("completed");
    }
  }

  function handleNativeClose() {
    if (system.session && !system.session.finished) {
      finishDialogue("dismissed", false);
    }
  }

  nextButton.addEventListener("click", handleNext);
  closeButton.addEventListener("click", () => finishDialogue("closed"));
  element.addEventListener("close", handleNativeClose);

  system.finishDialogue = finishDialogue;
  system.moveToNode = moveToNode;
  system.rememberChoiceSpeaker = rememberChoiceSpeaker;

  dialogSystems.add(system);
  return system;
}

/**
 * Inicia uma conversa.
 *
 * Exemplo:
 * startDialogue(system, {
 *   id: "joker-meets-makemake",
 *   startId: "greeting",
 *   nodes: [
 *     { id: "greeting", speaker: "Makemake", text: "Demorou.", nextId: "reply" },
 *     { id: "reply", speaker: "Joker Pawn", text: "Eu estava explorando!", }
 *   ]
 * });
 */
export function startDialogue(system, dialogue) {
  assertDialogSystem(system);

  if (system.session) return getDialogSnapshot(system);

  if (getGameState().activeDialog !== null) return false;

  // Contrato global de encenação: toda fala recebe lookAt.
  // null significa fala sem destinatário visual; nomes apontam para a peça observada.
  // Respostas escolhidas olham por padrão para quem acabou de falar.
  const normalizedDialogue = {
    ...dialogue,
    nodes: dialogue.nodes.map((node) => ({
      ...node,
      _lookAtExplicit: Object.prototype.hasOwnProperty.call(node, "lookAt"),
      lookAt: Object.prototype.hasOwnProperty.call(node, "lookAt") ? node.lookAt : null,
      choices: (node.choices ?? []).map((choice) => ({
        ...choice,
        lookAt: Object.prototype.hasOwnProperty.call(choice, "lookAt") ? choice.lookAt : node.speaker,
      })),
    })),
  };
  const firstNodeId = validateDialogue(normalizedDialogue);
  const nodes = new Map(normalizedDialogue.nodes.map((node) => [node.id, node]));

  const session = {
    dialogueId: String(dialogue.id ?? "dialogue"),
    nodes,
    currentNodeId: firstNodeId,
    selectedChoiceId: null,
    inputValues: {},
    finished: false,
  };

  system.session = session;
  system.moveToNode(firstNodeId);

  if (!system.element.open) {
    system.element.show();
  }
  const initialFocus = system.gamepadMode
    ? system.element.querySelector(".chess-rpg-dialog__virtual-key")
    : system.element.querySelector(".chess-rpg-dialog__input, .chess-rpg-dialog__choice");
  initialFocus?.focus();

  return getDialogSnapshot(system);
}

/** Avança a conversa atual para a próxima fala, se houver. */
export function advanceDialogue(system) {
  assertDialogSystem(system);

  if (!system.session) return false;

  const currentNode = findNode(
    system.session,
    system.session.currentNodeId
  );

  if (!currentNode || currentNode.choices?.length) return false;

  if (currentNode.nextId) {
    return system.moveToNode(currentNode.nextId);
  }

  return system.finishDialogue("completed");
}

/** Seleciona uma escolha pelo identificador. */
export function chooseDialogueOption(system, choiceId) {
  assertDialogSystem(system);

  const session = system.session;
  if (!session) return false;

  const node = findNode(session, session.currentNodeId);
  const choice = node?.choices?.find((item) => item.id === choiceId);

  if (!choice) return false;

  const speechDuration = system.options.onChoice?.(choice, session.dialogueId);
  if (Number.isFinite(speechDuration) && speechDuration > 0) system.rememberChoiceSpeaker?.(choice);
  return system.moveToNode(choice.nextId, choice.id);
}

/** Encerra a conversa atual. */
export function closeDialogue(system, result = "closed") {
  assertDialogSystem(system);

  if (!system.session) return false;
  return system.finishDialogue(result);
}

/** Retorna informações da conversa sem expor elementos HTML. */
export function getDialogSnapshot(system) {
  assertDialogSystem(system);

  const session = system.session;

  if (!session) {
    return {
      status: system.status,
      active: false,
      dialogueId: null,
      currentNodeId: null,
    };
  }

  const node = findNode(session, session.currentNodeId);

  return {
    status: system.status,
    active: true,
    dialogueId: session.dialogueId,
    currentNodeId: session.currentNodeId,
    speaker: node?.speaker ?? null,
    choiceCount: node?.choices?.length ?? 0,
  };
}

/** Remove o painel e seus eventos, encerrando qualquer conversa ativa. */
export function destroyDialogSystem(system) {
  assertDialogSystem(system);

  if (system.session) {
    system.finishDialogue("system-destroyed");
  }

  document.removeEventListener("keydown", system.handleFastForwardKeyDown);
  document.removeEventListener("keyup", system.handleFastForwardKeyUp);
  globalThis.removeEventListener?.("blur", system.handleFastForwardBlur);
  system.fastForwardHeld = false;
  system.element.remove();
  system.status = "disposed";
  dialogSystems.delete(system);

  return true;
}
