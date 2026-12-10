import { spendCharacterMasteryPoints } from "../progression/characterProgression.js";

// modules/inventory/inventory.js
// Cria e consulta inventários independentes para cada personagem.

export const INVENTORY_LIMITS = Object.freeze({
  minimumSlots: 2,
  maximumSlots: 10,
});

function validateCharacterId(characterId) {
  if (typeof characterId !== "string" || characterId.trim() === "") {
    throw new TypeError("O inventário precisa de um identificador de personagem.");
  }
  return characterId.trim();
}

function validateCapacity(capacity) {
  if (
    !Number.isInteger(capacity) ||
    capacity < INVENTORY_LIMITS.minimumSlots ||
    capacity > INVENTORY_LIMITS.maximumSlots
  ) {
    throw new RangeError(
      `A capacidade inicial precisa estar entre ${INVENTORY_LIMITS.minimumSlots} e ${INVENTORY_LIMITS.maximumSlots} slots.`
    );
  }
  return capacity;
}

// Cada posição começa vazia (null) e pertence somente ao personagem informado.
export function createInventory(characterId, initialSlots) {
  const id = validateCharacterId(characterId);
  const capacity = validateCapacity(initialSlots);

  return {
    characterId: id,
    capacity,
    maximumCapacity: INVENTORY_LIMITS.maximumSlots,
    slots: Array.from({ length: capacity }, () => null),
    // Níveis de acúmulo são individuais por personagem e por tipo de item.
    itemStackUpgradeLevels: {},
  };
}

// Recebe as capacidades iniciais e cria um inventário separado para cada personagem.
export function createCharacterInventories(initialCapacities) {
  if (
    !initialCapacities ||
    typeof initialCapacities !== "object" ||
    Array.isArray(initialCapacities)
  ) {
    throw new TypeError("Informe as capacidades iniciais dos personagens.");
  }

  const inventories = new Map();

  for (const [characterId, capacity] of Object.entries(initialCapacities)) {
    const inventory = createInventory(characterId, capacity);
    inventories.set(inventory.characterId, inventory);
  }

  if (inventories.size === 0) {
    throw new Error("É necessário criar ao menos um inventário.");
  }

  return inventories;
}

// Garante um inventário individual para um aliado recrutado sem recriar os demais.
export function ensureCharacterInventory(inventories, characterId, initialSlots = 2) {
  if (!(inventories instanceof Map)) {
    throw new TypeError("A coleção de inventários é inválida.");
  }
  const id = validateCharacterId(characterId);
  if (inventories.has(id)) return inventories.get(id);
  const inventory = createInventory(id, initialSlots);
  inventories.set(id, inventory);
  return inventory;
}

export function getCharacterInventory(inventories, characterId) {
  if (!(inventories instanceof Map)) {
    throw new TypeError("A coleção de inventários é inválida.");
  }

  const id = validateCharacterId(characterId);
  const inventory = inventories.get(id);

  if (!inventory) {
    throw new Error(`Nenhum inventário foi encontrado para "${id}".`);
  }

  return inventory;
}

// Retorna uma cópia segura para interface, depuração e futuras integrações.
export function getInventorySnapshot(inventories, characterId) {
  const inventory = getCharacterInventory(inventories, characterId);

  return {
    characterId: inventory.characterId,
    capacity: inventory.capacity,
    maximumCapacity: inventory.maximumCapacity,
    slots: inventory.slots.map((slot) => slot ? { ...slot } : null),
    itemStackUpgradeLevels: { ...inventory.itemStackUpgradeLevels },
  };
}

export function getInventorySnapshots(inventories) {
  if (!(inventories instanceof Map)) {
    throw new TypeError("A coleção de inventários é inválida.");
  }

  return Object.fromEntries(
    [...inventories.keys()].map((characterId) => [
      characterId,
      getInventorySnapshot(inventories, characterId),
    ])
  );
}

// Reconstrói inventários a partir do save, validando slots, itens e melhorias.
export function restoreCharacterInventories(snapshot, catalog) {
  if (!snapshot || typeof snapshot !== "object" || Array.isArray(snapshot)) {
    throw new TypeError("Os dados salvos dos inventários são inválidos.");
  }
  if (!(catalog instanceof Map)) {
    throw new TypeError("O catálogo necessário para restaurar os inventários é inválido.");
  }

  const capacities = {};
  for (const [characterId, saved] of Object.entries(snapshot)) {
    if (!saved || typeof saved !== "object" || Array.isArray(saved)) {
      throw new TypeError(`O inventário salvo de "${characterId}" é inválido.`);
    }
    capacities[characterId] = validateCapacity(saved.capacity);
  }

  const restored = createCharacterInventories(capacities);
  for (const [characterId, saved] of Object.entries(snapshot)) {
    const inventory = getCharacterInventory(restored, characterId);
    const levels = saved.itemStackUpgradeLevels ?? {};
    if (!levels || typeof levels !== "object" || Array.isArray(levels)) {
      throw new TypeError(`As melhorias de acúmulo de "${characterId}" são inválidas.`);
    }

    const normalizedLevels = {};
    for (const [itemId, level] of Object.entries(levels)) {
      inventoryItemHelpers.getItemDefinition(catalog, itemId);
      if (!Number.isInteger(level) || level < 0) {
        throw new RangeError(`O nível de acúmulo salvo para "${itemId}" é inválido.`);
      }
      normalizedLevels[itemId] = level;
    }

    if (!Array.isArray(saved.slots) || saved.slots.length !== inventory.capacity) {
      throw new RangeError(`A quantidade de slots salvos de "${characterId}" não corresponde à capacidade.`);
    }

    inventory.itemStackUpgradeLevels = normalizedLevels;
    inventory.slots = saved.slots.map((slot) => {
      if (slot === null) return null;
      if (!slot || typeof slot !== "object" || Array.isArray(slot) ||
          typeof slot.itemId !== "string" || !Number.isInteger(slot.quantity) || slot.quantity < 1) {
        throw new TypeError(`Um slot salvo de "${characterId}" possui dados inválidos.`);
      }
      const definition = inventoryItemHelpers.getItemDefinition(catalog, slot.itemId);
      const stackLimit = definition.baseStackLimit + (normalizedLevels[definition.id] ?? 0);
      if (slot.quantity > stackLimit) {
        throw new RangeError(`A pilha de "${definition.name}" ultrapassa o limite salvo.`);
      }
      return { itemId: definition.id, quantity: slot.quantity };
    });
  }

  return restored;
}


// Adiciona itens primeiro às pilhas existentes e depois aos espaços vazios.
// Retorna quanto entrou e quanto não coube, sem descartar itens silenciosamente.
export function addInventoryItem(inventories, characterId, catalog, itemId, quantity = 1) {
  const inventory = getCharacterInventory(inventories, characterId);
  const { getItemDefinition } = inventoryItemHelpers;
  const definition = getItemDefinition(catalog, itemId);

  if (!Number.isInteger(quantity) || quantity < 1) {
    throw new RangeError("A quantidade adicionada precisa ser um inteiro positivo.");
  }

  let remaining = quantity;

  for (const slot of inventory.slots) {
    if (remaining === 0) break;
    if (!slot || slot.itemId !== definition.id) continue;

    const stackLimit = getInventoryItemStackLimit(inventories, characterId, catalog, definition.id);
    const available = stackLimit - slot.quantity;
    if (available <= 0) continue;

    const added = Math.min(available, remaining);
    slot.quantity += added;
    remaining -= added;
  }

  for (let index = 0; index < inventory.slots.length && remaining > 0; index += 1) {
    if (inventory.slots[index] !== null) continue;

    const stackLimit = getInventoryItemStackLimit(inventories, characterId, catalog, definition.id);
    const added = Math.min(stackLimit, remaining);
    inventory.slots[index] = { itemId: definition.id, quantity: added };
    remaining -= added;
  }

  return {
    itemId: definition.id,
    requested: quantity,
    added: quantity - remaining,
    remaining,
    complete: remaining === 0,
  };
}

export function removeInventoryItem(inventories, characterId, catalog, itemId, quantity = 1) {
  const inventory = getCharacterInventory(inventories, characterId);
  inventoryItemHelpers.getItemDefinition(catalog, itemId);

  if (!Number.isInteger(quantity) || quantity < 1) {
    throw new RangeError("A quantidade removida precisa ser um inteiro positivo.");
  }

  let remaining = quantity;

  for (let index = inventory.slots.length - 1; index >= 0 && remaining > 0; index -= 1) {
    const slot = inventory.slots[index];
    if (!slot || slot.itemId !== itemId) continue;

    const removed = Math.min(slot.quantity, remaining);
    slot.quantity -= removed;
    remaining -= removed;

    if (slot.quantity === 0) inventory.slots[index] = null;
  }

  return {
    itemId,
    requested: quantity,
    removed: quantity - remaining,
    remaining,
    complete: remaining === 0,
  };
}

export function removeInventoryItemFromSlot(inventories, characterId, catalog, slotIndex, quantity = 1) {
  const inventory = getCharacterInventory(inventories, characterId);
  if (!Number.isInteger(slotIndex) || slotIndex < 0 || slotIndex >= inventory.slots.length) {
    throw new RangeError("O slot selecionado para descarte é inválido.");
  }
  if (!Number.isInteger(quantity) || quantity < 1) {
    throw new RangeError("A quantidade removida precisa ser um inteiro positivo.");
  }
  const slot = inventory.slots[slotIndex];
  if (!slot) {
    return { itemId: null, requested: quantity, removed: 0, remaining: quantity, complete: false };
  }
  inventoryItemHelpers.getItemDefinition(catalog, slot.itemId);
  if (quantity > slot.quantity) {
    throw new RangeError("A quantidade descartada ultrapassa o conteúdo do slot selecionado.");
  }
  const itemId = slot.itemId;
  slot.quantity -= quantity;
  if (slot.quantity === 0) inventory.slots[slotIndex] = null;
  return {
    itemId,
    requested: quantity,
    removed: quantity,
    remaining: 0,
    complete: true,
    slotIndex,
  };
}

export function countInventoryItem(inventories, characterId, itemId) {
  const inventory = getCharacterInventory(inventories, characterId);
  return inventory.slots.reduce(
    (total, slot) => total + (slot?.itemId === itemId ? slot.quantity : 0),
    0
  );
}

export function getInventoryWeight(inventories, characterId, catalog) {
  const inventory = getCharacterInventory(inventories, characterId);

  return inventory.slots.reduce((total, slot) => {
    if (!slot) return total;
    const definition = inventoryItemHelpers.getItemDefinition(catalog, slot.itemId);
    return total + definition.weight * slot.quantity;
  }, 0);
}

export function getItemStackUpgradeLevel(inventories, characterId, itemId) {
  const inventory = getCharacterInventory(inventories, characterId);
  return inventory.itemStackUpgradeLevels[itemId] ?? 0;
}

// Permite registrar o nível individual por item; a regra de custo e o efeito
// sobre o limite de acúmulo serão conectados na etapa de melhorias.
export function setItemStackUpgradeLevel(inventories, characterId, itemId, level) {
  const inventory = getCharacterInventory(inventories, characterId);

  if (!Number.isInteger(level) || level < 0) {
    throw new RangeError("O nível de melhoria de acúmulo precisa ser um inteiro não negativo.");
  }

  inventory.itemStackUpgradeLevels[itemId] = level;
  return level;
}

// Cada nível acrescenta uma unidade ao limite-base de acúmulo do item.
// O custo usa o nível que será alcançado: nível 1 custa 2 Pontos de Maestria,
// nível 2 custa 5, nível 3 custa 10 e assim por diante.
export function getItemStackUpgradeCost(currentLevel) {
  if (!Number.isInteger(currentLevel) || currentLevel < 0) {
    throw new RangeError("O nível de acúmulo precisa ser um inteiro não negativo.");
  }
  const nextLevel = currentLevel + 1;
  return 1 + nextLevel ** 2;
}

export function getInventoryItemStackLimit(inventories, characterId, catalog, itemId) {
  const inventory = getCharacterInventory(inventories, characterId);
  const definition = inventoryItemHelpers.getItemDefinition(catalog, itemId);
  const level = inventory.itemStackUpgradeLevels[definition.id] ?? 0;
  return definition.baseStackLimit + level;
}

export function upgradeItemStackCapacity(inventories, characterId, catalog, itemId, progression) {
  const inventory = getCharacterInventory(inventories, characterId);
  const definition = inventoryItemHelpers.getItemDefinition(catalog, itemId);
  const currentLevel = inventory.itemStackUpgradeLevels[definition.id] ?? 0;
  const cost = getItemStackUpgradeCost(currentLevel);
  const payment = spendCharacterMasteryPoints(progression, cost);

  if (!payment.success) {
    return {
      success: false,
      reason: "insufficient-mastery-points",
      itemId: definition.id,
      level: currentLevel,
      stackLimit: definition.baseStackLimit + currentLevel,
      cost,
      availableMasteryPoints: payment.available,
    };
  }

  const nextLevel = currentLevel + 1;
  inventory.itemStackUpgradeLevels[definition.id] = nextLevel;

  return {
    success: true,
    characterId: inventory.characterId,
    itemId: definition.id,
    previousLevel: currentLevel,
    level: nextLevel,
    previousStackLimit: definition.baseStackLimit + currentLevel,
    stackLimit: definition.baseStackLimit + nextLevel,
    cost,
    remainingMasteryPoints: payment.remaining,
  };
}

// Mantém a dependência do catálogo isolada sem acoplar definições ao inventário.
import * as inventoryItemHelpers from "./items.js";


// Custo para evoluir a capacidade atual: 2→3 custa 1, 3→4 custa 2,
// 4→5 custa 3, seguindo 5, 8, 13, 21 e 34 até o limite de 10 slots.
export const SLOT_UPGRADE_COSTS = Object.freeze([1, 2, 3, 5, 8, 13, 21, 34]);

export function getInventorySlotUpgradeCost(currentCapacity) {
  if (!Number.isInteger(currentCapacity) ||
      currentCapacity < INVENTORY_LIMITS.minimumSlots ||
      currentCapacity > INVENTORY_LIMITS.maximumSlots) {
    throw new RangeError("A capacidade atual do inventário é inválida.");
  }
  if (currentCapacity >= INVENTORY_LIMITS.maximumSlots) return null;
  return SLOT_UPGRADE_COSTS[currentCapacity - INVENTORY_LIMITS.minimumSlots];
}

export function upgradeInventorySlots(inventories, characterId, progression) {
  const inventory = getCharacterInventory(inventories, characterId);
  const cost = getInventorySlotUpgradeCost(inventory.capacity);

  if (cost === null) {
    return {
      success: false,
      reason: "maximum-capacity",
      capacity: inventory.capacity,
      maximumCapacity: inventory.maximumCapacity,
      cost: null,
    };
  }

  const payment = spendCharacterMasteryPoints(progression, cost);
  if (!payment.success) {
    return {
      success: false,
      reason: "insufficient-mastery-points",
      capacity: inventory.capacity,
      maximumCapacity: inventory.maximumCapacity,
      cost,
      availableMasteryPoints: payment.available,
    };
  }

  inventory.capacity += 1;
  inventory.slots.push(null);

  return {
    success: true,
    characterId: inventory.characterId,
    previousCapacity: inventory.capacity - 1,
    capacity: inventory.capacity,
    maximumCapacity: inventory.maximumCapacity,
    cost,
    remainingMasteryPoints: payment.remaining,
  };
}
