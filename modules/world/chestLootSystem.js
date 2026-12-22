import { KINGDOM_MAP_CONFIG } from "./kingdomMapConfig.js";
import { addInventoryItem, countInventoryItem, removeInventoryItem, removeInventoryItemFromSlot } from "../inventory/inventory.js";

const systems = new WeakSet();

function assertSystem(system) {
  if (!system || !systems.has(system) || system.status !== "active") {
    throw new TypeError("Sistema de baús e itens no chão inválido ou encerrado.");
  }
}

function getActorCoordinate(system, actorOverride = null) {
  const actor = actorOverride ?? system.getActiveCharacter();
  if (!actor?.position) return null;
  system.board.group.updateWorldMatrix(true, false);
  const local = system.board.group.worldToLocal(actor.position.clone());
  const column = Math.round(local.x / system.board.tileSize + (system.board.columns - 1) / 2);
  const row = Math.round(local.z / system.board.tileSize + (system.board.rows - 1) / 2);
  if (column < 0 || column >= system.board.columns || row < 0 || row >= system.board.rows) return null;
  return { column, row };
}

function isAdjacent(system, target, actorOverride = null, allowDiagonal = false) {
  const actor = getActorCoordinate(system, actorOverride);
  const coordinate = target?.userData?.coordinate ?? target?.userData?.chestCoordinate;
  if (!actor || !coordinate) return false;
  const cell = system.board.getCell(coordinate);
  if (!cell) return false;
  const file = "abcdefghijklmnopqrstuvwxyz{|}~[]";
  const column = file.indexOf(coordinate[0]);
  const row = system.board.rows - Number(coordinate.slice(1));
  const columnDistance = Math.abs(actor.column - column);
  const rowDistance = Math.abs(actor.row - row);
  return allowDiagonal
    ? Math.max(columnDistance, rowDistance) <= 1
    : columnDistance + rowDistance <= 1;
}

function removeChestReveal(chest) {
  const reveal = chest.userData.revealObject;
  if (!reveal) return false;
  chest.remove(reveal);
  reveal.traverse((object) => {
    object.geometry?.dispose?.();
    if (Array.isArray(object.material)) object.material.forEach((mat) => mat.dispose?.());
    else object.material?.dispose?.();
  });
  delete chest.userData.revealObject;
  return true;
}

function createChestReveal(system, chest, itemId) {
  const { THREE } = system;
  if (chest.userData.revealObject) {
    const previous = chest.userData.revealObject;
    chest.remove(previous);
    previous.traverse((object) => {
      object.geometry?.dispose?.();
      if (Array.isArray(object.material)) object.material.forEach((mat) => mat.dispose?.());
      else object.material?.dispose?.();
    });
  }
  const reveal = new THREE.Group();
  reveal.name = `ChestReveal-${chest.userData.chestCoordinate}`;
  reveal.position.set(0, system.board.tileSize * 0.48, 0);
  reveal.userData = { chestReveal: true };
  const itemDefinition = system.getItemDefinition(itemId);
  if (itemDefinition?.type === "key") {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(system.board.tileSize * 0.095, system.board.tileSize * 0.025, 6, 12),
      new THREE.MeshStandardMaterial({ color: 0xffd45e, metalness: 0.75, roughness: 0.28, emissive: 0x6b4300 })
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.set(-system.board.tileSize * 0.06, system.board.tileSize * 0.12, 0);
    const shaft = new THREE.Mesh(
      new THREE.BoxGeometry(system.board.tileSize * 0.22, system.board.tileSize * 0.035, system.board.tileSize * 0.035),
      ring.material
    );
    shaft.position.set(system.board.tileSize * 0.08, system.board.tileSize * 0.12, 0);
    const tooth = new THREE.Mesh(
      new THREE.BoxGeometry(system.board.tileSize * 0.035, system.board.tileSize * 0.09, system.board.tileSize * 0.035),
      ring.material
    );
    tooth.position.set(system.board.tileSize * 0.15, system.board.tileSize * 0.08, 0);
    reveal.add(ring, shaft, tooth);
  } else {
    const coins = new THREE.Group();
    for (let i = 0; i < 5; i += 1) {
      const coin = new THREE.Mesh(
        new THREE.CylinderGeometry(system.board.tileSize * 0.075, system.board.tileSize * 0.075, system.board.tileSize * 0.035, 8),
        new THREE.MeshStandardMaterial({ color: 0xf2c34d, metalness: 0.7, roughness: 0.3 })
      );
      coin.rotation.x = Math.PI / 2;
      coin.position.set((i - 2) * system.board.tileSize * 0.075, system.board.tileSize * (0.1 + (i % 2) * 0.035), 0);
      coins.add(coin);
    }
    reveal.add(coins);
  }
  chest.add(reveal);
  chest.userData.revealObject = reveal;
}

function animateChestLid(system, state, deltaTime) {
  const target = state.opened ? -Math.PI * 0.48 : 0;
  const lid = state.chest.userData.lidPivot;
  if (lid) lid.rotation.x += (target - lid.rotation.x) * Math.min(1, deltaTime * 9);
  if (state.pulse > 0) {
    state.pulse = Math.max(0, state.pulse - deltaTime);
    const amount = Math.sin((state.pulse / 0.13) * Math.PI) * 0.035;
    state.chest.scale.set(1 + amount, 1 - amount * 0.4, 1 + amount);
  } else {
    state.chest.scale.set(1, 1, 1);
  }
}

function getCharacterBoardCoordinate(system, character) {
  system.board.group.updateWorldMatrix(true, false);
  const local = system.board.group.worldToLocal(character.position.clone());
  const column = Math.round(local.x / system.board.tileSize + (system.board.columns - 1) / 2);
  const row = Math.round(local.z / system.board.tileSize + (system.board.rows - 1) / 2);
  const alphabet = "abcdefghijklmnopqrstuvwxyz{|}~[]";
  if (column < 0 || column >= system.board.columns || row < 0 || row >= system.board.rows) return null;
  return alphabet[column] + (system.board.rows - row);
}

function findAvailableDropCoordinate(system, character) {
  const origin = getCharacterBoardCoordinate(system, character);
  if (!origin) return null;
  const alphabet = "abcdefghijklmnopqrstuvwxyz{|}~[]";
  const originColumn = alphabet.indexOf(origin[0]);
  const originRow = system.board.rows - Number(origin.slice(1));
  const candidates = [];

  for (let row = 0; row < system.board.rows; row += 1) {
    for (let column = 0; column < system.board.columns; column += 1) {
      const coordinate = alphabet[column] + (system.board.rows - row);
      if (!system.board.getCell(coordinate) || !system.board.isWalkable(coordinate)) continue;
      const mapId = system.board.mapData.mapId ?? "kingdom-of-chess";
      if ([...system.droppedItems].some((item) =>
        item.userData.coordinate === coordinate && item.userData.mapId === mapId
      )) continue;
      candidates.push({
        coordinate,
        distance: Math.abs(column - originColumn) + Math.abs(row - originRow),
      });
    }
  }

  candidates.sort((a, b) => a.distance - b.distance);
  return candidates[0]?.coordinate ?? null;
}

function createGroundBag(system, definition, quantity) {
  const { THREE } = system;
  const bag = new THREE.Group();
  bag.name = "GroundItemBag";

  const fabric = new THREE.MeshStandardMaterial({
    color: 0x80502b,
    roughness: 0.98,
    flatShading: true,
  });
  const shadow = new THREE.MeshStandardMaterial({
    color: 0x57351e,
    roughness: 1,
  });
  const rope = new THREE.MeshStandardMaterial({
    color: 0xd2b27a,
    roughness: 0.95,
  });

  const body = new THREE.Mesh(
    new THREE.SphereGeometry(system.board.tileSize * 0.2, 9, 7),
    fabric
  );
  body.name = "BrownItemSack";
  body.scale.set(1, 1.12, 0.82);
  body.position.y = system.board.tileSize * 0.19;
  body.castShadow = true;
  body.receiveShadow = true;
  bag.add(body);

  const neck = new THREE.Mesh(
    new THREE.CylinderGeometry(system.board.tileSize * 0.07, system.board.tileSize * 0.11, system.board.tileSize * 0.13, 8),
    shadow
  );
  neck.position.y = system.board.tileSize * 0.39;
  neck.castShadow = true;
  bag.add(neck);

  const tie = new THREE.Mesh(
    new THREE.TorusGeometry(system.board.tileSize * 0.095, system.board.tileSize * 0.018, 5, 12),
    rope
  );
  tie.rotation.x = Math.PI / 2;
  tie.position.y = system.board.tileSize * 0.36;
  bag.add(tie);

  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 96;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  updateGroundBagLabel({
    userData: { labelCanvas: canvas, labelTexture: texture, itemName: definition.name, quantity },
  });
  const label = new THREE.Sprite(new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    depthTest: false,
  }));
  label.name = "GroundItemQuantityLabel";
  label.position.y = system.board.tileSize * 0.78;
  label.scale.set(system.board.tileSize * 1.55, system.board.tileSize * 0.3, 1);
  label.renderOrder = 20;
  label.userData.groundItemLabel = true;
  bag.add(label);
  bag.userData.labelCanvas = canvas;
  bag.userData.labelTexture = texture;
  bag.userData.itemName = definition.name;
  bag.userData.ownedMaterials = [fabric, shadow, rope, label.material];
  return bag;
}

function updateGroundBagLabel(item) {
  const canvas = item?.userData?.labelCanvas;
  const texture = item?.userData?.labelTexture;
  const definition = item?.userData?.itemName;
  const quantity = item?.userData?.quantity;
  const context = canvas?.getContext?.("2d");
  if (!context || !texture || !definition || !Number.isInteger(quantity)) return false;
  context.clearRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = "rgba(18, 13, 9, 0.9)";
  context.fillRect(4, 4, 504, 88);
  context.strokeStyle = "#d8bd8b";
  context.lineWidth = 5;
  context.strokeRect(6, 6, 500, 84);
  context.fillStyle = "#fff0cf";
  context.font = "bold 30px Arial, sans-serif";
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillText(definition + " x" + quantity, 256, 49, 470);
  texture.needsUpdate = true;
  return true;
}

function makeDroppedItem(system, coordinate, itemId, quantity, ownerId = null) {
  const mapId = system.board.mapData.mapId ?? "kingdom-of-chess";
  const existingItem = [...system.droppedItems].find(
    (item) => item.userData.coordinate === coordinate && item.userData.mapId === mapId
  );
  if (existingItem) {
    throw new Error(`A casa ${coordinate} já está ocupada por outro item.`);
  }
  const { THREE } = system;
  const group = new THREE.Group();
  group.name = `GroundItem-${itemId}-${coordinate}`;
  const worldPosition = system.board.getWorldPosition(coordinate, system.board.tileHeight + 0.025);
  if (!worldPosition) throw new Error(`Coordenada inválida para item no chão: ${coordinate}`);
  system.board.group.updateWorldMatrix(true, false);
  const localPosition = system.board.group.worldToLocal(worldPosition.clone());
  group.position.copy(localPosition);
  group.position.x += system.board.tileSize * 0.18;
  group.position.z += system.board.tileSize * 0.18;
  group.position.y = system.board.tileHeight + 0.01;
  group.userData = { interactable: true, lootItem: true, blocking: false, itemId, quantity, coordinate, ownerId, mapId };

  const definition = system.getItemDefinition(itemId);
  const isGold = itemId === "kingdom-key" || itemId === "gcc-coin";
  const gold = new THREE.MeshStandardMaterial({
    color: isGold ? 0xffd45e : 0x8bd1b5, metalness: 0.78, roughness: 0.24,
    emissive: isGold ? 0x805000 : 0x164b3c, emissiveIntensity: 0.08,
  });

  if (quantity > 1) {
    const bag = createGroundBag(system, definition, quantity);
    group.add(bag);
    group.userData.labelCanvas = bag.userData.labelCanvas;
    group.userData.labelTexture = bag.userData.labelTexture;
    group.userData.itemName = definition.name;
  } else if (itemId === "kingdom-key") {
    const key = new THREE.Group();
    const ring = new THREE.Mesh(new THREE.TorusGeometry(system.board.tileSize * 0.105, system.board.tileSize * 0.025, 8, 16), gold);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(-system.board.tileSize * 0.12, system.board.tileSize * 0.05, 0);
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(system.board.tileSize * 0.31, system.board.tileSize * 0.035, system.board.tileSize * 0.045), gold);
    shaft.position.set(system.board.tileSize * 0.105, system.board.tileSize * 0.035, 0);
    const toothA = new THREE.Mesh(new THREE.BoxGeometry(system.board.tileSize * 0.045, system.board.tileSize * 0.035, system.board.tileSize * 0.09), gold);
    toothA.position.set(system.board.tileSize * 0.19, system.board.tileSize * 0.035, system.board.tileSize * 0.045);
    const toothB = new THREE.Mesh(new THREE.BoxGeometry(system.board.tileSize * 0.045, system.board.tileSize * 0.035, system.board.tileSize * 0.075), gold);
    toothB.position.set(system.board.tileSize * 0.055, system.board.tileSize * 0.035, system.board.tileSize * 0.04);
    key.add(ring, shaft, toothA, toothB);
    key.name = `GroundKingdomKey-${coordinate}`;
    group.add(key);
  } else if (itemId === "massive-gold-rock") {
    const rockMaterial = new THREE.MeshStandardMaterial({
      color: 0xe7ae25, metalness: 0.86, roughness: 0.2,
      emissive: 0x6d4200, emissiveIntensity: 0.16,
      flatShading: true,
    });
    const rock = new THREE.Mesh(
      new THREE.IcosahedronGeometry(system.board.tileSize * 0.29, 1),
      rockMaterial
    );
    rock.name = "MassiveGoldRockModel";
    rock.scale.set(1.18, 0.78, 0.94);
    rock.position.y = system.board.tileSize * 0.22;
    group.add(rock);
    const glint = new THREE.Mesh(
      new THREE.IcosahedronGeometry(system.board.tileSize * 0.075, 0),
      new THREE.MeshStandardMaterial({ color: 0xffe58a, metalness: 0.9, roughness: 0.12, emissive: 0x9a6900, emissiveIntensity: 0.22 })
    );
    glint.position.set(-system.board.tileSize * 0.1, system.board.tileSize * 0.39, system.board.tileSize * 0.1);
    group.add(glint);
  } else if (itemId === "gcc-coin") {
    const coin = new THREE.Mesh(new THREE.CylinderGeometry(system.board.tileSize * 0.13, system.board.tileSize * 0.13, system.board.tileSize * 0.045, 12), gold);
    coin.name = `GroundGCCCoin-${coordinate}`;
    coin.position.y = system.board.tileSize * 0.0225;
    coin.rotation.y = Math.PI / 8;
    group.add(coin);
    const stamp = new THREE.Mesh(new THREE.CircleGeometry(system.board.tileSize * 0.065, 8), new THREE.MeshStandardMaterial({ color: 0xffe8a0, metalness: 0.6, roughness: 0.3 }));
    stamp.rotation.x = -Math.PI / 2;
    stamp.position.y = system.board.tileSize * 0.049;
    group.add(stamp);
  } else {
    const token = new THREE.Mesh(new THREE.BoxGeometry(system.board.tileSize * 0.2, system.board.tileSize * 0.08, system.board.tileSize * 0.2), gold);
    token.name = `GroundItemModel-${definition.id}`;
    token.position.y = system.board.tileSize * 0.04;
    group.add(token);
  }

  group.traverse((object) => {
    if (object.isMesh) {
      object.castShadow = true;
      object.receiveShadow = true;
      object.userData.lootItem = true;
    }
  });
  system.board.group.add(group);
  system.droppedItems.add(group);
  return group;
}

export function createChestLootSystem({
  THREE,
  board,
  getActiveCharacter,
  getActiveCharacterId,
  getCharacterModel,
  inventories,
  catalog,
  getItemDefinition,
  notify,
  refreshCurrency,
  random = Math.random,
  mapConfig = KINGDOM_MAP_CONFIG,
}) {
  if (!THREE?.Group || !board?.group || typeof getActiveCharacter !== "function" ||
      typeof getActiveCharacterId !== "function" || typeof getCharacterModel !== "function" ||
      typeof getItemDefinition !== "function") {
    throw new TypeError("Configuração do sistema de baús e itens inválida.");
  }

  const system = {
    THREE, board, inventories, catalog, getActiveCharacter, getActiveCharacterId,
    getCharacterModel, getItemDefinition, notify, refreshCurrency, random, mapConfig,
    chests: new Map(), chestsByMap: new Map(), droppedItems: new Set(), guardiansCleared: false, status: "active",
  };

  for (const [coordinate, config] of Object.entries(system.mapConfig.chests)) {
    let chest = null;
    board.group.traverse((object) => {
      if (!chest && object.userData?.chestCoordinate === coordinate && object.userData?.chestRoot) chest = object;
    });
    if (chest) {
      system.chests.set(coordinate, {
        coordinate, config, chest, clicks: 0, recentClicks: [],
        opened: false, collected: false, pulse: 0,
      });
    }
  }

  systems.add(system);
  system.chestsByMap.set(system.mapConfig.id, system.chests);
  for (const coordinate of system.mapConfig.groundCoins ?? []) makeDroppedItem(system, coordinate, "gcc-coin", 1, null);
  return system;
}


export function configureChestLootMap(system, board, mapConfig = KINGDOM_MAP_CONFIG) {
  assertSystem(system);
  if (!board?.group || !mapConfig?.id || !mapConfig?.chests) {
    throw new TypeError("Mapa ou configuração de baús inválida.");
  }
  system.chestsByMap.set(system.mapConfig.id, system.chests);
  system.board = board;
  system.mapConfig = mapConfig;
  const existing = system.chestsByMap.get(mapConfig.id);
  if (existing) {
    system.chests = existing;
    return system.chests.size;
  }
  const states = new Map();
  for (const [coordinate, config] of Object.entries(mapConfig.chests)) {
    let chest = null;
    board.group.traverse((object) => {
      if (!chest && object.userData?.chestCoordinate === coordinate && object.userData?.chestRoot) chest = object;
    });
    if (chest) {
      states.set(coordinate, {
        coordinate, config, chest, clicks: 0, recentClicks: [],
        opened: false, collected: false, pulse: 0,
      });
    }
  }
  system.chests = states;
  system.chestsByMap.set(mapConfig.id, states);
  for (const coordinate of mapConfig.groundCoins ?? []) {
    makeDroppedItem(system, coordinate, "gcc-coin", 1, null);
  }
  return states.size;
}

function handleChestClick(system, state, actorOverride = null) {
  if (state.config.requiresGuardiansCleared && !system.guardiansCleared) {
    system.notify?.("Os guardas ainda protegem este baú. Derrote todos os onze para abri-lo.", "warning");
    return { handled: true, success: false, reason: "guardians-active" };
  }
  if (!isAdjacent(system, state.chest, actorOverride)) {
    system.notify?.("Chegue a uma casa ao lado do baú para interagir.", "warning");
    return { handled: true, success: false, reason: "too-far" };
  }
  state.pulse = 0.13;
  state.chest.userData.clickCount = (state.chest.userData.clickCount ?? 0) + 1;
  if (state.opened) {
    if (state.collected) {
      system.notify?.("Este baú já foi esvaziado.", "info");
      return { handled: true, success: false, reason: "empty" };
    }
    const characterId = actorOverride?.userData?.characterId ?? system.getActiveCharacterId();
    const itemId = state.config.reward.item === "GCC" ? "gcc-coin" : state.config.reward.item;
    const quantity = state.config.reward.item === "GCC"
      ? state.rewardQuantity
      : state.config.reward.quantity;
    const result = addInventoryItem(system.inventories, characterId, system.catalog, itemId, quantity);
    if (result.added > 0) {
      state.collected = result.remaining === 0;
      if (state.config.reward.item === "GCC") state.rewardQuantity = result.remaining;
      if (state.collected) removeChestReveal(state.chest);
      system.refreshCurrency?.();
    }
    if (result.complete) {
      system.notify?.(itemId === "kingdom-key"
        ? "Você coletou a Chave do Reino!"
        : `Você coletou ${quantity} moedas GCC!`, "success");
    } else {
      system.notify?.(`O inventário não comportou tudo. ${result.added} coletado(s); ${result.remaining} ficaram no baú.`, "warning");
    }
    return { handled: true, success: result.added > 0, result };
  }

  const now = performance.now();
  state.recentClicks = state.recentClicks.filter((time) => now - time <= 1000);
  state.recentClicks.push(now);
  state.clicks += 1;
  if (state.clicks >= 10 || state.recentClicks.length >= 5) {
    state.opened = true;
    state.clicks = 0;
    state.rewardQuantity = state.config.reward.item === "GCC"
      ? state.config.reward.min + Math.floor(Math.min(0.999999, Math.max(0, system.random())) * (state.config.reward.max - state.config.reward.min + 1))
      : state.config.reward.quantity;
    const itemId = state.config.reward.item === "GCC" ? "gcc-coin" : state.config.reward.item;
    createChestReveal(system, state.chest, itemId);
    system.notify?.(itemId === "kingdom-key"
      ? "CLAC! O baú abriu... tem uma chave dentro! Clique novamente para pegá-la."
      : `CLAC! O baú abriu... ${state.rewardQuantity} moedas GCC estão dentro! Clique novamente para coletá-las.`, "success");
  } else {
    system.notify?.(`O baú balançou! ${10 - state.clicks} clique(s) restantes para abrir.`, "info");
  }
  return { handled: true, success: true, clicks: state.clicks, opened: state.opened };
}

function handleGateClick(system, target, actorOverride = null) {
  const coordinate = target.userData.coordinate;
  if (!isAdjacent(system, target, actorOverride)) {
    system.notify?.("Chegue a uma casa ao lado do portão.", "warning");
    return { handled: true, success: false, reason: "too-far" };
  }
  if (target.userData.decorType !== "gateLocked") {
    system.notify?.("Este portão já está aberto.", "info");
    return { handled: true, success: false, reason: "already-open" };
  }
  const characterId = actorOverride?.userData?.characterId ?? system.getActiveCharacterId();
  const requiredItem = system.mapConfig.lockedDoors?.[coordinate]?.requiredItem ?? "kingdom-key";
  if (countInventoryItem(system.inventories, characterId, requiredItem) < 1) {
    system.notify?.("Este portão precisa da chave correspondente.", "warning");
    return { handled: true, success: false, reason: "missing-key" };
  }
  const opened = system.board.openLockedGate?.(coordinate);
  if (!opened) {
    system.notify?.("Não foi possível abrir este portão.", "error");
    return { handled: true, success: false, reason: "gate-open-failed" };
  }
  system.notify?.("O portão foi aberto! A chave continua no seu inventário.", "success");
  return { handled: true, success: true, opened: true };
}

function handleDroppedItemClick(system, target, actorOverride = null) {
  if (!isAdjacent(system, target, actorOverride, true)) {
    system.notify?.("Chegue a uma casa ao lado do item para coletá-lo.", "warning");
    return { handled: true, success: false, reason: "too-far" };
  }
  const itemId = target.userData.itemId;
  const quantity = target.userData.quantity;
  const characterId = actorOverride?.userData?.characterId ?? system.getActiveCharacterId();
  const result = addInventoryItem(system.inventories, characterId, system.catalog, itemId, quantity);
  if (result.added > 0) {
    target.userData.quantity = result.remaining;
    updateGroundBagLabel(target);
    if (result.remaining === 0) {
      system.board.group.remove(target);
      target.traverse((object) => {
        object.geometry?.dispose?.();
        if (Array.isArray(object.material)) object.material.forEach((mat) => mat.dispose?.());
        else object.material?.dispose?.();
      });
      system.droppedItems.delete(target);
    }
    system.refreshCurrency?.();
    system.notify?.(`Coletado: ${result.added}x ${system.getItemDefinition(itemId).name}.`, result.complete ? "success" : "warning");
  } else {
    system.notify?.("Não há espaço disponível no inventário.", "warning");
  }
  return { handled: true, success: result.added > 0, result };
}

export function isChestLootAdjacent(system, target, actorOverride = null) {
  assertSystem(system);
  const data = target?.userData ?? {};
  if (!data.chestRoot && !data.lootItem) return false;
  return isAdjacent(system, target, actorOverride, Boolean(data.lootItem));
}

export function getChestLootInteractionHint(system, target) {
  assertSystem(system);
  const data = target?.userData ?? {};
  if (data.lootItem) {
    const quantity = Math.max(1, Number(data.quantity) || 1);
    return quantity > 1 ? `X • COLETAR ${data.itemName ?? "ITENS"} (×${quantity})` : "X • COLETAR ITEM";
  }
  if (data.chestRoot) {
    const state = system.chests.get(data.chestCoordinate);
    if (!state) return "X • INTERAGIR";
    if (state.config.requiresGuardiansCleared && !system.guardiansCleared) return "X • BAÚ PROTEGIDO";
    if (state.opened) return state.collected ? "BAÚ VAZIO" : "X • PEGAR RECOMPENSA";
    return "X • ABRIR BAÚ";
  }
  return "X • INTERAGIR";
}

export function interactWithChestLoot(system, target, actorOverride = null) {
  assertSystem(system);
  const data = target?.userData ?? {};
  if (data.chestRoot) {
    const state = system.chests.get(data.chestCoordinate);
    return state ? handleChestClick(system, state, actorOverride) : { handled: false };
  }
  if (data.lootItem) return handleDroppedItemClick(system, target, actorOverride);
  if (data.decorType === "gateLocked" || data.decorType === "gateOpen") {
    return handleGateClick(system, target, actorOverride);
  }
  return { handled: false };
}

export function dropInventoryItem(system, characterId, itemId, quantity = 1, slotIndex = null) {
  assertSystem(system);
  if (!Number.isInteger(quantity) || quantity < 1) throw new RangeError("A quantidade descartada precisa ser positiva.");
  const character = system.getCharacterModel(characterId);
  if (!character?.position) throw new Error("Personagem não encontrado para descartar o item.");
  const coordinate = findAvailableDropCoordinate(system, character);
  if (!coordinate) {
    system.notify?.("Não há uma casa livre no mapa para deixar este item.", "warning");
    return {
      itemId,
      requested: quantity,
      removed: 0,
      remaining: quantity,
      complete: false,
      dropped: null,
      reason: "no-free-tile",
    };
  }
  const result = Number.isInteger(slotIndex)
    ? removeInventoryItemFromSlot(system.inventories, characterId, system.catalog, slotIndex, quantity)
    : removeInventoryItem(system.inventories, characterId, system.catalog, itemId, quantity);
  if (result.removed < 1) return { ...result, dropped: null };
  const droppedItemId = result.itemId ?? itemId;
  let dropped;
  try {
    dropped = makeDroppedItem(system, coordinate, droppedItemId, result.removed, characterId);
  } catch (error) {
    addInventoryItem(system.inventories, characterId, system.catalog, droppedItemId, result.removed);
    throw error;
  }
  dropped.userData.quantity = result.removed;
  system.refreshCurrency?.();
  system.notify?.(`Você deixou ${result.removed}x ${system.getItemDefinition(droppedItemId).name} no chão.`, "success");
  return { ...result, itemId: droppedItemId, dropped };
}

export function spawnGroundItemAt(system, coordinate, itemId, quantity = 1, ownerId = null) {
  assertSystem(system);
  if (typeof coordinate !== "string" || !system.board.getCell(coordinate) || !system.board.isWalkable(coordinate)) {
    throw new TypeError("Coordenada inválida para criar item no chão.");
  }
  if (!Number.isInteger(quantity) || quantity < 1) {
    throw new RangeError("A quantidade do item precisa ser positiva.");
  }
  const mapId = system.board.mapData.mapId ?? "kingdom-of-chess";
  if ([...system.droppedItems].some((item) =>
    item.userData.coordinate === coordinate && item.userData.mapId === mapId
  )) {
    return null;
  }
  system.getItemDefinition(itemId);
  return makeDroppedItem(system, coordinate, itemId, quantity, ownerId);
}

export function restoreDroppedItemsForCurrentMap(system, items = []) {
  assertSystem(system);
  if (!Array.isArray(items)) return 0;
  const currentMapId = system.board.mapData.mapId ?? "kingdom-of-chess";
  let restored = 0;
  for (const saved of items) {
    if (!saved || typeof saved.itemId !== "string" ||
        !Number.isInteger(saved.quantity) || saved.quantity < 1 ||
        typeof saved.coordinate !== "string" ||
        (saved.mapId ?? "kingdom-of-chess") !== currentMapId ||
        !system.board.getCell(saved.coordinate) || !system.board.isWalkable(saved.coordinate)) continue;
    if ([...system.droppedItems].some((item) =>
      item.userData.coordinate === saved.coordinate && item.userData.mapId === currentMapId
    )) continue;
    system.getItemDefinition(saved.itemId);
    makeDroppedItem(system, saved.coordinate, saved.itemId, saved.quantity, saved.ownerId ?? null);
    restored += 1;
  }
  return restored;
}

export function getChestLootInteractables(system) {
  assertSystem(system);
  return [
    ...[...system.chests.values()].map((state) => state.chest),
    ...system.droppedItems,
    ...system.board.group.children.filter((object) => object.userData?.decorType === "gateLocked" || object.userData?.decorType === "gateOpen"),
  ];
}

export function updateChestLootSystem(system, deltaTime) {
  assertSystem(system);
  for (const state of system.chests.values()) animateChestLid(system, state, deltaTime);
  return system.droppedItems.size;
}

export function getChestLootSnapshot(system) {
  assertSystem(system);
  const openGates = Object.keys(system.mapConfig.lockedDoors ?? {}).filter(
    (coordinate) => system.board.getCell(coordinate)?.decor === "gateOpen"
  );
  return {
    guardiansCleared: Boolean(system.guardiansCleared),
    chests: Object.fromEntries([...system.chests].map(([coordinate, state]) => [coordinate, {
      opened: state.opened, collected: state.collected,
      rewardQuantity: state.rewardQuantity ?? null,
    }])),
    droppedItems: [...system.droppedItems].map((item) => ({
      coordinate: item.userData.coordinate,
      itemId: item.userData.itemId,
      quantity: item.userData.quantity,
      ownerId: item.userData.ownerId,
      mapId: item.userData.mapId ?? "kingdom-of-chess",
    })),
    openGates,
    groundCoinSpawnsInitialized: true,
  };
}

export function restoreChestLootSnapshot(system, snapshot) {
  assertSystem(system);
  if (!snapshot || typeof snapshot !== "object") {
    throw new TypeError("O estado salvo dos baús e itens no chão é inválido.");
  }

  for (const item of system.droppedItems) {
    item.parent?.remove(item);
    item.traverse((object) => {
      object.geometry?.dispose?.();
      if (Array.isArray(object.material)) object.material.forEach((mat) => mat.dispose?.());
      else object.material?.dispose?.();
    });
  }
  system.droppedItems.clear();
  system.guardiansCleared = Boolean(snapshot.guardiansCleared);

  for (const state of system.chests.values()) {
    state.opened = false;
    state.collected = false;
    state.clicks = 0;
    state.recentClicks = [];
    state.rewardQuantity = undefined;
    state.pulse = 0;
    state.chest.userData.lidPivot && (state.chest.userData.lidPivot.rotation.x = 0);
    if (state.chest.userData.revealObject) {
      const previous = state.chest.userData.revealObject;
      state.chest.remove(previous);
      previous.traverse((object) => {
        object.geometry?.dispose?.();
        if (Array.isArray(object.material)) object.material.forEach((mat) => mat.dispose?.());
        else object.material?.dispose?.();
      });
      delete state.chest.userData.revealObject;
    }
  }

  for (const coordinate of Object.keys(system.mapConfig.lockedDoors ?? {})) {
    system.board.closeLockedGate?.(coordinate);
  }

  for (const [coordinate, saved] of Object.entries(snapshot.chests ?? {})) {
    const state = system.chests.get(coordinate);
    if (!state || !saved || typeof saved !== "object") continue;
    state.opened = Boolean(saved.opened);
    state.collected = Boolean(saved.collected);
    state.rewardQuantity = Number.isInteger(saved.rewardQuantity) && saved.rewardQuantity >= 0
      ? saved.rewardQuantity
      : undefined;
    if (state.opened && !state.collected) {
      const itemId = state.config.reward.item === "GCC" ? "gcc-coin" : state.config.reward.item;
      createChestReveal(system, state.chest, itemId);
    }
  }

  for (const coordinate of snapshot.openGates ?? []) {
    if (system.mapConfig.lockedDoors?.[coordinate]) system.board.openLockedGate?.(coordinate, { silent: true });
  }

  if (snapshot.groundCoinSpawnsInitialized !== true) {
    for (const coordinate of KINGDOM_MAP_CONFIG.groundCoins) makeDroppedItem(system, coordinate, "gcc-coin", 1, null);
  }

  for (const saved of snapshot.droppedItems ?? []) {
    if (!saved || typeof saved.itemId !== "string" ||
        !Number.isInteger(saved.quantity) || saved.quantity < 1 ||
        typeof saved.coordinate !== "string") continue;
    system.getItemDefinition(saved.itemId);
    const currentMapId = system.board.mapData.mapId ?? "kingdom-of-chess";
    const savedMapId = saved.mapId ?? "kingdom-of-chess";
    if (savedMapId !== currentMapId) continue;
    if ([...system.droppedItems].some((item) =>
      item.userData.coordinate === saved.coordinate && item.userData.mapId === currentMapId
    )) {
      system.notify?.(`A casa ${saved.coordinate} tinha itens sobrepostos no save; o item duplicado foi ignorado.`, "warning");
      continue;
    }
    makeDroppedItem(system, saved.coordinate, saved.itemId, saved.quantity, saved.ownerId ?? null);
  }

  system.refreshCurrency?.();
  return getChestLootSnapshot(system);
}

export function destroyChestLootSystem(system) {
  assertSystem(system);
  for (const item of system.droppedItems) item.parent?.remove(item);
  system.droppedItems.clear();
  system.status = "disposed";
  systems.delete(system);
  return true;
}
