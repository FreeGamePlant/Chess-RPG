import { renderPixelKaomojis } from "../interface/pixelKaomoji.js?v=kaomojiScale02";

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
      pointer-events: auto;
      cursor: pointer;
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
    .chess-rpg-world-bubble[data-dismissible="false"] { pointer-events: none; cursor: default; }
    .chess-rpg-world-bubble__speaker {
      display: block;
      margin-bottom: 6px;
      color: #8a3c22;
      font-size: 8px;
    }
    @media (max-width:800px),(pointer:coarse) {
      .chess-rpg-world-bubble {
        max-width:min(280px,calc(100vw - 24px));
        padding:8px 10px;
        font-size:clamp(8px,2vw,10px);
        line-height:1.6;
        max-height:34dvh;
        overflow-y:auto;
        overscroll-behavior:contain;
      }
      .chess-rpg-world-bubble__speaker{font-size:7px;line-height:1.6}
    }
    @media (orientation:landscape) and (max-height:520px) and (pointer:coarse) {
      .chess-rpg-world-bubble{max-width:min(260px,54vw);max-height:38dvh}
    }
  `;
  document.head.appendChild(style);
}

export function createWorldSpeechBubbles({ THREE, root, camera, renderer, onBubbleVisibilityChange = () => {}, onCharacter = null }) {
  if (!THREE?.Vector3 || !root?.ownerDocument || !camera || !renderer?.domElement) {
    throw new TypeError("root, camera e renderer são necessários para os balões.");
  }
  const document = root.ownerDocument;
  installStyles(document);
  const system = {
    THREE, root, camera, renderer, bubbles: new Map(), status: "active",
    vector: new THREE.Vector3(),
    bounds: new THREE.Box3(),
    onBubbleVisibilityChange,
    onCharacter: typeof onCharacter === "function" ? onCharacter : null,
  };
  systems.add(system);
  return system;
}

export function showWorldSpeechBubble(system, { id, speaker, text, object, animationDurationMs, typingIntervalMs = 34, onCharacter, dismissible = true, screenOffsetX = 0, screenOffsetY = 0 }) {
  assertSystem(system);
  if (!id || !object?.getWorldPosition || typeof text !== "string" || !text.trim()) {
    throw new TypeError("A fala precisa de id, texto e personagem 3D.");
  }
  hideWorldSpeechBubble(system, id);

  const document = system.root.ownerDocument;
  const bubble = document.createElement("div");
  bubble.className = "chess-rpg-world-bubble";
  bubble.dataset.dismissible = String(Boolean(dismissible));
  if (dismissible) {
    bubble.setAttribute("role", "button");
    bubble.setAttribute("tabindex", "0");
    bubble.setAttribute("aria-label", `Fechar fala de ${String(speaker ?? "personagem")}`);
  } else {
    bubble.setAttribute("role", "status");
    bubble.setAttribute("aria-live", "polite");
  }
  const name = document.createElement("span");
  name.className = "chess-rpg-world-bubble__speaker";
  name.textContent = String(speaker ?? "???");
  const content = document.createElement("span");
  const typingTextNode = document.createTextNode("");
  content.appendChild(typingTextNode);
  bubble.append(name, content);
  system.root.appendChild(bubble);
  if (dismissible) {
    bubble.addEventListener("click", () => hideWorldSpeechBubble(system, id));
    bubble.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        hideWorldSpeechBubble(system, id);
      }
    });
  }

  // 1,5 décimos de segundo por letra; espaços e pontuação não contam.
  const letterCount = [...text].filter((character) => Boolean(character) && character.toLocaleLowerCase() !== character.toLocaleUpperCase()).length;
  const duration = Number.isFinite(animationDurationMs)
    ? Math.max(150, animationDurationMs)
    : Math.max(150, letterCount * 150);
  object.updateWorldMatrix?.(true, true);
  const anchorWorld = new system.THREE.Vector3();
  object.getWorldPosition(anchorWorld);
  const anchorBounds = system.bounds.setFromObject(object);
  const anchorHeadOffset = anchorBounds.isEmpty()
    ? Number(object.userData?.speechHeight ?? 2.2)
    : Math.max(Number(object.userData?.speechHeight ?? 2.2), anchorBounds.max.y - anchorWorld.y + 0.38);
  const entry = {
    element: bubble,
    object,
    text,
    anchorLocalY: Number(object.position?.y) || 0,
    anchorHeadOffset,
    screenOffsetX: Number(screenOffsetX) || 0,
    screenOffsetY: Number(screenOffsetY) || 0,
    typingTimer: null,
    // A animação de fala pertence ao personagem; o balão compensa o deslocamento.
    pulse: {
      elapsed: 0,
      duration,
      baseScale: object.scale?.clone?.() ?? null,
      lastOffset: 0,
    },
  };
  system.bubbles.set(String(id), entry);

  const characters = [...text];
  const characterVoice = typeof onCharacter === "function" ? onCharacter : system.onCharacter;
  let characterIndex = 0;
  const revealNext = () => {
    if (system.bubbles.get(String(id)) !== entry) return;
    if (characterIndex >= characters.length) {
      entry.typingTimer = null;
      renderPixelKaomojis(content, text);
      return;
    }
    const character = characters[characterIndex++];
    typingTextNode.appendData(character);
    if (Boolean(character) && character.toLocaleLowerCase() !== character.toLocaleUpperCase()) characterVoice?.(character, speaker);
    const interval = Number.isFinite(typingIntervalMs) ? Math.max(12, typingIntervalMs) : 34;
    const pause = /[,.!?;:…]/u.test(character) ? interval * 4 : 0;
    entry.typingTimer = globalThis.setTimeout(revealNext, interval + pause);
  };
  revealNext();
  system.onBubbleVisibilityChange(String(id), true, object);
  updateWorldSpeechBubbles(system);
  return bubble;
}

export function hideWorldSpeechBubble(system, id) {
  assertSystem(system);
  const entry = system.bubbles.get(String(id));
  if (!entry) return false;
  if (entry.typingTimer !== null) globalThis.clearTimeout(entry.typingTimer);
  entry.element.remove();
  if (entry.pulse?.baseScale && entry.object.scale) {
    entry.object.scale.copy(entry.pulse.baseScale);
  }
  if (entry.pulse?.lastOffset && entry.object.position) {
    entry.object.position.y -= entry.pulse.lastOffset;
  }
  system.bubbles.delete(String(id));
  system.onBubbleVisibilityChange(String(id), false, entry.object);
  return true;
}

export function clearWorldSpeechBubbles(system) {
  assertSystem(system);
  const ids = [...system.bubbles.keys()];
  for (const id of ids) hideWorldSpeechBubble(system, id);
  return ids.length;
}

export function updateWorldSpeechBubbles(system, deltaTime = 1 / 60) {
  assertSystem(system);
  const point = system.vector;
  const rect = system.renderer.domElement.getBoundingClientRect();

  for (const [id, entry] of system.bubbles) {
    if (!entry.object.parent) {
      entry.element.remove();
      system.bubbles.delete(id);
      continue;
    }
    if (entry.pulse?.baseScale && entry.object.scale) {
      entry.pulse.elapsed = Math.min(entry.pulse.duration, entry.pulse.elapsed + Math.max(0, deltaTime) * 1000);
      const progress = entry.pulse.elapsed / entry.pulse.duration;
      const active = progress >= 1 ? 0 : 1 - progress;
      const bounce = Math.abs(Math.sin(entry.pulse.elapsed / 1000 * Math.PI * 4)) * active;
      const baseY = entry.object.position.y - entry.pulse.lastOffset;
      const jumpOffset = bounce * 0.18;
      entry.object.position.y = baseY + jumpOffset;
      entry.pulse.lastOffset = jumpOffset;
      entry.object.scale.set(
        entry.pulse.baseScale.x * (1 - bounce * 0.055),
        entry.pulse.baseScale.y * (1 + bounce * 0.16),
        entry.pulse.baseScale.z * (1 - bounce * 0.055)
      );
    }
    entry.object.updateWorldMatrix?.(true, true);
    entry.object.getWorldPosition(point);
    // Compensa o deslocamento vertical local da animação (fala, salto ou idle).
    // X/Z continuam acompanhando a peça; a altura do balão fica fixa em relação
    // à pose-base capturada quando a fala começou.
    const animatedVerticalOffset = (Number(entry.object.position?.y) || 0) - entry.anchorLocalY;
    point.y = point.y - animatedVerticalOffset + entry.anchorHeadOffset;
    point.project(system.camera);
    const visible = point.z >= -1 && point.z <= 1;
    entry.element.hidden = !visible;
    if (!visible) continue;
    const projectedLeft = rect.left + (point.x * 0.5 + 0.5) * rect.width + entry.screenOffsetX;
    const bubbleWidth = entry.element.getBoundingClientRect().width || 0;
    const minLeft = rect.left + bubbleWidth / 2 + 8;
    const maxLeft = rect.right - bubbleWidth / 2 - 8;
    const safeLeft = Math.max(minLeft, Math.min(maxLeft, projectedLeft));
    entry.element.style.left = `${safeLeft}px`;
    entry.element.style.top = `${rect.top + (-point.y * 0.5 + 0.5) * rect.height + entry.screenOffsetY}px`;
  }
  return system.bubbles.size;
}

export function destroyWorldSpeechBubbles(system) {
  assertSystem(system);
  for (const entry of system.bubbles.values()) {
    if (entry.typingTimer !== null) globalThis.clearTimeout(entry.typingTimer);
    entry.element.remove();
    if (entry.pulse?.baseScale && entry.object.scale) {
      entry.object.scale.copy(entry.pulse.baseScale);
    }
    if (entry.pulse?.lastOffset && entry.object.position) {
      entry.object.position.y -= entry.pulse.lastOffset;
    }
  }
  system.bubbles.clear();
  system.status = "disposed";
  systems.delete(system);
  return true;
}
