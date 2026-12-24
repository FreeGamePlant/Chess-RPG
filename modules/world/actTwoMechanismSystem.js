import { addInventoryItem, countInventoryItem, removeInventoryItem } from "../inventory/inventory.js";
import { ACT_TWO_LEVERS, ACT_TWO_GATE_GROUPS } from "./actTwoMapConfig.js?v=actTwoLayout03";

const activeSystems = new WeakSet();
const FILES = "abcdefghijklmnopqrstuvwxyz{|}~[]";

function coordinateDistance(a, b, rows) {
  const fileA = FILES.indexOf(String(a ?? "")[0]);
  const fileB = FILES.indexOf(String(b ?? "")[0]);
  const rankA = Number(String(a ?? "").slice(1));
  const rankB = Number(String(b ?? "").slice(1));
  if (fileA < 0 || fileB < 0 || !Number.isInteger(rankA) || !Number.isInteger(rankB)) return Infinity;
  return Math.abs(fileA - fileB) + Math.abs(rankA - rankB);
}

function isAdjacent(board, actor, coordinate) {
  if (!actor?.position || !coordinate) return false;
  board.group.updateWorldMatrix(true, false);
  const local = board.group.worldToLocal(actor.position.clone());
  const actorColumn = Math.round(local.x / board.tileSize + (board.columns - 1) / 2);
  const actorRow = Math.round(local.z / board.tileSize + (board.rows - 1) / 2);
  const file = FILES.indexOf(coordinate[0]);
  const row = board.rows - Number(coordinate.slice(1));
  return Math.abs(actorColumn - file) + Math.abs(actorRow - row) <= 1;
}
function isMapPieceDefeated(board, coordinate) {
  const mapPiece = board?.pieces?.find((piece) =>
    piece.coordinate === coordinate ||
    piece.id === `map-piece-${coordinate}` ||
    piece.model?.userData?.coordinate === coordinate
  );
  if (mapPiece?.defeated === true || mapPiece?.model?.userData?.defeated === true) return true;

  const mapData = board?.mapData;
  if (!mapData?.cells || !Number.isInteger(mapData.cols) || !Number.isInteger(mapData.rows)) return false;
  const file = FILES.indexOf(String(coordinate)[0]);
  const rank = Number(String(coordinate).slice(1));
  const row = mapData.rows - rank;
  if (file < 0 || !Number.isInteger(rank) || row < 0 || row >= mapData.rows) return false;
  const cell = mapData.cells[row * mapData.cols + file];
  return Boolean(cell && !cell.piece);
}

function areLeverDefeatRequirementsMet(board, definition) {
  const required = definition?.requiresDefeatedCoordinates ?? [];
  return required.every((coordinate) => isMapPieceDefeated(board, coordinate));
}

function getLeverObject(board, leverId) {
  let result = null;
  board.group.traverse((object) => {
    if (!result && object.userData?.decorType === "lever" && object.userData?.leverId === leverId) {
      result = object;
    }
  });
  return result;
}

function animateLever(system, lever, activated, instant = false) {
  const coordinate = lever?.userData?.coordinate;
  if (coordinate && system.board.animateLever?.(coordinate, activated, { instant })) return;
  const handle = lever?.userData?.handle;
  if (handle) handle.rotation.z = activated ? -0.52 : 0.52;
  if (lever?.userData) lever.userData.activated = activated;
}

function openGroup(system, gateId, soundEvent = "gateOpen") {
  const definition = ACT_TWO_GATE_GROUPS[gateId];
  if (!definition) return false;
  const cellsReady = definition.coordinates.every((coordinate) => {
    const cell = system.board.getCell(coordinate);
    return cell?.decor === "gateSegment" || cell?.decor === "gateOpen";
  });
  if (!cellsReady) return false;
  for (const coordinate of definition.coordinates) {
    const cell = system.board.getCell(coordinate);
    if (cell?.decor === "gateOpen") continue;
    if (!system.board.openGateSegment?.(coordinate, { silent: true })) return false;
  }
  system.openGates.add(gateId);
  if (soundEvent) system.playSound?.(soundEvent);
  return true;
}

function tryOpenLeverGate(system, gateId) {
  const definition = ACT_TWO_GATE_GROUPS[gateId];
  if (!definition || definition.requiredItem) return false;
  if (!definition.requires.every((id) => system.activatedLevers.has(id))) {
    const missing = definition.requires.length - definition.requires.filter((id) => system.activatedLevers.has(id)).length;
    return false;
  }
  if (system.openGates.has(gateId)) return true;
  return openGroup(system, gateId);
}

export function createActTwoMechanismSystem({ board, inventories, catalog, getActiveCharacterId, getActiveCharacter, notify, playSound = null }) {
  if (!board?.group || !inventories || !catalog || typeof getActiveCharacterId !== "function" ||
      typeof getActiveCharacter !== "function") {
    throw new TypeError("Configuração do sistema de mecanismos do Ato 2 inválida.");
  }
  const system = {
    board, inventories, catalog, getActiveCharacterId, getActiveCharacter, notify, playSound,
    activatedLevers: new Set(), openGates: new Set(), status: "active",
  };
  activeSystems.add(system);
  return system;
}

export function setActTwoMechanismBoard(system, board) {
  if (!activeSystems.has(system) || !board?.group) return false;
  system.board = board;
  return true;
}

export function getActTwoMechanismInteractables(system) {
  if (!activeSystems.has(system) || system.status !== "active") return [];
  const objects = [];
  system.board.group.traverse((object) => {
    const data = object.userData ?? {};
    if (data.decorType === "lever" ||
        (data.decorType === "gateSegment" && data.interactable) ||
        (data.decorType === "gateOpen" && data.gateId === "gate-final-key" && data.interactable)) {
      objects.push(object);
    }
  });
  return objects;
}

export function interactWithActTwoMechanism(system, target, actorOverride = null) {
  if (!activeSystems.has(system) || system.status !== "active" || !target?.userData) return { handled: false };
  const data = target.userData;
  const actor = actorOverride ?? system.getActiveCharacter();
  if (data.decorType === "lever") {
    const leverId = data.leverId;
    const definition = ACT_TWO_LEVERS[leverId];
    if (!definition) return { handled: false };
    if (!areLeverDefeatRequirementsMet(system.board, definition)) {
      system.notify?.("Derrote as quatro Torres Brancas antes de acionar esta alavanca.", "warning");
      return { handled: true, success: false, reason: "required-pieces-not-defeated" };
    }
    if (!isAdjacent(system.board, actor, definition.coordinate)) {
      system.notify?.("Chegue a uma casa ao lado da alavanca para acioná-la.", "warning");
      return { handled: true, success: false, reason: "too-far" };
    }
    if (system.activatedLevers.has(leverId)) {
      system.notify?.("Esta alavanca já foi acionada.", "info");
      return { handled: true, success: false, reason: "already-activated" };
    }
    system.activatedLevers.add(leverId);
    animateLever(system, target, true);
    const opened = tryOpenLeverGate(system, definition.gateId);
    const gateDefinition = ACT_TWO_GATE_GROUPS[definition.gateId];
    const remaining = (gateDefinition?.requires ?? []).filter((id) => !system.activatedLevers.has(id)).length;
    system.notify?.(opened
      ? "Alavanca acionada! O portão foi aberto."
      : remaining > 0 ? "Alavanca acionada. O portão ainda precisa da outra alavanca."
        : "Alavanca acionada. O mecanismo respondeu.", "success");
    return { handled: true, success: true, opened };
  }
  if (data.decorType === "gateOpen" && data.gateId === "gate-final-key") {
    if (!isAdjacent(system.board, actor, data.coordinate)) {
      system.notify?.("Chegue a uma casa ao lado do portão final.", "warning");
      return { handled: true, success: false, reason: "too-far" };
    }
    return { handled: true, success: true, opened: true, alreadyOpen: true };
  }
  if (data.decorType === "gateSegment") {
    const gateId = data.gateId;
    const definition = ACT_TWO_GATE_GROUPS[gateId];
    if (!definition) return { handled: true, success: false, reason: "sealed" };
    if (!isAdjacent(system.board, actor, data.coordinate)) {
      system.notify?.("Chegue a uma casa ao lado do portão.", "warning");
      return { handled: true, success: false, reason: "too-far" };
    }
    if (!definition.requiredItem) {
      system.notify?.("Este portão é controlado por um mecanismo remoto.", "info");
      return { handled: true, success: false, reason: "mechanism-controlled" };
    }
    const characterId = actorOverride?.userData?.characterId ?? system.getActiveCharacterId();
    if (countInventoryItem(system.inventories, characterId, definition.requiredItem) < 1) {
      system.notify?.("Você ainda não possui a chave específica deste portão.", "warning");
      return { handled: true, success: false, reason: "missing-key" };
    }
    const ready = definition.coordinates.every((coordinate) => {
      const cell = system.board.getCell(coordinate);
      return cell?.decor === "gateSegment" || cell?.decor === "gateOpen";
    });
    if (!ready) {
      system.notify?.("O mecanismo deste portão está indisponível.", "error");
      return { handled: true, success: false, reason: "gate-not-ready" };
    }
    const removed = removeInventoryItem(system.inventories, characterId, system.catalog, definition.requiredItem, 1);
    if (!removed.complete) return { handled: true, success: false, reason: "key-removal-failed" };
    const opened = openGroup(system, gateId, "gateUnlock");
    if (!opened) {
      addInventoryItem(system.inventories, characterId, system.catalog, definition.requiredItem, 1);
      return { handled: true, success: false, reason: "gate-open-failed" };
    }
    system.notify?.("A chave girou na fechadura e o portão foi aberto!", "success");
    return { handled: true, success: true, opened: true };
  }
  return { handled: false };
}

export function getActTwoMechanismSnapshot(system) {
  if (!activeSystems.has(system)) return null;
  return {
    activatedLevers: [...system.activatedLevers],
    openGates: [...system.openGates],
  };
}

export function restoreActTwoMechanismSnapshot(system, snapshot = {}) {
  if (!activeSystems.has(system)) return null;
  system.activatedLevers.clear();
  system.openGates.clear();
  for (const id of snapshot.activatedLevers ?? []) {
    const lever = ACT_TWO_LEVERS[id];
    if (!lever || !areLeverDefeatRequirementsMet(system.board, lever)) continue;
    system.activatedLevers.add(id);
    animateLever(system, getLeverObject(system.board, id), true, true);
  }
  for (const gateId of snapshot.openGates ?? []) {
    const definition = ACT_TWO_GATE_GROUPS[gateId];
    if (!definition) continue;
    if (definition.requires && !definition.requires.every((id) =>
      system.activatedLevers.has(id) &&
      areLeverDefeatRequirementsMet(system.board, ACT_TWO_LEVERS[id])
    )) continue;
    openGroup(system, gateId, null);
  }
  for (const [gateId, definition] of Object.entries(ACT_TWO_GATE_GROUPS)) {
    const requirementsMet = definition.requires?.every((id) =>
      system.activatedLevers.has(id) &&
      areLeverDefeatRequirementsMet(system.board, ACT_TWO_LEVERS[id])
    );
    if (requirementsMet && !system.openGates.has(gateId)) openGroup(system, gateId, null);
  }
  return getActTwoMechanismSnapshot(system);
}
