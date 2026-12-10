/**
 * Chess RPG - Camera System
 *
 * Responsabilidade:
 * Criar e controlar a câmera usada na exploração e nas batalhas.
 * A câmera é um objeto independente da cena: quem renderiza o mundo
 * decide quando utilizá-la com renderer.render(scene, camera).
 *
 * OrbitControls é opcional e deve ser importado/injetado pela camada
 * de inicialização da aplicação, pois é um addon separado do Three.js.
 */

export const CAMERA_MODES = Object.freeze({
  EXPLORATION: "exploration",
  BATTLE: "battle",
  FIXED: "fixed",
});

export const CAMERA_DEFAULTS = Object.freeze({
  fov: 60,
  aspect: 16 / 9,
  near: 0.1,
  far: 1500,
  explorationOffset: Object.freeze({ x: 0, y: 7, z: 10 }),
  battleOffset: Object.freeze({ x: 0, y: 18, z: 12 }),
  followSmoothness: 8,
  lookAtHeight: 1.1,
  minDistance: 2,
  maxDistance: 10,
  minPolarAngle: 0.15,
  maxPolarAngle: Math.PI / 2.05,
});

const cameraControllers = new WeakSet();

function validateThree(THREE) {
  if (
    !THREE ||
    typeof THREE.PerspectiveCamera !== "function" ||
    typeof THREE.Vector3 !== "function"
  ) {
    throw new TypeError("Uma instância válida do Three.js é necessária.");
  }
}

function validateVector(value, label) {
  if (
    !value ||
    !Number.isFinite(value.x) ||
    !Number.isFinite(value.y) ||
    !Number.isFinite(value.z)
  ) {
    throw new TypeError(`${label} precisa conter coordenadas x, y e z válidas.`);
  }
}

function assertController(controller) {
  if (
    !controller ||
    typeof controller !== "object" ||
    !cameraControllers.has(controller) ||
    controller.status === "disposed"
  ) {
    throw new TypeError("Controlador de câmera inválido ou descartado.");
  }
}

function makeOffset(THREE, value, fallback) {
  const source = value ?? fallback;
  validateVector(source, "Offset da câmera");
  return new THREE.Vector3(source.x, source.y, source.z);
}

/**
 * Cria uma câmera de perspectiva e seu controlador.
 * Não adiciona a câmera à cena automaticamente.
 */
export function createWorldCamera(THREE, options = {}) {
  validateThree(THREE);

  const config = {
    ...CAMERA_DEFAULTS,
    ...options,
  };

  const fov = Number(config.fov);
  const aspect = Number(config.aspect);
  const near = Number(config.near);
  const far = Number(config.far);

  if (!Number.isFinite(fov) || fov <= 0 || fov >= 180) {
    throw new RangeError("fov precisa estar entre 0 e 180 graus.");
  }

  if (!Number.isFinite(aspect) || aspect <= 0) {
    throw new RangeError("aspect precisa ser maior que zero.");
  }

  if (!Number.isFinite(near) || near <= 0) {
    throw new RangeError("near precisa ser maior que zero.");
  }

  if (!Number.isFinite(far) || far <= near) {
    throw new RangeError("far precisa ser maior que near.");
  }

  const camera = new THREE.PerspectiveCamera(fov, aspect, near, far);
  camera.name = options.name ?? "ChessRPGCamera";

  const explorationOffset = makeOffset(
    THREE,
    config.explorationOffset,
    CAMERA_DEFAULTS.explorationOffset
  );

  const battleOffset = makeOffset(
    THREE,
    config.battleOffset,
    CAMERA_DEFAULTS.battleOffset
  );

  const initialPosition = options.position ?? {
    x: 0,
    y: 8,
    z: 12,
  };

  validateVector(initialPosition, "Posição inicial da câmera");
  camera.position.set(
    initialPosition.x,
    initialPosition.y,
    initialPosition.z
  );

  const initialTarget = options.target ?? { x: 0, y: 0, z: 0 };
  validateVector(initialTarget, "Alvo inicial da câmera");

  const target = new THREE.Vector3(
    initialTarget.x,
    initialTarget.y,
    initialTarget.z
  );

  camera.lookAt(target);

  const controller = {
    THREE,
    camera,
    target,
    followTarget: null,
    mode: options.mode ?? CAMERA_MODES.EXPLORATION,
    offsets: {
      [CAMERA_MODES.EXPLORATION]: explorationOffset,
      [CAMERA_MODES.BATTLE]: battleOffset,
    },
    smoothness: Number(config.followSmoothness),
    lookAtHeight: Number(config.lookAtHeight),
    minDistance: Number(config.minDistance),
    maxDistance: Number(config.maxDistance),
    controls: options.controls ?? null,
    status: "active",
    lastAspect: aspect,
  };

  if (!Object.values(CAMERA_MODES).includes(controller.mode)) {
    throw new RangeError(`Modo de câmera desconhecido: ${controller.mode}`);
  }

  if (!Number.isFinite(controller.smoothness) || controller.smoothness < 0) {
    throw new RangeError("followSmoothness precisa ser um número positivo ou zero.");
  }

  if (
    !Number.isFinite(controller.lookAtHeight) ||
    !Number.isFinite(controller.minDistance) ||
    !Number.isFinite(controller.maxDistance) ||
    controller.minDistance < 0 ||
    controller.maxDistance <= controller.minDistance
  ) {
    throw new RangeError("Configuração de altura ou distância da câmera inválida.");
  }

  if (controller.controls) {
    configureOrbitControls(controller, controller.controls, options.controlsOptions);
  }

  cameraControllers.add(controller);
  return controller;
}

/**
 * Configura uma instância de OrbitControls fornecida pela aplicação.
 * O addon não é importado aqui para manter o módulo desacoplado.
 */
export function configureOrbitControls(controller, controls, options = {}) {
  assertControllerOrCreating(controller);

  if (!controls || controls.object !== controller.camera || !controls.target) {
    throw new TypeError("OrbitControls precisa controlar a câmera deste módulo.");
  }

  controls.enableDamping = options.enableDamping ?? true;
  controls.dampingFactor = options.dampingFactor ?? 0.08;
  controls.enablePan = options.enablePan ?? false;
  controls.enableZoom = options.enableZoom ?? true;
  controls.enableRotate = options.enableRotate ?? true;
  controls.minDistance = options.minDistance ?? controller.minDistance;
  controls.maxDistance = options.maxDistance ?? controller.maxDistance;
  controls.minPolarAngle = options.minPolarAngle ?? CAMERA_DEFAULTS.minPolarAngle;
  controls.maxPolarAngle = options.maxPolarAngle ?? CAMERA_DEFAULTS.maxPolarAngle;
  controls.target.copy(controller.target);
  controls.update();

  controller.controls = controls;
  return controls;
}

function assertControllerOrCreating(controller) {
  if (
    !controller ||
    typeof controller !== "object" ||
    !controller.camera ||
    !controller.target ||
    controller.status === "disposed"
  ) {
    throw new TypeError("Controlador de câmera inválido.");
  }
}

/** Define o personagem ou objeto que a câmera deverá acompanhar. */
export function setCameraFollowTarget(controller, object3D) {
  assertController(controller);

  if (
    object3D !== null &&
    (!object3D || typeof object3D !== "object" || !object3D.position)
  ) {
    throw new TypeError("O alvo precisa ser um objeto 3D com position ou null.");
  }

  controller.followTarget = object3D;
  return true;
}

/** Troca entre as perspectivas de exploração, batalha ou câmera fixa. */
export function setCameraMode(controller, mode, options = {}) {
  assertController(controller);

  if (!Object.values(CAMERA_MODES).includes(mode)) {
    throw new RangeError(`Modo de câmera desconhecido: ${mode}`);
  }

  controller.mode = mode;

  if (options.offset) {
    validateVector(options.offset, "Offset da câmera");
    controller.offsets[mode] = new controller.THREE.Vector3(
      options.offset.x,
      options.offset.y,
      options.offset.z
    );
  }

  if (options.followTarget !== undefined) {
    setCameraFollowTarget(controller, options.followTarget);
  }

  return controller.mode;
}

/**
 * Atualiza o acompanhamento suave do alvo.
 * Deve ser chamada no loop de animação, passando deltaTime em segundos.
 */
export function updateWorldCamera(controller, deltaTime) {
  assertController(controller);

  if (!Number.isFinite(deltaTime) || deltaTime < 0) {
    throw new RangeError("deltaTime precisa ser um número positivo ou zero.");
  }

  if (controller.mode === CAMERA_MODES.FIXED || !controller.followTarget) {
    controller.controls?.update();
    return Boolean(controller.controls);
  }

  const targetObject = controller.followTarget;
  const desiredTarget = new controller.THREE.Vector3();
  targetObject.getWorldPosition?.(desiredTarget);

  if (!targetObject.getWorldPosition) {
    desiredTarget.copy(targetObject.position);
  }

  desiredTarget.y += controller.lookAtHeight;

  const alpha = controller.smoothness === 0
    ? 1
    : 1 - Math.exp(-controller.smoothness * deltaTime);

  if (controller.controls) {
    // Move the orbit pivot and camera by the same follow delta. This keeps
    // the player's position centered without resetting the user's orbit angle.
    const nextTarget = controller.target.clone().lerp(desiredTarget, alpha);
    const followDelta = nextTarget.clone().sub(controller.controls.target);
    controller.camera.position.add(followDelta);
    controller.controls.target.copy(nextTarget);
    controller.target.copy(nextTarget);
    controller.controls.update();
    return true;
  }

  const offset = controller.offsets[controller.mode];
  const desiredPosition = desiredTarget.clone().add(offset);
  controller.camera.position.lerp(desiredPosition, alpha);
  controller.target.lerp(desiredTarget, alpha);
  controller.camera.lookAt(controller.target);
  return true;
}

/** Foca imediatamente a câmera em um ponto do mundo. */
export function focusWorldCamera(controller, position, options = {}) {
  assertController(controller);
  validateVector(position, "Ponto de foco");

  const target = new controller.THREE.Vector3(
    position.x,
    position.y,
    position.z
  );

  controller.target.copy(target);

  if (options.position) {
    validateVector(options.position, "Posição da câmera");
    controller.camera.position.set(
      options.position.x,
      options.position.y,
      options.position.z
    );
  }

  if (controller.controls) {
    controller.controls.target.copy(target);
    controller.controls.update();
  } else {
    controller.camera.lookAt(target);
  }

  return true;
}

/** Atualiza a proporção da câmera quando a área de renderização muda. */
export function resizeWorldCamera(controller, width, height) {
  assertController(controller);

  if (
    !Number.isFinite(width) ||
    !Number.isFinite(height) ||
    width <= 0 ||
    height <= 0
  ) {
    throw new RangeError("Largura e altura precisam ser maiores que zero.");
  }

  const aspect = width / height;
  controller.camera.aspect = aspect;
  controller.camera.updateProjectionMatrix();
  controller.lastAspect = aspect;

  return aspect;
}

/** Retorna um resumo do estado atual da câmera. */
export function getWorldCameraSnapshot(controller) {
  assertController(controller);

  return {
    mode: controller.mode,
    status: controller.status,
    position: controller.camera.position.toArray(),
    target: controller.target.toArray(),
    followingTarget: Boolean(controller.followTarget),
    aspect: controller.camera.aspect,
    fov: controller.camera.fov,
    hasOrbitControls: Boolean(controller.controls),
  };
}

/** Libera os controles opcionais e descarta o controlador. */
export function disposeWorldCamera(controller) {
  assertController(controller);

  controller.controls?.dispose?.();
  controller.controls = null;
  controller.followTarget = null;
  controller.status = "disposed";
  cameraControllers.delete(controller);

  return true;
}
