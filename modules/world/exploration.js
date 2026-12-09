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
  tileSize: 2,
  tileArrivalTolerance: 0.035,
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
  board = null,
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
    tileSize: Number(options.tileSize ?? board?.tileSize ?? EXPLORATION_DEFAULTS.tileSize),
    gridOriginX: Number(options.gridOriginX ?? (board ? board.group.position.x + board.tileSize / 2 : 1)),
    gridOriginZ: Number(options.gridOriginZ ?? (board ? board.group.position.z + board.tileSize / 2 : 1)),
  };

  for (const key of ["characterRadius", "characterHeight", "rotationSpeed", "maxDeltaTime", "tileSize", "tileArrivalTolerance"]) {
    if (!Number.isFinite(config[key]) || config[key] < 0) {
      throw new RangeError(`${key} precisa ser um número positivo ou zero.`);
    }
  }

  if (config.characterHeight === 0 || config.maxDeltaTime === 0 || config.tileSize === 0) {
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
    stepTarget: null,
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

  const inputDirection = getWorldMovementDirection(
    session.controller,
    session.camera,
    session.THREE
  );

  let movement = {
    moved: false,
    blocked: false,
    running: false,
    distance: 0,
    direction: { x: 0, z: 0 },
    collision: null,
    stepCompleted: false,
  };

  const { tileSize, gridOriginX, gridOriginZ, tileArrivalTolerance } = session.options;
  const running = session.controller.actions.has("run");
  const speed = session.controller.moveSpeed * (running ? session.controller.runMultiplier : 1);

  // Cada comando escolhe uma direção cardinal da grade. A personagem nunca
  // caminha em diagonal nem fica entre casas ao terminar um passo.
  if (!session.stepTarget && inputDirection.lengthSq() > 0) {
    const direction = Math.abs(inputDirection.x) > Math.abs(inputDirection.z)
      ? { x: Math.sign(inputDirection.x), z: 0 }
      : { x: 0, z: Math.sign(inputDirection.z) };

    const column = Math.round((session.character.position.x - gridOriginX) / tileSize);
    const row = Math.round((session.character.position.z - gridOriginZ) / tileSize);
    const target = {
      x: gridOriginX + (column + direction.x) * tileSize,
      y: session.character.position.y,
      z: gridOriginZ + (row + direction.z) * tileSize,
    };

    const current = {
      x: session.character.position.x,
      y: session.character.position.y,
      z: session.character.position.z,
    };
    const validation = resolveWorldPosition(
      session.THREE,
      session.limitations,
      current,
      target,
      {
        radius: session.options.characterRadius,
        height: session.options.characterHeight,
      }
    );

    const reachesRequestedSquare =
      Math.hypot(validation.position.x - target.x, validation.position.z - target.z) <= 0.05;

    if (reachesRequestedSquare) {
      session.stepTarget = {
        x: target.x,
        y: target.y,
        z: target.z,
        direction,
      };
    } else {
      movement.blocked = true;
      movement.collision = validation.collision ?? null;
      movement.direction = direction;
    }
  }

  if (session.stepTarget) {
    const target = session.stepTarget;
    const dx = target.x - session.character.position.x;
    const dz = target.z - session.character.position.z;
    const remaining = Math.hypot(dx, dz);
    const travel = Math.min(remaining, speed * dt);
    const ratio = remaining > 0 ? travel / remaining : 1;

    session.character.position.x += dx * ratio;
    session.character.position.z += dz * ratio;

    const targetAngle = Math.atan2(target.direction.x, target.direction.z);
    let difference = targetAngle - session.character.rotation.y;
    while (difference > Math.PI) difference -= Math.PI * 2;
    while (difference < -Math.PI) difference += Math.PI * 2;
    const maxRotation = session.options.rotationSpeed * dt;
    session.character.rotation.y += Math.max(-maxRotation, Math.min(maxRotation, difference));

    movement = {
      moved: travel > 0,
      blocked: false,
      running,
      distance: travel,
      direction: { ...target.direction },
      collision: null,
      stepCompleted: false,
    };

    if (remaining - travel <= tileArrivalTolerance) {
      session.character.position.set(target.x, target.y, target.z);
      session.stepTarget = null;
      movement.stepCompleted = true;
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
    tileSize: session.options.tileSize,
    movingBetweenSquares: Boolean(session.stepTarget),
  };
}
