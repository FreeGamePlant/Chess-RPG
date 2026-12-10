// modules/inventory/items.js
// Catálogo de definições de itens. As definições são compartilhadas e imutáveis;
// quantidade e melhorias pertencem ao inventário de cada personagem.

function validateText(value, field) {
  if (typeof value !== "string" || value.trim() === "") {
    throw new TypeError(`O campo "${field}" precisa ser um texto não vazio.`);
  }
  return value.trim();
}

export function createItemDefinition({
  id,
  name,
  type = "miscellaneous",
  weight = 1,
  baseStackLimit = 1,
  description = "",
  icon = null,
}) {
  const validId = validateText(id, "id");
  const validName = validateText(name, "name");
  const validType = validateText(type, "type");

  if (!Number.isFinite(weight) || weight < 0) {
    throw new RangeError("O peso do item precisa ser um número finito igual ou maior que zero.");
  }

  if (!Number.isInteger(baseStackLimit) || baseStackLimit < 1) {
    throw new RangeError("O limite de acúmulo inicial precisa ser um inteiro positivo.");
  }

  if (typeof description !== "string") {
    throw new TypeError("A descrição do item precisa ser um texto.");
  }

  if (icon !== null && typeof icon !== "string") {
    throw new TypeError("O ícone do item precisa ser um caminho ou URL em texto.");
  }

  return Object.freeze({
    id: validId,
    name: validName,
    type: validType,
    weight,
    baseStackLimit,
    description,
    icon,
  });
}

export function createItemCatalog(initialDefinitions = []) {
  if (!Array.isArray(initialDefinitions)) {
    throw new TypeError("As definições iniciais precisam estar em uma lista.");
  }

  const catalog = new Map();
  for (const definition of initialDefinitions) {
    registerItemDefinition(catalog, definition);
  }
  return catalog;
}

export function registerItemDefinition(catalog, definition) {
  if (!(catalog instanceof Map)) {
    throw new TypeError("O catálogo de itens é inválido.");
  }

  const item = Object.isFrozen(definition)
    ? definition
    : createItemDefinition(definition);

  if (!item.id || !item.name || !Number.isFinite(item.weight) ||
      !Number.isInteger(item.baseStackLimit) || item.baseStackLimit < 1) {
    throw new TypeError("A definição do item está incompleta ou inválida.");
  }

  if (catalog.has(item.id)) {
    throw new Error(`O item "${item.id}" já está cadastrado.`);
  }

  catalog.set(item.id, item);
  return item;
}

export function getItemDefinition(catalog, itemId) {
  if (!(catalog instanceof Map)) {
    throw new TypeError("O catálogo de itens é inválido.");
  }

  const id = validateText(itemId, "itemId");
  const definition = catalog.get(id);

  if (!definition) {
    throw new Error(`O item "${id}" não está cadastrado.`);
  }

  return definition;
}

export function getItemCatalogSnapshot(catalog) {
  if (!(catalog instanceof Map)) {
    throw new TypeError("O catálogo de itens é inválido.");
  }

  return [...catalog.values()].map((item) => ({ ...item }));
}
