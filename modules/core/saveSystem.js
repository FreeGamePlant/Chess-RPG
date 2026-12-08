// modules/core/saveSystem.js
// Salva, carrega, lista e exclui campanhas no armazenamento local do navegador.
// Cada slot guarda os dados da campanha em formato JSON.

const STORAGE_PREFIX = "chessRPG:save:";
const SAVE_FORMAT_VERSION = 1;

// Obtém o armazenamento do navegador e apresenta um erro claro se ele não estiver disponível.
function getStorage() {
  if (typeof window === "undefined" || !window.localStorage) {
    throw new Error("O armazenamento local não está disponível neste ambiente.");
  }

  return window.localStorage;
}

// Impede que identificadores vazios ou inválidos sejam usados como slots.
function validateSlotId(slotId) {
  if (typeof slotId !== "string" || slotId.trim() === "") {
    throw new TypeError("O identificador do slot precisa ser um texto não vazio.");
  }

  return slotId.trim();
}

// Confirma que os dados podem ser convertidos para JSON antes de salvar.
function serializeCampaign(campaignData) {
  if (
    campaignData === null ||
    typeof campaignData !== "object" ||
    Array.isArray(campaignData)
  ) {
    throw new TypeError("Os dados da campanha precisam ser um objeto.");
  }

  const serialized = JSON.stringify(campaignData);

  if (serialized === undefined) {
    throw new Error("Não foi possível converter os dados da campanha para JSON.");
  }

  return serialized;
}

// Salva ou substitui a campanha no slot informado.
export function saveCampaign(slotId, campaignData) {
  const validSlotId = validateSlotId(slotId);
  const campaignJSON = serializeCampaign(campaignData);

  const saveData = {
    formatVersion: SAVE_FORMAT_VERSION,
    slotId: validSlotId,
    savedAt: new Date().toISOString(),
    campaign: JSON.parse(campaignJSON),
  };

  try {
    getStorage().setItem(
      `${STORAGE_PREFIX}${validSlotId}`,
      JSON.stringify(saveData)
    );
  } catch (error) {
    if (error instanceof DOMException && error.name === "QuotaExceededError") {
      throw new Error("Não há espaço disponível para armazenar este save.");
    }

    throw error;
  }

  return {
    slotId: validSlotId,
    savedAt: saveData.savedAt,
  };
}

// Carrega uma campanha. Retorna null quando o slot ainda não existe.
export function loadCampaign(slotId) {
  const validSlotId = validateSlotId(slotId);
  const rawSave = getStorage().getItem(`${STORAGE_PREFIX}${validSlotId}`);

  if (rawSave === null) {
    return null;
  }

  let saveData;

  try {
    saveData = JSON.parse(rawSave);
  } catch {
    throw new Error(`O save "${validSlotId}" está corrompido e não pôde ser lido.`);
  }

  if (
    saveData.formatVersion !== SAVE_FORMAT_VERSION ||
    saveData.slotId !== validSlotId ||
    !saveData.campaign ||
    typeof saveData.campaign !== "object"
  ) {
    throw new Error(`O save "${validSlotId}" possui um formato inválido ou incompatível.`);
  }

  return saveData.campaign;
}

// Lista os slots existentes sem carregar todos os dados das campanhas.
export function listSaves() {
  const storage = getStorage();
  const saves = [];

  for (let index = 0; index < storage.length; index += 1) {
    const key = storage.key(index);

    if (!key || !key.startsWith(STORAGE_PREFIX)) {
      continue;
    }

    const slotId = key.slice(STORAGE_PREFIX.length);
    const rawSave = storage.getItem(key);

    try {
      const saveData = JSON.parse(rawSave);

      saves.push({
        slotId,
        savedAt: saveData.savedAt ?? null,
        formatVersion: saveData.formatVersion ?? null,
        isValid: saveData.slotId === slotId &&
          saveData.formatVersion === SAVE_FORMAT_VERSION &&
          Boolean(saveData.campaign),
      });
    } catch {
      saves.push({
        slotId,
        savedAt: null,
        formatVersion: null,
        isValid: false,
      });
    }
  }

  return saves.sort((a, b) => {
    if (!a.savedAt) return 1;
    if (!b.savedAt) return -1;
    return b.savedAt.localeCompare(a.savedAt);
  });
}

// Exclui somente o slot indicado.
export function deleteSave(slotId) {
  const validSlotId = validateSlotId(slotId);
  const storage = getStorage();
  const key = `${STORAGE_PREFIX}${validSlotId}`;
  const existed = storage.getItem(key) !== null;

  storage.removeItem(key);

  return existed;
}
