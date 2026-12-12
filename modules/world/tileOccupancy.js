/**
 * Chess RPG - Tile Occupancy
 * Registro compartilhado de ocupação e reserva de casas.
 * Impede que duas entidades ocupem, reservem ou troquem de casa
 * simultaneamente durante uma animação.
 */
const registries = new WeakSet();

function assertRegistry(registry) {
  if (!registry || !registries.has(registry)) throw new TypeError("Registro de ocupação inválido.");
}

export function createTileOccupancy(THREE, board) {
  if (!THREE?.Vector3 || !board?.group || !Number.isFinite(board.tileSize)) {
    throw new TypeError("Three.js e tabuleiro válido são necessários.");
  }
  const registry = { THREE, board, occupants: new Map(), actors: new Map(), reservations: new Map(), edges: new Map() };
  registries.add(registry);
  return registry;
}

export function getTileKey(registry, worldPosition) {
  assertRegistry(registry);
  if (!worldPosition || ![worldPosition.x, worldPosition.y, worldPosition.z].every(Number.isFinite)) {
    throw new TypeError("Posição 3D inválida.");
  }
  const { THREE, board } = registry;
  board.group.updateWorldMatrix(true, false);
  const local = board.group.worldToLocal(new THREE.Vector3(worldPosition.x, worldPosition.y, worldPosition.z));
  const columns = board.columns ?? 8;
  const rows = board.rows ?? 8;
  const column = Math.round(local.x / board.tileSize + (columns - 1) / 2);
  const row = Math.round(local.z / board.tileSize + (rows - 1) / 2);
  if (column < 0 || column >= columns || row < 0 || row >= rows) return null;
  const centerX = (column - (columns - 1) / 2) * board.tileSize;
  const centerZ = (row - (rows - 1) / 2) * board.tileSize;
  if (Math.hypot(local.x - centerX, local.z - centerZ) > board.tileSize * 0.45) return null;
  return `${column},${row}`;
}

export function registerTileOccupant(registry, actorId, worldPosition) {
  assertRegistry(registry);
  const id = String(actorId);
  const tile = getTileKey(registry, worldPosition);
  if (!tile) throw new Error(`A entidade ${id} não está centralizada em uma casa válida.`);
  const owner = registry.occupants.get(tile);
  if (owner && owner !== id) throw new Error(`A casa ${tile} já está ocupada por ${owner}.`);
  registry.occupants.set(tile, id);
  registry.actors.set(id, { tile, target: null, edge: null });
  return tile;
}

export function isTileAvailable(registry, actorId, tileKey) {
  assertRegistry(registry);
  const id = String(actorId);
  if (!/^\d+,\d+$/.test(String(tileKey))) return false;
  const occupant = registry.occupants.get(tileKey);
  const reservation = registry.reservations.get(tileKey);
  return (!occupant || occupant === id) && (!reservation || reservation === id);
}

export function reserveTileMove(registry, actorId, destinationKey) {
  assertRegistry(registry);
  const id = String(actorId);
  const actor = registry.actors.get(id);
  if (!actor || actor.target || !isTileAvailable(registry, id, destinationKey)) return false;
  const [fromColumn, fromRow] = actor.tile.split(",").map(Number);
  const [toColumn, toRow] = destinationKey.split(",").map(Number);
  const edge = `${fromColumn},${fromRow}>${toColumn},${toRow}`;
  const reverseEdge = `${toColumn},${toRow}>${fromColumn},${fromRow}`;
  if (registry.edges.has(reverseEdge)) return false;
  registry.reservations.set(destinationKey, id);
  registry.edges.set(edge, id);
  actor.target = destinationKey;
  actor.edge = edge;
  return true;
}

export function completeTileMove(registry, actorId) {
  assertRegistry(registry);
  const id = String(actorId);
  const actor = registry.actors.get(id);
  if (!actor?.target) return false;
  // Só conclui um passo se a reserva ainda pertence ao ator e a origem
  // continua ocupada por ele. Isso impede commits de movimento obsoletos.
  if (registry.reservations.get(actor.target) !== id ||
      registry.occupants.get(actor.tile) !== id) return false;
  registry.occupants.delete(actor.tile);
  registry.reservations.delete(actor.target);
  registry.edges.delete(actor.edge);
  actor.tile = actor.target;
  actor.target = null;
  actor.edge = null;
  registry.occupants.set(actor.tile, id);
  return true;
}

/**
 * Reposiciona instantaneamente uma entidade em outra casa livre.
 * Usado por portais e outros deslocamentos que não percorrem casas intermediárias.
 */
export function teleportTileOccupant(registry, actorId, destinationKey) {
  assertRegistry(registry);
  const id = String(actorId);
  const actor = registry.actors.get(id);
  if (!actor || actor.target || !isTileAvailable(registry, id, destinationKey)) return false;
  if (actor.tile === destinationKey) return true;

  if (registry.occupants.get(actor.tile) === id) {
    registry.occupants.delete(actor.tile);
  }
  actor.tile = destinationKey;
  registry.occupants.set(destinationKey, id);
  return true;
}

export function cancelTileMove(registry, actorId) {
  assertRegistry(registry);
  const actor = registry.actors.get(String(actorId));
  if (!actor?.target) return false;
  registry.reservations.delete(actor.target);
  registry.edges.delete(actor.edge);
  actor.target = null;
  actor.edge = null;
  return true;
}

export function unregisterTileOccupant(registry, actorId) {
  assertRegistry(registry);
  const id = String(actorId);
  const actor = registry.actors.get(id);
  if (!actor) return false;
  cancelTileMove(registry, id);
  if (registry.occupants.get(actor.tile) === id) registry.occupants.delete(actor.tile);
  registry.actors.delete(id);
  return true;
}

export function getTileOccupancySnapshot(registry) {
  assertRegistry(registry);
  return {
    occupants: Object.fromEntries(registry.occupants),
    reservations: Object.fromEntries(registry.reservations),
    movingActors: [...registry.actors.entries()]
      .filter(([, actor]) => Boolean(actor.target))
      .map(([id, actor]) => ({ id, from: actor.tile, to: actor.target })),
  };
}
