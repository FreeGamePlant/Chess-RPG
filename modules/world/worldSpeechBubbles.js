/**
 * Chess RPG — Balões de fala 3D.
 * O balão é HTML pixelado projetado sobre a posição 3D do personagem.
 */

const systems = new WeakSet();

function assertSystem(system) {
  if (!system || !systems.has(system) || system.status !== "active") {
    throw new TypeError("Sistema de balões inválido ou encerrado.");
  }
}

function installStyles(document) {
  if (document.getElementById("chess-rpg-world-bubbles-style")) return;
  const style = document.createElement("style");
  style.id = "chess-rpg-world-bubbles-style";
  style.textContent = `
    .chess-rpg-world-bubble {
      position: fixed;
      z-index: 30;
      max-width: min(320px, 42vw);
      padding: 10px 12px;
      color: #211b16;
      background: #fff4d6;
      border: 3px solid #35291f;
      box-shadow: 4px 4px 0 #17130f;
      font: 10px/1.65 "Press Start 2P", monospace;
      overflow-wrap: anywhere;
      pointer-events: none;
      transform: translate(-50%, -100%);
      image-rendering: pixelated;
      white-space: pre-wrap;
    }
    .chess-rpg-world-bubble::after {
      content: "";
      position: absolute;
      left: 18px;
      bottom: -9px;
      width: 12px;
      height: 12px;
      background: #fff4d6;
      border-right: 3px solid #35291f;
      border-bottom: 3px solid #35291f;
      transform: rotate(45deg);
    }
    .chess-rpg-world-bubble__speaker {
      display: block;
      margin-bottom: 6px;
      color: #8a3c22;
      font-size: 8px;
    }
  `;
  document.head.appendChild(style);
}

export function createWorldSpeechBubbles({ root, camera, renderer }) {
  if (!root?.ownerDocument || !camera || !renderer?.domElement) {
    throw new TypeError("root, camera e renderer são necessários para os balões.");
  }
  const document = root.ownerDocument;
  installStyles(document);
  const system = {
    root, camera, renderer, bubbles: new Map(), status: "active",
    vector: null,
  };
  systems.add(system);
  return system;
}

export function showWorldSpeechBubble(system, { id, speaker, text, object, animationDurationMs }) {
  assertSystem(system);
  if (!id || !object?.getWorldPosition || typeof text !== "string" || !text.trim()) {
    throw new TypeError("A fala precisa de id, texto e personagem 3D.");
  }
  hideWorldSpeechBubble(system, id);

  const document = system.root.ownerDocument;
  const bubble = document.createElement("div");
  bubble.className = "chess-rpg-world-bubble";
  bubble.setAttribute("role", "status");
  const name = document.createElement("span");
  name.className = "chess-rpg-world-bubble__speaker";
  name.textContent = String(speaker ?? "???");
  const content = document.createElement("span");
  content.textContent = text;
  bubble.append(name, content);
  system.root.appendChild(bubble);

  const duration = Number.isFinite(animationDurationMs)
    ? Math.max(80, animationDurationMs)
    : Math.max(80, text.length * 1.5);
  if (typeof object.animate === "function") {
    object.animate(
      [
        { transform: "scale(1, 1)" },
        { transform: "scale(0.96, 0.96)", offset: 0.25 },
        { transform: "scale(1.045, 1.045)", offset: 0.58 },
        { transform: "scale(1, 1)" },
      ],
      { duration, iterations: 1, easing: "ease-out" }
    );
  }

  system.bubbles.set(String(id), { element: bubble, object, text });
  updateWorldSpeechBubbles(system);
  return bubble;
}

export function hideWorldSpeechBubble(system, id) {
  assertSystem(system);
  const entry = system.bubbles.get(String(id));
  if (!entry) return false;
  entry.element.remove();
  system.bubbles.delete(String(id));
  return true;
}

export function updateWorldSpeechBubbles(system) {
  assertSystem(system);
  const THREE = system.camera.position?.constructor;
  if (!THREE) return 0;
  const Vector3 = system.camera.constructor?.name === "PerspectiveCamera"
    ? system.camera.position.constructor
    : system.camera.position.constructor;
  const point = system.vector ?? new Vector3();
  system.vector = point;
  const rect = system.renderer.domElement.getBoundingClientRect();

  for (const [id, entry] of system.bubbles) {
    if (!entry.object.parent) {
      entry.element.remove();
      system.bubbles.delete(id);
      continue;
    }
    entry.object.getWorldPosition(point);
    point.y += Number(entry.object.userData?.speechHeight ?? 2.2);
    point.project(system.camera);
    const visible = point.z >= -1 && point.z <= 1;
    entry.element.hidden = !visible;
    if (!visible) continue;
    entry.element.style.left = `${rect.left + (point.x * 0.5 + 0.5) * rect.width}px`;
    entry.element.style.top = `${rect.top + (-point.y * 0.5 + 0.5) * rect.height}px`;
  }
  return system.bubbles.size;
}

export function destroyWorldSpeechBubbles(system) {
  assertSystem(system);
  for (const entry of system.bubbles.values()) entry.element.remove();
  system.bubbles.clear();
  system.status = "disposed";
  systems.delete(system);
  return true;
}
