/**
 * Chess RPG - Exploration
 *
 * Responsabilidade:
 * Integrar o mundo ativo, o personagem controlado, os comandos,
 * a câmera e as colisões em um único ciclo de exploração.
 *
 * Este módulo não cria modelos 3D nem controla aliados. Ele coordena
 * os módulos especializados e aplica o resultado seguro do movimento.
 */

import { updateWorld } from "./world.js";
import {
  getWorldMovementDirection,
  setWorldControlsEnabled,
} from "./controlWorld.js";
import { resolveWorldPosition } from "./worldLimitationsBoxes.js";

export const EXPLORATION_DEFAULTS = Object.freeze({
  characterRadius: 0.35,
  characterHeight: 1.8,
  rotationSpeed: 10,
  maxDeltaTime: 0.1,
});

const explorationSessions = new WeakSet();

function assertObject3D(object, label) {
  if (!object || typeof object !== "object" || !object.position) {
    throw new TypeError(`${label} precisa ser um objeto 3D com position.`);
  }
}

function assertSession(session) {
  if (
    !session ||
    typeof session !== "object" ||
    !explorationSessions.has(session)
  ) {
    throw new TypeError(
      "Sessão de exploração inválida. Use createExploration()."
    );
  }
}

function validateDeltaTime(deltaTime, maxDeltaTime) {
  if (!Number.isFinite(deltaTime) || deltaTime < 0) {
    throw new RangeError("deltaTime precisa ser um número positivo ou zero.");
  }

  return Math.min(deltaTime, maxDeltaTime);
}

/**
 * Cria uma sessão que conecta os módulos do mundo.
 *
 * O mundo precisa ter sido criado por createWorld() e ativado por enterWorld().
 */
export function createExploration({
  THREE,
  world,
  controller,
  camera,
  limitations,
  character,
  options = {},
}) {
  if (!THREE || typeof THREE.Vector3 !== "function") {
    throw new TypeError("A biblioteca Three.js é necessária.");
  }

  if (!world || world.status !== "active") {
    throw new Error("O mundo precisa estar ativo antes de iniciar a exploração.");
  }

  if (!controller || !controller.actions || !controller.keyBindings) {
    throw new TypeError("Um controlador de mundo válido é necessário.");
  }

  if (!camera || typeof camera.getWorldDirection !== "function") {
    throw new TypeError("Uma câmera 3D válida é necessária.");
  }

  if (!limitations || !(limitations.obstacles instanceof Map)) {
    throw new TypeError("As limitações do mundo precisam ser inicializadas.");
  }

  assertObject3D(character, "character");

  const config = {
    ...EXPLORATION_DEFAULTS,
    ...options,
  };

  for (const key of ["characterRadius", "characterHeight", "rotationSpeed", "maxDeltaTime"]) {
    if (!Number.isFinite(config[key]) || config[key] < 0) {
      throw new RangeError(`${key} precisa ser um número positivo ou zero.`);
    }
  }

  if (config.characterHeight === 0 || config.maxDeltaTime === 0) {
    throw new RangeError("characterHeight e maxDeltaTime precisam ser maiores que zero.");
  }

  const session = {
    THREE,
    world,
    controller,
    camera,
    limitations,
    character,
    options: config,
    status: "active",
    elapsedTime: 0,
    lastResult: null,
  };

  explorationSessions.add(session);
  setWorldControlsEnabled(controller, true);

  return session;
}

/**
 * Atualiza um passo da exploração.
 * Deve ser chamada dentro do loop de animação do jogo.
 */
export function updateExploration(session, deltaTime) {
  assertSession(session);

  if (session.status !== "active") {
    return { updated: false, reason: "session-inactive" };
  }

  if (session.world.status !== "active") {
    return { updated: false, reason: "world-inactive" };
  }

  const dt = validateDeltaTime(deltaTime, session.options.maxDeltaTime);

  if (dt === 0) {
    return { updated: false, reason: "zero-delta" };
  }

  updateWorld(session.world, dt);

  const direction = getWorldMovementDirection(
    session.controller,
    session.camera,
    session.THREE
  );

  let movement = {
    moved: false,
    blocked: false,
    running: false,
    distance: 0,
    direction: { x: direction.x, z: direction.z },
    collision: null,
  };

  if (direction.lengthSq() > 0) {
    const running = session.controller.actions.has("run");
    const speed = session.controller.moveSpeed *
      (running ? session.controller.runMultiplier : 1);
    const distance = speed * dt;

    const currentPosition = {
      x: session.character.position.x,
      y: session.character.position.y,
      z: session.character.position.z,
    };

    const desiredPosition = {
      x: currentPosition.x + direction.x * distance,
      y: currentPosition.y,
      z: currentPosition.z + direction.z * distance,
    };

    const resolution = resolveWorldPosition(
      session.THREE,
      session.limitations,
      currentPosition,
      desiredPosition,
      {
        radius: session.options.characterRadius,
        height: session.options.characterHeight,
      }
    );

    if (resolution.moved) {
      session.character.position.set(
        resolution.position.x,
        resolution.position.y,
        resolution.position.z
      );
    }

    movement = {
      moved: resolution.moved,
      blocked: resolution.blocked,
      running,
      distance: resolution.moved
        ? Math.hypot(
            resolution.position.x - currentPosition.x,
            resolution.position.z - currentPosition.z
          )
        : 0,
      direction: { x: direction.x, z: direction.z },
      collision: resolution.collision,
    };

    if (movement.moved && typeof session.character.rotation?.set === "function") {
      const targetAngle = Math.atan2(direction.x, direction.z);
      let difference = targetAngle - session.character.rotation.y;

      while (difference > Math.PI) difference -= Math.PI * 2;
      while (difference < -Math.PI) difference += Math.PI * 2;

      const maxRotation = session.options.rotationSpeed * dt;
      session.character.rotation.y += Math.max(
        -maxRotation,
        Math.min(maxRotation, difference)
      );
    }
  }

  session.elapsedTime += dt;
  session.lastResult = {
    updated: true,
    deltaTime: dt,
    elapsedTime: session.elapsedTime,
    movement,
  };

  return session.lastResult;
}

/** Suspende a exploração e limpa teclas que poderiam ficar presas. */
export function pauseExploration(session) {
  assertSession(session);

  if (session.status !== "active") return false;

  session.status = "paused";
  setWorldControlsEnabled(session.controller, false);
  return true;
}

/** Retoma uma sessão pausada. */
export function resumeExploration(session) {
  assertSession(session);

  if (session.status !== "paused" || session.world.status !== "active") {
    return false;
  }

  session.status = "active";
  setWorldControlsEnabled(session.controller, true);
  return true;
}

/** Encerra a sessão sem destruir o mundo nem o personagem. */
export function stopExploration(session) {
  assertSession(session);

  if (session.status === "stopped") return false;

  session.status = "stopped";
  setWorldControlsEnabled(session.controller, false);
  return true;
}

/** Retorna informações da sessão sem expor referências 3D. */
export function getExplorationSnapshot(session) {
  assertSession(session);

  return {
    status: session.status,
    worldId: session.world.id,
    characterName: session.character.name || null,
    elapsedTime: session.elapsedTime,
    lastResult: session.lastResult
      ? {
          ...session.lastResult,
          movement: { ...session.lastResult.movement },
        }
      : null,
  };
}
