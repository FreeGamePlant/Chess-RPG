/**
 * Chess RPG - World Limitations and Collision Boxes
 *
 * Responsabilidade:
 * Definir os limites horizontais de uma área explorável e registrar
 * obstáculos sólidos usando caixas de colisão (THREE.Box3).
 *
 * Este módulo fornece consultas de colisão. A decisão de como reagir
 * ao bloqueio (parar, deslizar ou recalcular o caminho) fica com exploration.js.
 */

export const WORLD_LIMIT_DEFAULTS = Object.freeze({
  worldSize: 100,
  characterRadius: 0.35,
  characterHeight: 1.8,
  groundLevel: 0,
});

const limitationSets = new WeakSet();

function validateThree(THREE) {
  if (
    !THREE ||
    typeof THREE.Box3 !== "function" ||
    typeof THREE.Vector3 !== "function"
  ) {
    throw new TypeError("Uma instância válida do Three.js é necessária.");
  }
}

function validateNumber(value, label, minimum = -Infinity) {
  const number = Number(value);

  if (!Number.isFinite(number) || number < minimum) {
    throw new RangeError(`${label} precisa ser um número válido maior ou igual a ${minimum}.`);
  }

  return number;
}

function normalizeBounds(bounds) {
  if (!bounds || typeof bounds !== "object") {
    throw new TypeError("Informe os limites do obstáculo.");
  }

  const min = bounds.min;
  const max = bounds.max;

  if (!min || !max) {
    throw new TypeError("Os limites precisam conter min e max.");
  }

  const values = [
    min.x, min.y, min.z,
    max.x, max.y, max.z,
  ].map(Number);

  if (!values.every(Number.isFinite)) {
    throw new TypeError("As coordenadas do obstáculo precisam ser números finitos.");
  }

  if (values[0] > values[3] || values[1] > values[4] || values[2] > values[5]) {
    throw new RangeError("O limite mínimo não pode ultrapassar o limite máximo.");
  }

  return {
    min: { x: values[0], y: values[1], z: values[2] },
    max: { x: values[3], y: values[4], z: values[5] },
  };
}

/**
 * Cria o registro de limites e obstáculos de uma área do mundo.
 * O tamanho define uma área quadrada no plano X/Z, centralizada na origem.
 */
export function createWorldLimitations(THREE, options = {}) {
  validateThree(THREE);

  const worldSize = validateNumber(
    options.worldSize ?? WORLD_LIMIT_DEFAULTS.worldSize,
    "worldSize",
    0.01
  );

  const halfSize = worldSize / 2;

  const limitations = {
    THREE,
    worldSize,
    groundLevel: validateNumber(
      options.groundLevel ?? WORLD_LIMIT_DEFAULTS.groundLevel,
      "groundLevel"
    ),
    bounds: {
      minX: -halfSize,
      maxX: halfSize,
      minZ: -halfSize,
      maxZ: halfSize,
    },
    obstacles: new Map(),
    nextObstacleId: 1,
  };

  limitationSets.add(limitations);
  return limitations;
}

/**
 * Registra um obstáculo a partir de coordenadas min/max.
 * Retorna um identificador que pode ser usado para removê-lo.
 */
export function addObstacle(limitationSet, bounds, options = {}) {
  assertLimitationSet(limitationSet);

  const normalized = normalizeBounds(bounds);
  const id = String(options.id ?? `obstacle-${limitationSet.nextObstacleId++}`);

  if (limitationSet.obstacles.has(id)) {
    throw new Error(`Já existe um obstáculo com o identificador "${id}".`);
  }

  const obstacle = {
    id,
    box: new limitationSet.THREE.Box3(
      new limitationSet.THREE.Vector3(
        normalized.min.x,
        normalized.min.y,
        normalized.min.z
      ),
      new limitationSet.THREE.Vector3(
        normalized.max.x,
        normalized.max.y,
        normalized.max.z
      )
    ),
    type: options.type ?? "solid",
    metadata: { ...(options.metadata ?? {}) },
  };

  limitationSet.obstacles.set(id, obstacle);
  return id;
}

/**
 * Registra um objeto 3D como obstáculo, considerando sua posição,
 * escala, rotação e objetos filhos por meio de Box3.setFromObject().
 */
export function addObjectObstacle(THREE, limitationSet, object, options = {}) {
  assertLimitationSet(limitationSet);
  validateThree(THREE);

  if (!object || typeof object !== "object" || !object.isObject3D) {
    throw new TypeError("O obstáculo precisa ser um Object3D do Three.js.");
  }

  object.updateWorldMatrix(true, true);

  const box = new THREE.Box3().setFromObject(object);

  if (box.isEmpty()) {
    throw new Error("Não foi possível calcular os limites do objeto.");
  }

  const id = String(options.id ?? `obstacle-${limitationSet.nextObstacleId++}`);

  if (limitationSet.obstacles.has(id)) {
    throw new Error(`Já existe um obstáculo com o identificador "${id}".`);
  }

  limitationSet.obstacles.set(id, {
    id,
    box,
    object,
    type: options.type ?? "solid",
    metadata: { ...(options.metadata ?? {}) },
  });

  return id;
}

/** Atualiza a caixa de um obstáculo vinculado a um objeto 3D. */
export function updateObjectObstacle(THREE, limitationSet, obstacleId) {
  assertLimitationSet(limitationSet);

  const obstacle = limitationSet.obstacles.get(String(obstacleId));
  if (!obstacle || !obstacle.object) return false;

  obstacle.object.updateWorldMatrix(true, true);
  obstacle.box.setFromObject(obstacle.object);
  return true;
}

/** Remove um obstáculo pelo identificador. */
export function removeObstacle(limitationSet, obstacleId) {
  assertLimitationSet(limitationSet);
  return limitationSet.obstacles.delete(String(obstacleId));
}

/**
 * Cria a caixa aproximada do personagem.
 * A posição recebida representa o centro dos pés do personagem.
 */
export function createCharacterBox(THREE, position, options = {}) {
  validateThree(THREE);

  if (!position || ![position.x, position.y, position.z].every(Number.isFinite)) {
    throw new TypeError("A posição do personagem precisa conter x, y e z válidos.");
  }

  const radius = validateNumber(
    options.radius ?? WORLD_LIMIT_DEFAULTS.characterRadius,
    "radius",
    0
  );

  const height = validateNumber(
    options.height ?? WORLD_LIMIT_DEFAULTS.characterHeight,
    "height",
    0.01
  );

  const center = new THREE.Vector3(
    position.x,
    position.y + height / 2,
    position.z
  );

  const size = new THREE.Vector3(radius * 2, height, radius * 2);
  return new THREE.Box3().setFromCenterAndSize(center, size);
}

/** Verifica se uma caixa está inteiramente dentro dos limites do mundo. */
export function isInsideWorldBounds(limitationSet, box) {
  assertLimitationSet(limitationSet);

  const bounds = limitationSet.bounds;

  return (
    box.min.x >= bounds.minX &&
    box.max.x <= bounds.maxX &&
    box.min.z >= bounds.minZ &&
    box.max.z <= bounds.maxZ
  );
}

/**
 * Verifica se o personagem pode ocupar determinada posição:
 * dentro do mundo e sem sobreposição com obstáculos sólidos.
 */
export function canOccupyPosition(
  THREE,
  limitationSet,
  position,
  characterOptions = {},
  ignoredObstacleIds = []
) {
  assertLimitationSet(limitationSet);

  const characterBox = createCharacterBox(THREE, position, characterOptions);

  if (!isInsideWorldBounds(limitationSet, characterBox)) {
    return { allowed: false, reason: "world-boundary", obstacleId: null };
  }

  const ignored = new Set(ignoredObstacleIds.map(String));

  for (const obstacle of limitationSet.obstacles.values()) {
    if (ignored.has(obstacle.id) || obstacle.type !== "solid") continue;

    if (characterBox.intersectsBox(obstacle.box)) {
      return {
        allowed: false,
        reason: "obstacle",
        obstacleId: obstacle.id,
      };
    }
  }

  return { allowed: true, reason: null, obstacleId: null };
}

/**
 * Procura uma posição válida para um deslocamento.
 * Testa o destino completo e, se necessário, tenta deslizar em X ou Z.
 * Não altera a posição original do personagem.
 */
export function resolveWorldPosition(
  THREE,
  limitationSet,
  currentPosition,
  desiredPosition,
  characterOptions = {}
) {
  assertLimitationSet(limitationSet);

  const direct = canOccupyPosition(
    THREE,
    limitationSet,
    desiredPosition,
    characterOptions
  );

  if (direct.allowed) {
    return {
      position: { ...desiredPosition },
      moved: true,
      blocked: false,
      collision: null,
    };
  }

  const xOnly = {
    x: desiredPosition.x,
    y: currentPosition.y,
    z: currentPosition.z,
  };

  const zOnly = {
    x: currentPosition.x,
    y: currentPosition.y,
    z: desiredPosition.z,
  };

  const canMoveX = canOccupyPosition(
    THREE, limitationSet, xOnly, characterOptions
  );

  const canMoveZ = canOccupyPosition(
    THREE, limitationSet, zOnly, characterOptions
  );

  if (canMoveX.allowed && canMoveZ.allowed) {
    const xDistance = Math.abs(desiredPosition.x - currentPosition.x);
    const zDistance = Math.abs(desiredPosition.z - currentPosition.z);
    const preferred = xDistance >= zDistance ? xOnly : zOnly;

    return {
      position: preferred,
      moved: true,
      blocked: true,
      collision: direct,
    };
  }

  if (canMoveX.allowed) {
    return {
      position: xOnly,
      moved: true,
      blocked: true,
      collision: direct,
    };
  }

  if (canMoveZ.allowed) {
    return {
      position: zOnly,
      moved: true,
      blocked: true,
      collision: direct,
    };
  }

  return {
    position: { ...currentPosition },
    moved: false,
    blocked: true,
    collision: direct,
  };
}

/** Retorna uma lista resumida dos obstáculos registrados. */
export function getObstacleSnapshots(limitationSet) {
  assertLimitationSet(limitationSet);

  return Array.from(limitationSet.obstacles.values(), (obstacle) => ({
    id: obstacle.id,
    type: obstacle.type,
    min: obstacle.box.min.toArray(),
    max: obstacle.box.max.toArray(),
    metadata: { ...obstacle.metadata },
  }));
}

function assertLimitationSet(limitationSet) {
  if (
    !limitationSet ||
    typeof limitationSet !== "object" ||
    !limitationSets.has(limitationSet)
  ) {
    throw new TypeError(
      "Conjunto de limitações inválido. Use createWorldLimitations()."
    );
  }
}
