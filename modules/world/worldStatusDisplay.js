/**
 * Chess RPG — HUD de economia, nível e experiência das peças.
 * Os dados são vinculados aos modelos 3D e podem ser usados pelo mapa inteiro.
 */

const displays = new WeakSet();

const REWARDS = Object.freeze({
  P: { xp: 5, gcc: 3 },
  N: { xp: 12, gcc: 8 },
  B: { xp: 12, gcc: 8 },
  R: { xp: 18, gcc: 12 },
  Q: { xp: 30, gcc: 20 },
  K: { xp: 40, gcc: 30 },
  M: { xp: 0, gcc: 0 },
});

function installStyles(document) {
  if (document.getElementById("chess-rpg-status-style")) return;
  const style = document.createElement("style");
  style.id = "chess-rpg-status-style";
  style.textContent = `
    .chess-rpg-gcc {
      position: fixed; z-index: 25; top: 16px; left: 16px;
      display: flex; align-items: center; gap: 9px;
      padding: 11px 14px; color: #fff0bd; background: #171d2a;
      border: 3px solid #d9b86c; box-shadow: 4px 4px 0 #090c13;
      font: 10px/1.5 "Press Start 2P", monospace;
      pointer-events: none;
    }
    .chess-rpg-gcc__coin { color: #f4c64e; font-size: 15px; }
    .chess-rpg-piece-status {
      position: fixed; z-index: 24; min-width: 112px; max-width: 190px;
      padding: 5px 7px; color: #fff5db; text-align: center;
      background: rgba(16, 19, 27, .92); border: 2px solid #d9b86c;
      box-shadow: 3px 3px 0 #090c13; pointer-events: none;
      font: 7px/1.6 "Press Start 2P", monospace;
      transform: translate(-50%, -100%); image-rendering: pixelated;
    }
    .chess-rpg-piece-status__name { display:block; margin-bottom:4px; }
    .chess-rpg-piece-status__level { display:block; color:#f4d995; margin-bottom:4px; }
    .chess-rpg-piece-status__bar {
      height: 6px; overflow:hidden; background:#383d49;
      border:1px solid #080b10;
    }
    .chess-rpg-piece-status__fill { height:100%; width:0; background:#58c987; }
    .chess-rpg-piece-status[hidden] { display:none; }
  `;
  document.head.appendChild(style);
}

function validate(display) {
  if (!display || !displays.has(display) || display.status !== "active") {
    throw new TypeError("HUD de status inválido ou encerrado.");
  }
}

export function createWorldStatusDisplay({ THREE, root, camera, renderer, initialGCC = 0 }) {
  if (!THREE?.Vector3 || !root?.ownerDocument || !camera || !renderer?.domElement) {
    throw new TypeError("Three.js, root, câmera e renderer são necessários para o HUD.");
  }
  const document = root.ownerDocument;
  installStyles(document);
  const currency = document.createElement("div");
  currency.className = "chess-rpg-gcc";
  currency.setAttribute("aria-live", "polite");
  const coin = document.createElement("span");
  coin.className = "chess-rpg-gcc__coin";
  coin.textContent = "●";
  const amount = document.createElement("span");
  currency.append(coin, amount);
  root.appendChild(currency);

  const display = {
    THREE, root, camera, renderer, currency, amount,
    entries: new Map(), vector: new THREE.Vector3(),
    gcc: Math.max(0, Math.floor(Number(initialGCC) || 0)),
    enabled: false, status: "active",
  };
  displays.add(display);
  renderCurrency(display);
  return display;
}

function renderCurrency(display) {
  display.amount.textContent = `GCC: ${display.gcc}`;
}

export function registerWorldPieceStatus(display, { id, object, name, type = "P", level = 1, xp = 0, xpToNext = 100 }) {
  validate(display);
  if (!id || !object?.getWorldPosition) throw new TypeError("Peça e modelo 3D são obrigatórios.");
  if (display.entries.has(String(id))) unregisterWorldPieceStatus(display, id);
  const element = display.root.ownerDocument.createElement("div");
  element.className = "chess-rpg-piece-status";
  element.hidden = !display.enabled;
  const title = display.root.ownerDocument.createElement("span");
  title.className = "chess-rpg-piece-status__name";
  title.textContent = String(name || "Peça");
  const levelLabel = display.root.ownerDocument.createElement("span");
  levelLabel.className = "chess-rpg-piece-status__level";
  const bar = display.root.ownerDocument.createElement("div");
  bar.className = "chess-rpg-piece-status__bar";
  const fill = display.root.ownerDocument.createElement("div");
  fill.className = "chess-rpg-piece-status__fill";
  bar.appendChild(fill);
  element.append(title, levelLabel, bar);
  display.root.appendChild(element);
  const entry = {
    id: String(id), object, name: title.textContent, type,
    level: Math.max(1, Math.floor(level)), xp: Math.max(0, Number(xp) || 0),
    xpToNext: Math.max(1, Number(xpToNext) || 100),
    element, levelLabel, fill, bubbleVisible: false,
  };
  display.entries.set(entry.id, entry);
  renderPieceStatus(entry);
  return entry;
}

function renderPieceStatus(entry) {
  entry.levelLabel.textContent = `NÍVEL ${entry.level}`;
  entry.fill.style.width = `${Math.min(100, entry.xp / entry.xpToNext * 100)}%`;
  entry.element.hidden = !entry.element.dataset.enabled || entry.bubbleVisible;
}

export function setWorldStatusDisplayEnabled(display, enabled) {
  validate(display);
  display.enabled = Boolean(enabled);
  for (const entry of display.entries.values()) {
    entry.element.dataset.enabled = display.enabled ? "true" : "";
    entry.element.hidden = !display.enabled || entry.bubbleVisible;
  }
  return display.enabled;
}

export function toggleWorldStatusDisplay(display) {
  validate(display);
  return setWorldStatusDisplayEnabled(display, !display.enabled);
}

export function setWorldPieceBubbleVisible(display, id, visible) {
  validate(display);
  const entry = display.entries.get(String(id));
  if (!entry) return false;
  entry.bubbleVisible = Boolean(visible);
  entry.element.hidden = !display.enabled || entry.bubbleVisible;
  return true;
}

export function unregisterWorldPieceStatus(display, id) {
  validate(display);
  const entry = display.entries.get(String(id));
  if (!entry) return false;
  entry.element.remove();
  display.entries.delete(String(id));
  return true;
}

export function addWorldGCC(display, amount) {
  validate(display);
  const value = Math.floor(Number(amount));
  if (!Number.isFinite(value) || value < 0) throw new RangeError("A quantidade de GCC deve ser positiva.");
  display.gcc += value;
  renderCurrency(display);
  return display.gcc;
}

export function grantWorldChestReward(display, random = Math.random) {
  validate(display);
  if (typeof random !== "function") throw new TypeError("random precisa ser uma função.");
  const reward = 200 + Math.floor(Math.min(0.999999, Math.max(0, random())) * 101);
  addWorldGCC(display, reward);
  return reward;
}

export function grantWorldPieceDefeatReward(display, pieceType, recipientId = "joker-pawn-player") {
  validate(display);
  const reward = REWARDS[pieceType];
  if (!reward) throw new RangeError(`Tipo de peça sem recompensa configurada: ${pieceType}`);
  addWorldGCC(display, reward.gcc);
  const progress = display.entries.has(String(recipientId))
    ? addWorldPieceXP(display, recipientId, reward.xp)
    : null;
  return { ...reward, progress };
}

export function addWorldPieceXP(display, id, amount) {
  validate(display);
  const entry = display.entries.get(String(id));
  if (!entry) throw new Error(`Status da peça não encontrado: ${id}`);
  const value = Number(amount);
  if (!Number.isFinite(value) || value < 0) throw new RangeError("XP precisa ser um valor positivo.");
  entry.xp += value;
  while (entry.xp >= entry.xpToNext) {
    entry.xp -= entry.xpToNext;
    entry.level += 1;
    entry.xpToNext = Math.ceil(entry.xpToNext * 1.25);
  }
  renderPieceStatus(entry);
  return { level: entry.level, xp: entry.xp, xpToNext: entry.xpToNext };
}

export function updateWorldStatusDisplay(display) {
  validate(display);
  const point = display.vector;
  const rect = display.renderer.domElement.getBoundingClientRect();
  for (const entry of display.entries.values()) {
    if (!entry.object.parent) {
      entry.element.remove();
      display.entries.delete(entry.id);
      continue;
    }
    if (!display.enabled || entry.bubbleVisible) continue;
    entry.object.getWorldPosition(point);
    point.y += Number(entry.object.userData?.speechHeight ?? 2.2) + 0.65;
    point.project(display.camera);
    const visible = point.z >= -1 && point.z <= 1;
    entry.element.hidden = !visible;
    if (!visible) continue;
    entry.element.style.left = `${rect.left + (point.x * .5 + .5) * rect.width}px`;
    entry.element.style.top = `${rect.top + (-point.y * .5 + .5) * rect.height}px`;
  }
  return display.entries.size;
}

export function restoreWorldStatusSnapshot(display, snapshot) {
  validate(display);
  if (!snapshot || typeof snapshot !== "object") throw new TypeError("Dados de progresso inválidos.");
  display.gcc = Math.max(0, Math.floor(Number(snapshot.gcc) || 0));
  renderCurrency(display);
  if (Array.isArray(snapshot.pieces)) {
    for (const saved of snapshot.pieces) {
      const entry = display.entries.get(String(saved.id));
      if (!entry) continue;
      entry.level = Math.max(1, Math.floor(Number(saved.level) || 1));
      entry.xp = Math.max(0, Number(saved.xp) || 0);
      entry.xpToNext = Math.max(1, Number(saved.xpToNext) || 100);
      renderPieceStatus(entry);
    }
  }
  return getWorldStatusSnapshot(display);
}

export function getWorldStatusSnapshot(display) {
  validate(display);
  return {
    gcc: display.gcc,
    enabled: display.enabled,
    pieces: [...display.entries.values()].map(({ id, name, type, level, xp, xpToNext }) => ({
      id, name, type, level, xp, xpToNext,
    })),
  };
}

export function destroyWorldStatusDisplay(display) {
  validate(display);
  for (const entry of display.entries.values()) entry.element.remove();
  display.entries.clear();
  display.currency.remove();
  display.status = "disposed";
  displays.delete(display);
  return true;
}
