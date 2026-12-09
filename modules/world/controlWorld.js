/**
 * Chess RPG - World Controls
 *
 * Responsabilidade:
 * Controlar a intenção de movimento do personagem no mundo 3D.
 * Este módulo não decide colisões nem regras de exploração: ele recebe
 * comandos (teclado ou interface) e os converte em movimento no plano X/Z.
 *
 * O personagem controlado pelo jogador é o Joker Pawn.
 * Makemake e os demais aliados terão acompanhamento/IA em outros módulos.
 */

export const WORLD_ACTIONS = Object.freeze({
  FORWARD: "forward",
  BACKWARD: "backward",
  LEFT: "left",
  RIGHT: "right",
  RUN: "run",
});

export const WORLD_CONTROL_DEFAULTS = Object.freeze({
  moveSpeed: 4,
  runMultiplier: 1.7,
  rotationSpeed: 10,
  keyBindings: Object.freeze({
    KeyW: WORLD_ACTIONS.FORWARD,
    ArrowUp: WORLD_ACTIONS.FORWARD,
    KeyS: WORLD_ACTIONS.BACKWARD,
    ArrowDown: WORLD_ACTIONS.BACKWARD,
    KeyA: WORLD_ACTIONS.LEFT,
    ArrowLeft: WORLD_ACTIONS.LEFT,
    KeyD: WORLD_ACTIONS.RIGHT,
    ArrowRight: WORLD_ACTIONS.RIGHT,
    ShiftLeft: WORLD_ACTIONS.RUN,
    ShiftRight: WORLD_ACTIONS.RUN,
  }),
});

const controllers = new WeakSet();

function validateObject3D(object, label) {
  if (!object || typeof object !== "object" || !object.position) {
    throw new TypeError(`${label} precisa ser um objeto 3D com position.`);
  }
}

/**
 * Cria um controlador independente de teclado.
 * O controlador pode ser ligado a eventos de teclado pela interface.
 */
export function createWorldController(options = {}) {
  const moveSpeed = Number(options.moveSpeed ?? WORLD_CONTROL_DEFAULTS.moveSpeed);
  const runMultiplier = Number(
    options.runMultiplier ?? WORLD_CONTROL_DEFAULTS.runMultiplier
  );
  const rotationSpeed = Number(
    options.rotationSpeed ?? WORLD_CONTROL_DEFAULTS.rotationSpeed
  );

  if (!Number.isFinite(moveSpeed) || moveSpeed < 0) {
    throw new RangeError("moveSpeed precisa ser um número positivo ou zero.");
  }

  if (!Number.isFinite(runMultiplier) || runMultiplier < 1) {
    throw new RangeError("runMultiplier precisa ser igual ou maior que 1.");
  }

  if (!Number.isFinite(rotationSpeed) || rotationSpeed < 0) {
    throw new RangeError("rotationSpeed precisa ser um número positivo ou zero.");
  }

  const controller = {
    actions: new Set(),
    keyBindings: {
      ...WORLD_CONTROL_DEFAULTS.keyBindings,
      ...(options.keyBindings ?? {}),
    },
    moveSpeed,
    runMultiplier,
    rotationSpeed,
    enabled: true,
    lastDirection: { x: 0, z: 1 },
  };

  controllers.add(controller);
  return controller;
}

/** Registra uma tecla pressionada. */
export function pressWorldKey(controller, code) {
  assertController(controller);

  if (!controller.enabled) return false;

  const action = controller.keyBindings[code];
  if (!action) return false;

  controller.actions.add(action);
  return true;
}

/** Registra a liberação de uma tecla. */
export function releaseWorldKey(controller, code) {
  assertController(controller);

  const action = controller.keyBindings[code];
  if (!action) return false;

  controller.actions.delete(action);
  return true;
}

/** Limpa os comandos ativos, útil ao perder foco ou abrir um menu. */
export function clearWorldInput(controller) {
  assertController(controller);
  controller.actions.clear();
}

/** Ativa ou desativa a recepção de comandos. */
export function setWorldControlsEnabled(controller, enabled) {
  assertController(controller);
  controller.enabled = Boolean(enabled);

  if (!controller.enabled) {
    clearWorldInput(controller);
  }

  return controller.enabled;
}

/**
 * Calcula a direção desejada considerando a orientação da câmera.
 * A direção é normalizada para que diagonais não sejam mais rápidas.
 */
export function getWorldMovementDirection(controller, camera, THREE) {
  assertController(controller);

  if (!controller.enabled) {
    return new THREE.Vector3(0, 0, 0);
  }

  const forward = Number(controller.actions.has(WORLD_ACTIONS.FORWARD)) -
    Number(controller.actions.has(WORLD_ACTIONS.BACKWARD));
  const right = Number(controller.actions.has(WORLD_ACTIONS.RIGHT)) -
    Number(controller.actions.has(WORLD_ACTIONS.LEFT));

  if (forward === 0 && right === 0) {
    return new THREE.Vector3(0, 0, 0);
  }

  const cameraForward = new THREE.Vector3();
  const cameraRight = new THREE.Vector3();

  camera.getWorldDirection(cameraForward);
  cameraForward.y = 0;

  if (cameraForward.lengthSq() > 0) {
    cameraForward.normalize();
  }

  cameraRight.crossVectors(cameraForward, new THREE.Vector3(0, 1, 0)).normalize();

  const direction = cameraForward
    .multiplyScalar(forward)
    .add(cameraRight.multiplyScalar(right));

  if (direction.lengthSq() > 0) {
    direction.normalize();
    controller.lastDirection = { x: direction.x, z: direction.z };
  }

  return direction;
}

/**
 * Aplica movimento básico no plano horizontal.
 * Colisões, limites do mundo e validação do terreno serão tratados
 * por worldLimitationsBoxes.js e exploration.js.
 */
export function moveWorldCharacter(controller, character, camera, deltaTime, THREE) {
  assertController(controller);
  validateObject3D(character, "character");

  if (!Number.isFinite(deltaTime) || deltaTime < 0) {
    throw new RangeError("deltaTime precisa ser um número positivo ou zero.");
  }

  if (!controller.enabled || deltaTime === 0) {
    return { moved: false, direction: { x: 0, z: 0 } };
  }

  const direction = getWorldMovementDirection(controller, camera, THREE);

  if (direction.lengthSq() === 0) {
    return { moved: false, direction: { x: 0, z: 0 } };
  }

  const isRunning = controller.actions.has(WORLD_ACTIONS.RUN);
  const speed = controller.moveSpeed * (isRunning ? controller.runMultiplier : 1);
  const distance = speed * deltaTime;

  character.position.addScaledVector(direction, distance);

  if (typeof character.rotation?.set === "function") {
    const targetAngle = Math.atan2(direction.x, direction.z);
    const currentAngle = character.rotation.y;
    let difference = targetAngle - currentAngle;

    while (difference > Math.PI) difference -= Math.PI * 2;
    while (difference < -Math.PI) difference += Math.PI * 2;

    const maxRotation = controller.rotationSpeed * deltaTime;
    character.rotation.y += Math.max(
      -maxRotation,
      Math.min(maxRotation, difference)
    );
  }

  return {
    moved: true,
    running: isRunning,
    distance,
    direction: { x: direction.x, z: direction.z },
  };
}

function assertController(controller) {
  if (!controller || typeof controller !== "object" || !controllers.has(controller)) {
    throw new TypeError(
      "Controlador inválido. Crie-o usando createWorldController()."
    );
  }
}
