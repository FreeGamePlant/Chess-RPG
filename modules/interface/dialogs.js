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
      typeof node.text !== "string"
    ) {
      throw new TypeError("Cada fala precisa de id, speaker e text válidos.");
    }

    if (nodeIds.has(node.id)) {
      throw new Error(`ID de fala duplicado: ${node.id}`);
    }

    nodeIds.add(node.id);

    if (node.choices !== undefined && !Array.isArray(node.choices)) {
      throw new TypeError(`As escolhas da fala "${node.id}" precisam ser uma lista.`);
    }

    for (const choice of node.choices ?? []) {
      if (
        !choice ||
        typeof choice.id !== "string" ||
        typeof choice.label !== "string" ||
        typeof choice.nextId !== "string"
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

  for (const callbackName of ["onChoice", "onComplete", "onNode"]) {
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
  };

  function finishDialogue(result = "closed", closeElement = true) {
    const session = system.session;
    if (!session || session.finished) return false;

    session.finished = true;
    system.session = null;

    if (closeElement && element.open) {
      element.close(result);
    }

    setActiveDialog(null);

    system.speakerElement.textContent = "";
    system.textElement.textContent = "";
    system.choicesElement.replaceChildren();
    system.nextButton.hidden = false;

    options.onComplete?.(session.dialogueId, result);
    return true;
  }

  function renderNode(node) {
    system.speakerElement.textContent = node.speaker;
    system.textElement.textContent = node.text;
    options.onNode?.(node, system.session?.dialogueId ?? null);
    system.choicesElement.replaceChildren();

    const hasChoices = (node.choices?.length ?? 0) > 0;
    system.nextButton.hidden = hasChoices;

    for (const choice of node.choices ?? []) {
      const button = createElement(
        document,
        "button",
        "chess-rpg-button chess-rpg-dialog__choice",
        choice.label
      );

      button.type = "button";
      button.dataset.choiceId = choice.id;
      button.addEventListener("click", () => {
        if (!system.session || system.session.finished) return;

        options.onChoice?.(choice, system.session.dialogueId);
        moveToNode(choice.nextId, choice.id);
      });

      system.choicesElement.appendChild(button);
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

    session.currentNodeId = node.id;
    session.selectedChoiceId = selectedChoiceId;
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

    if (node.choices?.length) return;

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

  if (system.session) {
    throw new Error("Já existe uma conversa ativa neste sistema.");
  }

  if (getGameState().activeDialog !== null) {
    throw new Error("O jogo já possui outro diálogo ativo.");
  }

  const firstNodeId = validateDialogue(dialogue);
  const nodes = new Map(dialogue.nodes.map((node) => [node.id, node]));

  const session = {
    dialogueId: String(dialogue.id ?? "dialogue"),
    nodes,
    currentNodeId: firstNodeId,
    selectedChoiceId: null,
    finished: false,
  };

  system.session = session;
  moveToNode(firstNodeId);

  if (!system.element.open) {
    system.element.show();
  }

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

  system.options.onChoice?.(choice, session.dialogueId);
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

  system.element.remove();
  system.status = "disposed";
  dialogSystems.delete(system);

  return true;
}
