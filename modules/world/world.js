/**
 * Chess RPG - World
 *
 * Responsabilidade:
 * Criar e organizar a estrutura 3D principal de um mundo.
 * Este módulo prepara a cena e os grupos que serão usados pelos
 * módulos de exploração, tabuleiro, peças e câmera.
 *
 * A biblioteca Three.js é recebida por parâmetro para manter
 * este módulo desacoplado da forma como ela é carregada.
 */

export const WORLD_DEFAULTS = Object.freeze({
  name: "Chess RPG World",
  backgroundColor: 0x000000,
  ambientLightColor: 0x100d18,
  ambientLightIntensity: 0.035,
  directionalLightColor: 0xffffff,
  directionalLightIntensity: 0,
  directionalLightPosition: Object.freeze({ x: 8, y: 18, z: 10 }),
  worldSize: 100,
});

const activeWorlds = new WeakSet();

function assertThree(THREE) {
  if (
    !THREE ||
    typeof THREE.Scene !== "function" ||
    typeof THREE.Group !== "function" ||
    typeof THREE.Color !== "function" ||
    typeof THREE.AmbientLight !== "function" ||
    typeof THREE.DirectionalLight !== "function"
  ) {
    throw new TypeError("Uma instância válida da biblioteca Three.js é necessária.");
  }
}

function getWorldOptions(options = {}) {
  const size = Number(options.worldSize ?? WORLD_DEFAULTS.worldSize);

  if (!Number.isFinite(size) || size <= 0) {
    throw new RangeError("worldSize precisa ser um número positivo.");
  }

  return {
    ...WORLD_DEFAULTS,
    ...options,
    worldSize: size,
    directionalLightPosition: {
      ...WORLD_DEFAULTS.directionalLightPosition,
      ...(options.directionalLightPosition ?? {}),
    },
  };
}

/**
 * Cria a estrutura básica de um mundo 3D.
 *
 * @param {object} THREE - Biblioteca Three.js.
 * @param {object} options - Configurações visuais e dimensões do mundo.
 * @returns {object} Instância organizada do mundo.
 */
export function createWorld(THREE, options = {}) {
  assertThree(THREE);

  const config = getWorldOptions(options);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(config.backgroundColor);

  const root = new THREE.Group();
  root.name = "WorldRoot";
  scene.add(root);

  const boardLayer = new THREE.Group();
  boardLayer.name = "WorldBoardLayer";

  const piecesLayer = new THREE.Group();
  piecesLayer.name = "WorldPiecesLayer";

  const environmentLayer = new THREE.Group();
  environmentLayer.name = "WorldEnvironmentLayer";

  const effectsLayer = new THREE.Group();
  effectsLayer.name = "WorldEffectsLayer";

  root.add(environmentLayer);
  root.add(boardLayer);
  root.add(piecesLayer);
  root.add(effectsLayer);

  const ambientLight = new THREE.AmbientLight(
    config.ambientLightColor,
    config.ambientLightIntensity
  );

  const directionalLight = new THREE.DirectionalLight(
    config.directionalLightColor,
    config.directionalLightIntensity
  );

  directionalLight.position.set(
    config.directionalLightPosition.x,
    config.directionalLightPosition.y,
    config.directionalLightPosition.z
  );
  // No directional sky/sun light in this world; avoid allocating an unused shadow map.
  directionalLight.castShadow = false;
  directionalLight.shadow.mapSize.set(512, 512);
  directionalLight.shadow.camera.left = -38;
  directionalLight.shadow.camera.right = 38;
  directionalLight.shadow.camera.top = 32;
  directionalLight.shadow.camera.bottom = -32;
  directionalLight.shadow.camera.near = 0.5;
  directionalLight.shadow.camera.far = 90;
  directionalLight.shadow.bias = -0.00025;
  directionalLight.shadow.normalBias = 0.035;
  directionalLight.shadow.camera.updateProjectionMatrix();
  directionalLight.target.position.set(0, 0, 0);
  root.add(directionalLight.target);

  root.add(ambientLight);
  root.add(directionalLight);

  const world = {
    id: config.id ?? `world-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    name: String(config.name),
    size: config.worldSize,
    scene,
    root,
    layers: {
      environment: environmentLayer,
      board: boardLayer,
      pieces: piecesLayer,
      effects: effectsLayer,
    },
    lights: {
      ambient: ambientLight,
      directional: directionalLight,
    },
    status: "created",
    createdAt: Date.now(),
    metadata: { ...(config.metadata ?? {}) },
  };

  activeWorlds.add(world);
  return world;
}

/**
 * Marca o mundo como ativo.
 */
export function enterWorld(world) {
  assertWorld(world);

  if (world.status === "disposed") {
    throw new Error("Não é possível entrar em um mundo que já foi descartado.");
  }

  world.status = "active";
  return world;
}

/**
 * Desativa o mundo sem destruir seus objetos.
 */
export function exitWorld(world) {
  assertWorld(world);

  if (world.status === "disposed") {
    return false;
  }

  world.status = "inactive";
  return true;
}

/**
 * Atualiza dados simples do mundo.
 * A movimentação e a lógica de exploração ficam em seus próprios módulos.
 */
export function updateWorld(world, deltaTime = 0) {
  assertWorld(world);

  if (world.status !== "active") {
    return false;
  }

  if (!Number.isFinite(deltaTime) || deltaTime < 0) {
    throw new RangeError("deltaTime precisa ser um número positivo ou zero.");
  }

  world.lastDeltaTime = deltaTime;
  world.updatedAt = Date.now();
  return true;
}

/**
 * Retorna um resumo seguro do estado do mundo, sem expor a cena 3D.
 */
export function getWorldSnapshot(world) {
  assertWorld(world);

  return {
    id: world.id,
    name: world.name,
    size: world.size,
    status: world.status,
    createdAt: world.createdAt,
    updatedAt: world.updatedAt ?? null,
    metadata: { ...world.metadata },
  };
}

/**
 * Descarta os objetos 3D e libera geometrias e materiais encontrados.
 */
export function disposeWorld(world) {
  assertWorld(world);

  if (world.status === "disposed") {
    return false;
  }

  const disposedGeometries = new Set();
  const disposedMaterials = new Set();

  world.root.traverse((object) => {
    if (object.geometry && !disposedGeometries.has(object.geometry)) {
      object.geometry.dispose?.();
      disposedGeometries.add(object.geometry);
    }

    const materials = Array.isArray(object.material)
      ? object.material
      : object.material
        ? [object.material]
        : [];

    for (const material of materials) {
      if (!disposedMaterials.has(material)) {
        material.dispose?.();
        disposedMaterials.add(material);
      }
    }
  });

  world.scene.remove(world.root);
  world.status = "disposed";
  activeWorlds.delete(world);

  return true;
}

function assertWorld(world) {
  if (!world || typeof world !== "object" || !activeWorlds.has(world)) {
    throw new TypeError("Instância de mundo inválida ou não criada por createWorld().");
  }
}
