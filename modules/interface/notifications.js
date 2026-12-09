/**
 * Chess RPG - Notification System
 *
 * Responsabilidade:
 * Exibir avisos temporários e mensagens importantes durante a exploração,
 * batalhas e navegação pelos menus.
 *
 * Este módulo cuida somente da apresentação das notificações. Sistemas
 * como inventário, missões e conquistas podem chamá-lo sem depender
 * diretamente da estrutura visual dos avisos.
 */

export const NOTIFICATION_TYPES = Object.freeze({
  INFO: "info",
  SUCCESS: "success",
  WARNING: "warning",
  ERROR: "error",
});

export const NOTIFICATION_DEFAULTS = Object.freeze({
  duration: 4000,
  maxVisible: 5,
  position: "top-right",
});

const notificationSystems = new WeakSet();

function validateRoot(root) {
  if (
    !root ||
    typeof root.appendChild !== "function" ||
    typeof root.ownerDocument?.createElement !== "function"
  ) {
    throw new TypeError("Informe um elemento HTML válido para receber as notificações.");
  }
}

function validateType(type) {
  if (!Object.values(NOTIFICATION_TYPES).includes(type)) {
    throw new RangeError(`Tipo de notificação desconhecido: ${type}`);
  }
}

function createElement(document, tag, className, text = "") {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text) element.textContent = text;
  return element;
}

function assertNotificationSystem(system) {
  if (
    !system ||
    typeof system !== "object" ||
    !notificationSystems.has(system) ||
    system.status !== "active"
  ) {
    throw new TypeError("Sistema de notificações inválido ou encerrado.");
  }
}

function normalizeNotification(message, options = {}) {
  if (typeof message !== "string" || !message.trim()) {
    throw new TypeError("A mensagem da notificação precisa ser um texto não vazio.");
  }

  const type = options.type ?? NOTIFICATION_TYPES.INFO;
  validateType(type);

  const duration = options.duration ?? NOTIFICATION_DEFAULTS.duration;

  if (!Number.isFinite(duration) || duration < 0) {
    throw new RangeError("duration precisa ser um número maior ou igual a zero.");
  }

  return {
    id: options.id === undefined ? null : String(options.id),
    title: options.title === undefined ? "" : String(options.title),
    message: message.trim(),
    type,
    duration,
    dismissible: options.dismissible ?? true,
  };
}

/**
 * Cria as regiões de notificação.
 *
 * options.root: elemento HTML que receberá os avisos.
 * options.maxVisible: quantidade máxima de avisos simultâneos.
 * options.position: classe de posicionamento para o CSS.
 */
export function createNotificationSystem(options = {}) {
  const root = options.root ?? globalThis.document?.querySelector("#app");
  validateRoot(root);

  const maxVisible = options.maxVisible ?? NOTIFICATION_DEFAULTS.maxVisible;

  if (!Number.isInteger(maxVisible) || maxVisible < 1) {
    throw new RangeError("maxVisible precisa ser um inteiro maior que zero.");
  }

  const document = root.ownerDocument;
  const container = createElement(
    document,
    "div",
    "chess-rpg-notifications"
  );

  container.dataset.position =
    options.position ?? NOTIFICATION_DEFAULTS.position;

  container.setAttribute("aria-label", "Notificações do jogo");

  // As regiões são criadas vazias antes das mensagens, para que leitores
  // de tela possam detectar atualizações futuras.
  const politeRegion = createElement(
    document,
    "div",
    "chess-rpg-notifications__region chess-rpg-notifications__region--polite"
  );
  politeRegion.setAttribute("role", "status");
  politeRegion.setAttribute("aria-live", "polite");
  politeRegion.setAttribute("aria-atomic", "false");

  const urgentRegion = createElement(
    document,
    "div",
    "chess-rpg-notifications__region chess-rpg-notifications__region--urgent"
  );
  urgentRegion.setAttribute("role", "alert");
  urgentRegion.setAttribute("aria-live", "assertive");
  urgentRegion.setAttribute("aria-atomic", "true");

  container.append(politeRegion, urgentRegion);
  root.appendChild(container);

  const system = {
    root,
    container,
    politeRegion,
    urgentRegion,
    maxVisible,
    notifications: new Map(),
    nextId: 1,
    status: "active",
  };

  notificationSystems.add(system);
  return system;
}

/** Exibe uma notificação e retorna seu identificador. */
export function notify(system, message, options = {}) {
  assertNotificationSystem(system);

  const data = normalizeNotification(message, options);

  if (data.id && system.notifications.has(data.id)) {
    dismissNotification(system, data.id);
  }

  while (system.notifications.size >= system.maxVisible) {
    const oldestId = system.notifications.keys().next().value;
    dismissNotification(system, oldestId);
  }

  const id = data.id ?? `notification-${system.nextId++}`;
  const document = system.root.ownerDocument;

  const card = createElement(
    document,
    "article",
    `chess-rpg-notification chess-rpg-notification--${data.type}`
  );

  card.dataset.notificationId = id;
  card.dataset.type = data.type;

  const content = createElement(
    document,
    "div",
    "chess-rpg-notification__content"
  );

  if (data.title) {
    const title = createElement(
      document,
      "strong",
      "chess-rpg-notification__title",
      data.title
    );
    content.appendChild(title);
  }

  const paragraph = createElement(
    document,
    "p",
    "chess-rpg-notification__message",
    data.message
  );
  content.appendChild(paragraph);
  card.appendChild(content);

  let dismissButton = null;

  if (data.dismissible) {
    dismissButton = createElement(
      document,
      "button",
      "chess-rpg-notification__dismiss",
      "Fechar"
    );

    dismissButton.type = "button";
    dismissButton.setAttribute(
      "aria-label",
      data.title
        ? `Fechar notificação: ${data.title}`
        : "Fechar notificação"
    );

    dismissButton.addEventListener("click", () => {
      dismissNotification(system, id);
    });

    card.appendChild(dismissButton);
  }

  const region = data.type === NOTIFICATION_TYPES.ERROR
    ? system.urgentRegion
    : system.politeRegion;

  region.appendChild(card);

  const entry = {
    id,
    type: data.type,
    title: data.title,
    message: data.message,
    element: card,
    timer: null,
    region,
  };

  system.notifications.set(id, entry);

  if (data.duration > 0) {
    const view = document.defaultView;
    const schedule = view?.setTimeout?.bind(view) ?? setTimeout;

    entry.timer = schedule(() => {
      if (system.status === "active") {
        dismissNotification(system, id);
      }
    }, data.duration);
  }

  return id;
}

/** Remove uma notificação pelo identificador. */
export function dismissNotification(system, notificationId) {
  assertNotificationSystem(system);

  const id = String(notificationId);
  const entry = system.notifications.get(id);

  if (!entry) return false;

  if (entry.timer !== null) {
    const view = system.root.ownerDocument.defaultView;
    const cancel = view?.clearTimeout?.bind(view) ?? clearTimeout;
    cancel(entry.timer);
  }

  entry.element.remove();
  system.notifications.delete(id);

  return true;
}

/** Remove todas as notificações atualmente visíveis. */
export function clearNotifications(system) {
  assertNotificationSystem(system);

  const ids = [...system.notifications.keys()];

  for (const id of ids) {
    dismissNotification(system, id);
  }

  return ids.length;
}

/** Atualiza a quantidade máxima de notificações simultâneas. */
export function setNotificationLimit(system, maxVisible) {
  assertNotificationSystem(system);

  if (!Number.isInteger(maxVisible) || maxVisible < 1) {
    throw new RangeError("maxVisible precisa ser um inteiro maior que zero.");
  }

  system.maxVisible = maxVisible;

  while (system.notifications.size > maxVisible) {
    const oldestId = system.notifications.keys().next().value;
    dismissNotification(system, oldestId);
  }

  return system.maxVisible;
}

/** Retorna uma cópia dos dados das notificações visíveis. */
export function getNotificationSnapshot(system) {
  assertNotificationSystem(system);

  return {
    status: system.status,
    count: system.notifications.size,
    maxVisible: system.maxVisible,
    notifications: [...system.notifications.values()].map((entry) => ({
      id: entry.id,
      type: entry.type,
      title: entry.title,
      message: entry.message,
    })),
  };
}

/** Remove o sistema e cancela todos os temporizadores ativos. */
export function destroyNotificationSystem(system) {
  assertNotificationSystem(system);

  clearNotifications(system);
  system.container.remove();
  system.status = "disposed";
  notificationSystems.delete(system);

  return true;
}
