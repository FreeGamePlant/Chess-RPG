// Chess RPG — ponto de entrada da aplicação.
// Protótipo inicial: cena 3D, Joker Pawn controlável, Makemake como acompanhante visual,
// menus, diálogos, notificações, câmera e colisões básicas.

import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

import { initializeGame } from "./modules/core/game.js";
import {
  GAME_STATES,
  getGameState,
  setGameState,
  subscribeToGameState,
} from "./modules/core/gameState.js";

import { saveCampaign, loadCampaign } from "./modules/core/saveSystem.js";

import { createWorld, enterWorld, disposeWorld } from "./modules/world/world.js";
import { createKingdomMap, updateKingdomMapActiveWindow, updateKingdomMapFog, disposeKingdomMap } from "./modules/world/worldMap.js?v=actTwoVisualCorrection05";
import { createWorldController, clearWorldInput, pressWorldKey, releaseWorldKey, setWorldControlsEnabled } from "./modules/world/controlWorld.js";
import { createCompanionFollower, updateCompanionFollower, resetCompanionFollower, stopCompanionFollower } from "./modules/world/companionFollow.js?v=diagonalPartyPath02";
import { createAmbientPieceMovement, updateAmbientPieceMovement, stopAmbientPieceMovement, stopAmbientMovementForPiece, freezeAmbientMovementForPiece } from "./modules/world/ambientPieceMovement.js?v=actTwoStationaryMovement02";
import { createStationaryPieceTaunts, updateStationaryPieceTaunts, destroyStationaryPieceTaunts } from "./modules/world/stationaryPieceTaunts.js?v=actTwoTaunts07";
import { canOccupyPosition } from "./modules/world/worldLimitationsBoxes.js";
import { createWorldLimitations } from "./modules/world/worldLimitationsBoxes.js";
import { parseKingdomCoordinate, formatKingdomCoordinate, KINGDOM_MAP_CONFIG } from "./modules/world/kingdomMapConfig.js";
import { ACT_TWO_MAP_CONFIG } from "./modules/world/actTwoMapConfig.js?v=actTwoLayout03";
import { createActTwoMechanismSystem, setActTwoMechanismBoard, getActTwoMechanismInteractables, interactWithActTwoMechanism, getActTwoMechanismSnapshot, restoreActTwoMechanismSnapshot } from "./modules/world/actTwoMechanismSystem.js?v=actTwoSounds04";
import { createTileOccupancy, registerTileOccupant, unregisterTileOccupant } from "./modules/world/tileOccupancy.js";
import { createExploration, updateExploration, switchExplorationCharacter, getExplorationAvailableMoves, requestExplorationMove, pauseExploration, resumeExploration, stopExploration } from "./modules/world/exploration.js?v=knightLControlFix01";
import { createWorldCamera, setCameraFollowTarget, updateWorldCamera, resizeWorldCamera, disposeWorldCamera } from "./modules/world/camera.js";
import { createWorldSpeechBubbles, showWorldSpeechBubble, hideWorldSpeechBubble, clearWorldSpeechBubbles, updateWorldSpeechBubbles, destroyWorldSpeechBubbles } from "./modules/world/worldSpeechBubbles.js?v=worldBanterVoiceMobile01";
import { createWorldInteractionSystem, destroyWorldInteractionSystem, getInteractionContext, resolveWorldPieceReaction } from "./modules/world/worldInteractions.js?v=rookAccessibleGate01";
import { createChestLootSystem, configureChestLootMap, interactWithChestLoot, getChestLootInteractables, isChestLootAdjacent, getChestLootInteractionHint, updateChestLootSystem, dropInventoryItem, spawnGroundItemAt, getChestLootSnapshot, restoreChestLootSnapshot, restoreDroppedItemsForCurrentMap, destroyChestLootSystem } from "./modules/world/chestLootSystem.js?v=gateRestoreSilent01";
import { createWorldStatusDisplay, registerWorldPieceStatus, renameWorldPieceStatus, setWorldStatusActiveCharacter, toggleWorldStatusDisplay, updateWorldStatusDisplay, destroyWorldStatusDisplay, getWorldStatusSnapshot, getWorldPieceStatus, setWorldPieceBubbleVisible, setWorldStatusSlotUpgradeHandler, upgradeWorldPieceInventorySlots, setWorldStatusStackUpgradeHandler, upgradeWorldPieceItemStack, setWorldStatusTimeContributionHandler, upgradeWorldPieceTimeContribution, setWorldStatusMovementUpgradeHandler, upgradeWorldPieceStrength, refreshWorldStatusCharacterPanel, setWorldStatusDropItemHandler, setWorldGCC, setWorldFollowerCount, setWorldBandoMembers, setWorldStatusBandoRenameHandler, setWorldStatusBandoControllerHandler, setWorldStatusBattleMode, addWorldPieceXP, grantWorldPieceDefeatReward, grantWorldChestReward, restoreWorldStatusSnapshot } from "./modules/world/worldStatusDisplay.js?v=menuButton01";

import { createCharacterModel } from "./modules/characters/characters.js?v=battleScale02";
import { createCharacterInventories, getInventorySnapshot, getInventorySnapshots, restoreCharacterInventories, getInventorySlotUpgradeCost, getItemStackUpgradeCost, getInventoryItemStackLimit, upgradeItemStackCapacity } from "./modules/inventory/inventory.js";
import { getMovementSpeedMultiplier } from "./modules/progression/characterAttributes.js";
import { createCharacterProgressionFromTotalXP, getTotalCharacterExperience, roundCharacterExperience } from "./modules/progression/characterProgression.js?v=xpCurve10";
import { createItemCatalog, createItemDefinition, getItemCatalogSnapshot, getItemDefinition, registerItemDefinition } from "./modules/inventory/items.js";
import { addInventoryItem, countInventoryItem, getInventoryWeight, removeInventoryItem, setItemStackUpgradeLevel, getItemStackUpgradeLevel, ensureCharacterInventory } from "./modules/inventory/inventory.js";
import { createAudioSystem } from "./modules/audio/audioSystem.js";
import { createGameAudioEvents } from "./modules/audio/audioEvents.js?v=gateSounds01";
import { createBattle as createBattleState, getBattleTimerSnapshot, updateBattleTimer, skipBattleTurn } from "./modules/battle/battleSystem.js?v=playerFirstRound01";
import { BATTLE_TYPES } from "./modules/battle/combat.js?v=pawnEdgeFlip02";
import {
  createBlackPawnBattle,
  getBlackPawnBattleLegalMoves,
  playBlackPawnBattleMove,
  playBlackPawnMakemakeAbility,
  chooseBlackPawnBotMove,
  updateBlackPawnBattleTimer,
  getBlackPawnBattleTimer,
} from "./modules/battle/blackPawnBattle.js?v=movementAudit02";
import { createBlackPawnArenaView } from "./modules/battle/blackPawnArenaView.js?v=tileOccupantSelection01";
import { createActTwoBattle, getActTwoBattleDefinition, getActTwoBattleDefinitionForCoordinate, getActTwoBattleLegalMoves, playActTwoBattleMove, playActTwoMakemakeAbility, chooseActTwoBotMove, updateActTwoBattleTimer, getActTwoBattleTimer, skipActTwoBattleTurn } from "./modules/battle/actTwoBattles.js?v=recruitCheckmate02";
import {
  createBlackRookChiefBattle, getBlackRookChiefBattleLegalMoves,
  playBlackRookChiefBattleMove, playBlackRookChiefMakemakeAbility,
  chooseBlackRookChiefBotMove, updateBlackRookChiefBattleTimer,
  getBlackRookChiefBattleTimer, skipBlackRookChiefBattleTurn,
} from "./modules/battle/blackRookChiefBattle.js?v=arenaMovement03";
import {
  createWhitePawnGangBattle, getWhitePawnGangBattleLegalMoves,
  playWhitePawnGangBattleMove, playWhitePawnGangMakemakeAbility,
  chooseWhitePawnGangBotMove, getWhitePawnGangBattleTimer,
  updateWhitePawnGangBattleTimer, skipWhitePawnGangBattleTurn,
} from "./modules/battle/whitePawnGangBattle.js?v=movementAudit02";
import {
  createBlackBishopBattle,
  getBlackBishopBattleLegalMoves,
  playBlackBishopBattleMove,
  playBlackBishopMakemakeAbility,
  chooseBlackBishopBotMove,
  updateBlackBishopBattleTimer,
  getBlackBishopBattleTimer,
} from "./modules/battle/blackBishopBattle.js?v=movementAudit02";
import {
  createBlackHorsePairBattle,
  getBlackHorsePairBattleLegalMoves,
  playBlackHorsePairBattleMove,
  playBlackHorsePairMakemakeAbility,
  chooseBlackHorsePairBotMove,
  updateBlackHorsePairBattleTimer,
  getBlackHorsePairBattleTimer,
  skipBlackHorsePairBattleTurn,
} from "./modules/battle/blackHorsePairBattle.js?v=arenaMovement03";
import {
  createBlackPawnBStoryState,
  getBlackPawnBInteraction,
} from "./modules/narrative/pawnBlackBStory.js?v=interactionFast03";
import { calculateEliminationXP, calculateBlackPawnCheckmateXP } from "./modules/battle/blackPawnRewards.js?v=sharedEliminationRewards01";
import { createMenuSystem, openPauseMenu, closePauseMenu } from "./modules/interface/menus.js?v=developmentActSelector01";
import { createDialogSystem, startDialogue } from "./modules/interface/dialogs.js?v=shiftDialogueSpeed01";
import { createLetterbox } from "./modules/interface/letterbox.js?v=battleTransition02";

import {
  BLACK_PAWN_COORDINATE,
  createBlackPawnStoryState,
  getBlackPawnInteraction,
  getBlackPawnRecruitmentDialogue,
  completeBlackPawnDialogue,
  noteBlackPawnDialogueNode,
  markBlackPawnTimeout,
  setBlackPawnPendingName,
} from "./modules/narrative/pawnBlackAStory.js?v=defaultPawnName01";
import { createNotificationSystem, notify, NOTIFICATION_TYPES } from "./modules/interface/notifications.js";
import { getWhitePawnChiefDialogue, getWhitePawnGoldExchangeDialogue, getWhitePawnGoldRockDialogue, getWhitePawnSilentReaction } from "./modules/narrative/whitePawnGangStory.js?v=goldRockBattleReady01";
import { createBlackRookChiefStoryState, getBlackRookChiefDialogue } from "./modules/narrative/blackRookChiefStory.js?v=rookChiefDialogueW3";
import { createDropItemDialog } from "./modules/interface/dropItemDialog.js?v=mobileDropDialog01";
import { createCompanionBanterState, updateCompanionBanter } from "./modules/narrative/companionBanter.js?v=partyBanter01";
import { BLACK_HORSE_CONFIG, createBlackHorseStoryState, getBlackHorseDialogue, getBlackRookDepartureDialogue, areBothBlackHorsesRecruited, areBothBlackHorsesDefeated, markBlackHorseRecruited } from "./modules/narrative/blackHorsePairStory.js?v=horseRecruitRouteAndDecline01";
import {
  BLACK_BISHOP_COORDINATE,
  createBlackBishopStoryState,
  getBlackBishopInteraction,
  noteBlackBishopDialogueNode,
  completeBlackBishopDialogue,
  markBlackBishopPurchase,
  getBlackBishopRecruitmentDialogue,
  setBlackBishopPendingName,
  setBlackPawnBPendingNameForBishop,
} from "./modules/narrative/bishopBlackAStory.js?v=defaultBishopNames01";

const RECRUITABLE_ENEMY_INITIAL_XP = Object.freeze({
  "black-pawn-a": 50,
  "black-pawn-b": 150,
  "black-bishop-a": 350,
});

const app = document.querySelector("#app");
const viewport = document.querySelector("#game-viewport");

if (!app || !viewport) {
  throw new Error("A estrutura principal do Chess RPG não foi encontrada no index.html.");
}

let renderer;
let world;
let board;
let worldPieces;
const PHASE_NAME = "THE GLOOMY FOG!";
// Portão final de cada ato intermediário: destrancá-lo inicia o próximo ato.
const ACT_FINAL_DOOR_COORDINATES = Object.freeze({ 1: "~6", 2: "|21" });
const ACT_THREE_MAP_CONFIG = Object.freeze({
  id: "the-gloomy-fog-act-3",
  chests: Object.freeze({}),
  lockedDoors: Object.freeze({}),
  groundCoins: Object.freeze([]),
});
let actTransitionPending = false;
let phaseProgression = { phase: PHASE_NAME, act: 1 };
let actMaps = new Map();
let playerModel;
let companionModel;
let companionFollower;
let ambientPieceMovement = null;
let stationaryPieceTaunts = null;
let jokerFollower;
let blackPawnFollower;
let blackPawnModel = null;
let blackBishopModel = null;
let blackBishopFollower = null;
let blackPawnBModel = null;
let blackPawnBFollower = null;
let blackHorseAModel = null;
let blackHorseBModel = null;
let blackHorseAFollower = null;
let blackHorseBFollower = null;
let activeCharacterModel = null;
let activeCharacterId = "joker-pawn";
const gamepadAssignments = new Map(); // índice do controle -> ID da peça
const manuallyUnassignedGamepads = new Set();
const gamepadStates = new Map(); // estado independente de cada controle secundário
const gamepadTriggerStates = new Map(); // RT/LT: borda de pressionamento independente da peça controlada
let lastGamepadCharacterSwitchAt = -Infinity;
const GAMEPAD_CHARACTER_SWITCH_COOLDOWN_MS = 1500;
const explorationSessionsByCharacter = new Map();
const explorationControllersByCharacter = new Map();
let connectedGamepadIndexes = [];
let controllingMakemake = false;
let cameraController;
let audioSystem;
let audioEvents;
let explorationMoveMarkers = [];
let explorationMoveMarkersVisible = false;
const gamepadInputState = {
  previousButtons: [],
  cursor: null,
  cursorElement: null,
  tileMarker: null,
  interactionMarker: null,
  interactionLabel: null,
  interactionTarget: null,
  menuChoice: 1,
  menuSelectionActive: false,
  menuFocusIndex: -1,
  navigationCooldown: 0,
  connectedIndex: null,
  lastCoordinate: null,
  moveMarkers: [],
  moveMarkersVisible: false,
};

let lastFootstepTime = 0;
let lastBlockedSoundTime = 0;
let previousGameState = { current: GAME_STATES.MAIN_MENU, isPaused: false };
let explorationController;
let limitations;
let tileOccupancy;
let explorationSession = null;
let speechBubbles = null;
let dialogueNpcSpeakerModel = null;
let activeNarrativeBubbleId = null;
let activeCollectiveBubbleIds = [];
let whitePawnLaughterTimers = new Set();
let whitePawnLaughterGeneration = 0;
let ambientBanterBubbleId = null;
let companionBanterState = createCompanionBanterState();
let lastBanterPawnPosition = null;
let worldInteractions = null;
let blackPawnStoryState = createBlackPawnStoryState();
let blackBishopStoryState = createBlackBishopStoryState();
let blackPawnBStoryState = createBlackPawnBStoryState();
let blackHorseStoryState = createBlackHorseStoryState();
let blackRookChiefStoryState = createBlackRookChiefStoryState();
let activeBattleKind = "pawn";
let blackPawnBattleState = null;
let blackPawnArenaView = null;
// Recupera o turno do jogador se a IA falhar, evitando que a batalha fique presa no turno inimigo.
function recoverBattleEnemyTurn(error, getTimer) {
  const current = blackPawnBattleState;
  if (current?.status === "active" && current.turn === "black") {
    blackPawnBattleState = skipBattleTurn(current, "enemy-ai-error-recovery");
    blackPawnArenaView?.update(blackPawnBattleState, getTimer?.(blackPawnBattleState));
    showLootNotification(
      `A IA encontrou um erro e o turno foi passado para evitar o bloqueio da batalha: ${error.message}`,
      "warning"
    );
    return;
  }
  showLootNotification(error.message, "warning");
}

let blackPawnBattleRestoreState = null;
let worldStatusDisplay = null;
let characterInventories = null;
let itemCatalog = null;
let chestLootSystem = null;
let actTwoMechanismSystem = null;
let activeActTwoBattleId = null;
const actTwoBattleProgress = new Map();
let actTwoRecruitmentState = {
  whiteBishop: { recruited: false, displayName: "Bispo Branco" },
  whiteRook: { recruited: false, displayName: "Torre Branca" },
};
const actTwoRecruitmentModels = { whiteBishop: null, whiteRook: null };
const actTwoRecruitmentFollowers = { whiteBishop: null, whiteRook: null };
let actTwoRecruitmentPendingCoordinate = null;
let actTwoRecruitmentChoice = null;
let dropItemDialog = null;
let dropDialogCharacterId = null;
let letterbox = null;
let battleVictoryPresentationPending = false;
let battleTransitionPending = false;
let whitePawnGangCleared = false;
let whitePawnDialogueLastNodeId = null;
let whitePawnArmyState = { recruited: false, accepted: false, declined: false, displayNames: [] };
const whitePawnArmyCoordinates = ["a9", "c9", "a8", "b8", "a7", "b7", "c7", "a6", "c6", "d6"];
const whitePawnArmyModels = [];
const whitePawnArmyFollowers = [];
let cinematicOriginalFov = null;
let cinematicCameraTimer = null;
let dialogueFocusModel = null;
let dialogueLookTargetModel = null;
const dialogueParticipantModels = new Set();
const dialogueOriginalRotations = new Map();
let dialogueTensionLevel = 0;
let dialogueShakeTime = 0;
let interfaceUI = null;
let lastRenderWindowCoordinate = null;
let animationFrameId = 0;
let unsubscribeGameState = null;
let disposed = false;

const clock = new THREE.Clock();

function getCharacterMovementMultiplier(statusId) {
  if (!worldStatusDisplay || !characterInventories || !itemCatalog) return 1;
  const piece = getWorldPieceStatus(worldStatusDisplay, statusId);
  const inventoryId = statusId === "joker-pawn-player" ? "joker-pawn" : statusId;
  const weight = getInventoryWeight(characterInventories, inventoryId, itemCatalog);
  return getMovementSpeedMultiplier(piece.strength, weight);
}

function ensureCoreItemDefinitions(catalog) {
  const coreItems = [
    {
      id: "kingdom-key",
      name: "Chave do Reino",
      type: "key",
      weight: 0.5,
      baseStackLimit: 4,
      description: "Abre o portão trancado do Reino do Xadrez.",
    },
    {
      id: "gloomy-fog-key",
      name: "Chave da Névoa Sombria",
      type: "key",
      weight: 0.5,
      baseStackLimit: 1,
      description: "Abre o portão trancado da região oeste do Ato 2.",
    },
    {
      id: "act-three-key",
      name: "Chave da Passagem Final",
      type: "key",
      weight: 0.5,
      baseStackLimit: 1,
      description: "Destranca a passagem final do Ato 2.",
    },
    {
      id: "gcc-coin",
      name: "Moeda GCC",
      type: "currency",
      weight: 0.01,
      baseStackLimit: 256,
      description: "Moeda do Reino do Xadrez. Cada unidade pesa 0,01.",
    },
    {
      id: "bread",
      name: "Pão",
      type: "food",
      weight: 0.2,
      baseStackLimit: 10,
      description: "Pão vendido pelo Bispo Preto A.",
    },
    {
      id: "fish",
      name: "Peixe",
      type: "food",
      weight: 0.35,
      baseStackLimit: 10,
      description: "Peixe vendido pelo Bispo Preto A.",
    },
    {
      id: "massive-gold-rock",
      name: "Rocha Maciça de Ouro",
      type: "quest",
      weight: 10,
      baseStackLimit: 1,
      description: "Uma rocha de ouro absurdamente pesada. O Peão Branco Chefe parece saber o que ela vale.",
    },
  ];

  for (const definition of coreItems) {
    const existing = catalog.get(definition.id);
    if (!existing) {
      registerItemDefinition(catalog, createItemDefinition(definition));
      continue;
    }

    // Mantém os demais dados do item, mas aplica os limites padrão atuais,
    // inclusive ao carregar catálogos salvos com os valores antigos.
    catalog.set(definition.id, createItemDefinition({
      ...existing,
      baseStackLimit: definition.baseStackLimit,
    }));
  }

  return catalog;
}

function stopWhitePawnLaughterSequence() {
  whitePawnLaughterGeneration += 1;
  for (const timer of whitePawnLaughterTimers) globalThis.clearTimeout(timer);
  whitePawnLaughterTimers.clear();
  if (speechBubbles) {
    for (const id of activeCollectiveBubbleIds) hideWorldSpeechBubble(speechBubbles, id);
  }
  activeCollectiveBubbleIds = [];
}

function startWhitePawnLaughterSequence() {
  stopWhitePawnLaughterSequence();
  const generation = whitePawnLaughterGeneration;
  let lastCollectiveVoiceAt = 0;
  const coordinates = ["b10", "a9", "c9", "a8", "b8", "a7", "b7", "c7", "a6", "c6", "d6"];
  const laughs = [
    "HAHAHAHA!", "KKKKKK!", "Hihihihi!", "AHAHAHA!",
    "HÁ! HÁ! HÁ!", "HUEHUE!", "HAHAHA! KKK!", "AHAHAHAHA!",
    "Hihihihi!", "KKKKKKKK!", "HAHAHAHAHA!",
  ];
  const scheduleLaugh = (coordinate, laughIndex, delay) => {
    const timer = globalThis.setTimeout(() => {
      whitePawnLaughterTimers.delete(timer);
      if (generation !== whitePawnLaughterGeneration || !speechBubbles) return;
      const model = board?.pieces?.find((piece) =>
        String(piece.coordinate ?? "").toLowerCase() === coordinate
      )?.model;
      if (model?.parent) {
        const id = `white-pawn-collective-${coordinate}`;
        if (!activeCollectiveBubbleIds.includes(id)) activeCollectiveBubbleIds.push(id);
        const text = laughs[(coordinates.indexOf(coordinate) + laughIndex * 3) % laughs.length];
        showWorldSpeechBubble(speechBubbles, {
          id,
          speaker: coordinate === "b10" ? "Peão Branco Chefe" : `Peão Branco ${coordinate.toUpperCase()}`,
          text,
          object: model,
          animationDurationMs: 900,
          typingIntervalMs: 22,
          onCharacter: (character, speaker) => {
            const now = globalThis.performance?.now?.() ?? Date.now();
            if (now - lastCollectiveVoiceAt < 85) return;
            lastCollectiveVoiceAt = now;
            audioEvents?.playVoice(speaker, character);
          },
          dismissible: false,
        });
        const hideTimer = globalThis.setTimeout(() => {
          whitePawnLaughterTimers.delete(hideTimer);
          if (generation !== whitePawnLaughterGeneration || !speechBubbles) return;
          hideWorldSpeechBubble(speechBubbles, id);
          activeCollectiveBubbleIds = activeCollectiveBubbleIds.filter((activeId) => activeId !== id);
        }, 1150);
        whitePawnLaughterTimers.add(hideTimer);
      }
      if (laughIndex < 1) {
        scheduleLaugh(coordinate, laughIndex + 1, 1500 + Math.random() * 1500);
      }
    }, delay);
    whitePawnLaughterTimers.add(timer);
  };
  coordinates.forEach((coordinate) => scheduleLaugh(coordinate, 0, Math.random() * 1500));
}

function areDialogueParticipantsWithinRange(target, maxSquares = 3) {
  if (!target?.position || !playerModel?.position || !companionModel?.position) return false;
  const tileSize = Math.max(0.001, Number(board?.tileSize) || 2);
  return [playerModel, companionModel].every((protagonist) => {
    const dx = Math.abs(protagonist.position.x - target.position.x) / tileSize;
    const dz = Math.abs(protagonist.position.z - target.position.z) / tileSize;
    // Distância de Chebyshev: diagonais contam como uma casa.
    return Math.max(dx, dz) <= maxSquares + 0.05;
  });
}

function startNearbyWorldDialogue(target, dialogue) {
  if (!interfaceUI?.dialogs) return false;
  if (!areDialogueParticipantsWithinRange(target)) {
    showLootNotification(
      "Joker Pawn e Makemake precisam estar a até 3 casas da peça para iniciar esta conversa.",
      "warning"
    );
    return false;
  }
  startDialogue(interfaceUI.dialogs, dialogue);
  return true;
}

function getPartyCharacterIds() {
  return [
    "joker-pawn",
    "makemake",
    ...(blackPawnStoryState.recruited && blackPawnModel ? ["black-pawn-a"] : []),
    ...(blackBishopStoryState.recruited && blackBishopModel ? ["black-bishop-a"] : []),
    ...((blackPawnBStoryState.recruited || blackBishopStoryState.pawnBRecruited) && blackPawnBModel
      ? ["black-pawn-b"] : []),
    ...(blackHorseStoryState["black-horse-a"].recruited && blackHorseAModel ? ["black-horse-a"] : []),
    ...(blackHorseStoryState["black-horse-b"].recruited && blackHorseBModel ? ["black-horse-b"] : []),
    ...(whitePawnArmyState.recruited ? whitePawnArmyModels.map((_, index) => `white-pawn-army-${index + 1}`) : []),
    ...(actTwoRecruitmentState.whiteBishop.recruited ? ["white-bishop-act-two"] : []),
    ...(actTwoRecruitmentState.whiteRook.recruited ? ["white-rook-act-two"] : []),
  ];
}

function getConnectedGamepads() {
  return [...(globalThis.navigator?.getGamepads?.() ?? [])]
    .filter((pad) => pad?.connected)
    .sort((a, b) => a.index - b.index);
}

function getControllerNumberForCharacter(characterId) {
  const index = connectedGamepadIndexes.findIndex((padIndex) =>
    gamepadAssignments.get(padIndex) === characterId
  );
  return index < 0 ? 0 : index + 1;
}

function syncGamepadAssignments(pads = getConnectedGamepads()) {
  const party = getPartyMembers();
  const partyIds = new Set(party.map((member) => member.id));
  const previouslyAssigned = new Set([...gamepadAssignments.values()].filter(Boolean));
  const indexes = pads.map((pad) => pad.index);
  const indexSet = new Set(indexes);
  let changed = indexes.length !== connectedGamepadIndexes.length ||
    indexes.some((index, position) => connectedGamepadIndexes[position] !== index);
  connectedGamepadIndexes = indexes;

  for (const [index, characterId] of [...gamepadAssignments]) {
    if (!indexSet.has(index) || (characterId && !partyIds.has(characterId))) {
      gamepadAssignments.delete(index);
      manuallyUnassignedGamepads.delete(index);
      changed = true;
    }
  }

  const assigned = new Set([...gamepadAssignments.values()].filter(Boolean));
  for (const pad of pads) {
    if (gamepadAssignments.get(pad.index) || manuallyUnassignedGamepads.has(pad.index)) continue;
    const available = party.find((member) => !assigned.has(member.id));
    const characterId = available?.id ?? null;
    if (gamepadAssignments.get(pad.index) !== characterId || !gamepadAssignments.has(pad.index)) {
      gamepadAssignments.set(pad.index, characterId);
      changed = true;
    }
    if (characterId) assigned.add(characterId);
  }

  const currentlyAssigned = new Set([...gamepadAssignments.values()].filter(Boolean));
  for (const characterId of previouslyAssigned) {
    if (currentlyAssigned.has(characterId) ||
        (!connectedGamepadIndexes.length && characterId === activeCharacterId)) continue;
    const session = explorationSessionsByCharacter.get(characterId);
    const member = party.find((entry) => entry.id === characterId);
    if (session && session !== explorationSession && member?.model) {
      switchExplorationCharacter(session, member.model, characterId);
    }
  }

  if (changed && worldStatusDisplay) {
    refreshGlobalGCC();
    configurePartyFollowers();
    const primary = pads.map((pad) => gamepadAssignments.get(pad.index)).find(Boolean);
    const primaryMember = party.find((member) => member.id === primary);
    const primaryModel = primaryMember?.model ?? activeCharacterModel;
    if (primaryModel) {
      setCameraFollowTarget(cameraController, primaryModel);
      if (worldInteractions) worldInteractions.player = primaryModel;
    }
  }
  return changed;
}

function isCharacterHumanControlled(characterId) {
  if (connectedGamepadIndexes.length) {
    return [...gamepadAssignments.values()].includes(characterId);
  }
  return characterId === activeCharacterId;
}

function handleBandoControllerAssignment(characterId) {
  const pads = getConnectedGamepads();
  if (pads.length < 2) return false;
  const previouslyAssigned = new Set([...gamepadAssignments.values()].filter(Boolean));
  const currentIndex = pads.findIndex((pad) => gamepadAssignments.get(pad.index) === characterId);
  const nextSlot = currentIndex < 0 ? 0 : (currentIndex + 1) % (pads.length + 1);

  if (nextSlot === pads.length) {
    const currentPad = pads[currentIndex];
    if (currentPad) {
      gamepadAssignments.set(currentPad.index, null);
      manuallyUnassignedGamepads.add(currentPad.index);
    }
  } else {
    const targetPad = pads[nextSlot];
    const occupant = gamepadAssignments.get(targetPad.index) ?? null;
    const occupantWasManual = manuallyUnassignedGamepads.has(targetPad.index);
    const currentPad = currentIndex >= 0 ? pads[currentIndex] : null;
    gamepadAssignments.set(targetPad.index, characterId);
    manuallyUnassignedGamepads.delete(targetPad.index);
    if (currentPad) {
      gamepadAssignments.set(currentPad.index, occupant);
      if (occupantWasManual) manuallyUnassignedGamepads.add(currentPad.index);
      else manuallyUnassignedGamepads.delete(currentPad.index);
    }
  }
  const currentlyAssigned = new Set([...gamepadAssignments.values()].filter(Boolean));
  for (const formerCharacterId of previouslyAssigned) {
    if (currentlyAssigned.has(formerCharacterId)) continue;
    const session = explorationSessionsByCharacter.get(formerCharacterId);
    const member = getPartyMembers().find((entry) => entry.id === formerCharacterId);
    if (session && member?.model) switchExplorationCharacter(session, member.model, formerCharacterId);
  }
  refreshGlobalGCC();
  configurePartyFollowers();
  const primaryId = pads.map((pad) => gamepadAssignments.get(pad.index)).find(Boolean);
  const primaryMember = getPartyMembers().find((member) => member.id === primaryId);
  const primaryModel = primaryMember?.model ?? activeCharacterModel;
  if (primaryModel) {
    setCameraFollowTarget(cameraController, primaryModel);
    if (worldInteractions) worldInteractions.player = primaryModel;
  }
  return true;
}

function getTotalCarriedGCC() {
  if (!characterInventories) return 0;
  return getPartyCharacterIds().reduce((total, characterId) =>
    total + countInventoryItem(characterInventories, characterId, "gcc-coin"), 0);
}

function refreshGlobalGCC() {
  if (!worldStatusDisplay) return 0;
  const party = getPartyMembers();
  setWorldFollowerCount(worldStatusDisplay, Math.max(0, party.length - 2));
  const waitingControllerCount = connectedGamepadIndexes.filter((index) =>
    !gamepadAssignments.get(index) && !manuallyUnassignedGamepads.has(index)
  ).length;
  setWorldBandoMembers(worldStatusDisplay, party.map((member) => {
    const statusId = member.id === "joker-pawn" ? "joker-pawn-player" : member.id;
    let level = 1;
    try { level = getWorldPieceStatus(worldStatusDisplay, statusId).level; } catch {}
    return {
      id: member.id, name: getPartyMemberDisplayName(member.id), level, object: member.model,
      controllerNumber: getControllerNumberForCharacter(member.id),
      controllerCount: connectedGamepadIndexes.length,
      waitingControllerCount,
    };
  }));
  return setWorldGCC(worldStatusDisplay, getTotalCarriedGCC());
}

function getPartyVoiceProfileName(characterId) {
  const profiles = {
    "joker-pawn": "Joker Pawn", makemake: "Makemake",
    "black-pawn-a": "Peão Preto", "black-pawn-b": "Peão Preto",
    "black-bishop-a": "Bispo", "black-horse-a": "Cavalo", "black-horse-b": "Cavalo",
  };
  if (profiles[characterId]) return profiles[characterId];
  if (String(characterId).startsWith("white-pawn-army-")) return "Peão Branco";
  return null;
}

function getPartyMemberDisplayName(characterId) {
  if (characterId === "joker-pawn") return "Joker Pawn";
  if (characterId === "makemake") return "Makemake";
  if (characterId === "black-pawn-a") return blackPawnStoryState.displayName;
  if (characterId === "black-bishop-a") return blackBishopStoryState.displayName;
  if (characterId === "black-pawn-b") return blackBishopStoryState.pawnBName || blackPawnBStoryState.displayName;
  if (characterId === "black-horse-a") return blackHorseStoryState["black-horse-a"].displayName;
  if (characterId === "black-horse-b") return blackHorseStoryState["black-horse-b"].displayName;
  const armyIndex = /^white-pawn-army-(\d+)$/.exec(characterId);
  if (armyIndex) return whitePawnArmyState.displayNames[Number(armyIndex[1]) - 1] ?? `Peão Branco ${armyIndex[1]}`;
  return characterId;
}

function resolvePartyCharacterIdBySpeaker(speaker) {
  const normalized = String(speaker ?? "").trim().toLocaleLowerCase("pt-BR");
  if (normalized === "joker pawn") return "joker-pawn";
  if (normalized === "makemake") return "makemake";
  if (["peão preto", "peão preto a"].includes(normalized) ||
      normalized === getPartyMemberDisplayName("black-pawn-a").toLocaleLowerCase("pt-BR")) return "black-pawn-a";
  if (["bispo preto", "bispo preto a"].includes(normalized) ||
      normalized === getPartyMemberDisplayName("black-bishop-a").toLocaleLowerCase("pt-BR")) return "black-bishop-a";
  if (normalized === "peão preto b" ||
      normalized === getPartyMemberDisplayName("black-pawn-b").toLocaleLowerCase("pt-BR")) return "black-pawn-b";
  if (["cavalo preto a", getPartyMemberDisplayName("black-horse-a").toLocaleLowerCase("pt-BR")].includes(normalized)) return "black-horse-a";
  if (["cavalo preto b", getPartyMemberDisplayName("black-horse-b").toLocaleLowerCase("pt-BR")].includes(normalized)) return "black-horse-b";
  return null;
}

function applyCurrentPartyNamesToDialogue(dialogueNode) {
  if (!dialogueNode) return;
  const replace = (value) => {
    let text = String(value ?? "");
    const protectedNames = [
      ["Peão Preto A", getPartyMemberDisplayName("black-pawn-a")],
      ["Peão Preto B", getPartyMemberDisplayName("black-pawn-b")],
      ["Bispo Preto A", getPartyMemberDisplayName("black-bishop-a")],
      ["Cavalo Preto A", getPartyMemberDisplayName("black-horse-a")],
      ["Cavalo Preto B", getPartyMemberDisplayName("black-horse-b")],
    ];
    const tokens = [];
    protectedNames.forEach(([original, current], index) => {
      const token = `\uE000FGP_PARTY_NAME_${index}\uE001`;
      text = text.split(original).join(token);
      tokens.push([token, current]);
    });
    text = text.split("Peão Preto").join(getPartyMemberDisplayName("black-pawn-a"));
    text = text.split("Bispo Preto").join(getPartyMemberDisplayName("black-bishop-a"));
    for (const [token, current] of tokens) text = text.split(token).join(current);
    return text;
  };
  const isRecruitmentNameConfirmation = [
    "rename-confirm", "bishop-name-confirm", "pawn-b-name-confirm",
  ].includes(dialogueNode.id);
  if (!isRecruitmentNameConfirmation) dialogueNode.text = replace(dialogueNode.text);
  if (resolvePartyCharacterIdBySpeaker(dialogueNode.speaker)) {
    dialogueNode.speaker = getPartyMemberDisplayName(resolvePartyCharacterIdBySpeaker(dialogueNode.speaker));
  }
  if (!isRecruitmentNameConfirmation) {
    for (const choice of dialogueNode.choices ?? []) {
      choice.label = replace(choice.label);
      if (typeof choice.speech === "string") choice.speech = replace(choice.speech);
    }
  }
}

function getUniquePartyDisplayName(requestedName, characterId, reservedNames = []) {
  const base = String(requestedName ?? "").trim().replace(/\s+/g, " ").slice(0, 24) || "Peça";
  const key = (value) => String(value).toLocaleLowerCase("pt-BR");
  const used = new Set([
    ...getPartyMembers()
      .filter((member) => member.id !== characterId)
      .map((member) => key(getPartyMemberDisplayName(member.id))),
    ...reservedNames.map(key),
  ]);
  if (!used.has(key(base))) return base;
  for (let suffix = 2; suffix < 100; suffix += 1) {
    const ending = " " + suffix;
    const candidate = base.slice(0, 24 - ending.length) + ending;
    if (!used.has(key(candidate))) return candidate;
  }
  return (base.slice(0, 18) + " " + Date.now().toString(36)).slice(0, 24);
}

function purchaseBishopStock(choice) {
  const offers = {
    "buy-bishop-fish": { cost: 3, items: [{ id: "fish", quantity: 2 }], successNode: "fish-purchased" },
    "buy-bishop-bread": { cost: 2, items: [{ id: "bread", quantity: 1 }], successNode: "bread-purchased" },
    "buy-bishop-bundle": {
      cost: 5,
      items: [{ id: "fish", quantity: 2 }, { id: "bread", quantity: 1 }],
      successNode: "bundle-purchased",
    },
  };
  const offer = offers[choice.id];
  if (!offer) return false;
  if (getTotalCarriedGCC() < offer.cost) {
    choice.nextId = "purchase-error";
    showLootNotification("Você não tem GCCs suficientes para essa compra.", "warning");
    return false;
  }

  const characterId = getActiveCharacterId();
  const added = [];
  for (const item of offer.items) {
    const result = addInventoryItem(characterInventories, characterId, itemCatalog, item.id, item.quantity);
    added.push({ id: item.id, quantity: result.added });
    if (!result.complete) {
      for (const rollback of added) {
        if (rollback.quantity > 0) {
          removeInventoryItem(characterInventories, characterId, itemCatalog, rollback.id, rollback.quantity);
        }
      }
      choice.nextId = "purchase-error";
      showLootNotification("Não há espaço suficiente no inventário para receber todos os itens.", "warning");
      refreshWorldStatusCharacterPanel(worldStatusDisplay);
      return false;
    }
  }

  let remaining = offer.cost;
  for (const ownerId of characterInventories.keys()) {
    if (remaining <= 0) break;
    const carried = countInventoryItem(characterInventories, ownerId, "gcc-coin");
    if (carried <= 0) continue;
    const amount = Math.min(carried, remaining);
    const payment = removeInventoryItem(characterInventories, ownerId, itemCatalog, "gcc-coin", amount);
    remaining -= payment.removed;
  }
  if (remaining > 0) {
    for (const rollback of added) {
      if (rollback.quantity > 0) {
        removeInventoryItem(characterInventories, characterId, itemCatalog, rollback.id, rollback.quantity);
      }
    }
    choice.nextId = "purchase-error";
    showLootNotification("Não foi possível concluir o pagamento.", "warning");
    refreshWorldStatusCharacterPanel(worldStatusDisplay);
    return false;
  }

  const stockCleared = markBlackBishopPurchase(blackBishopStoryState, choice.id);
  choice.nextId = stockCleared ? "bishop-hidden-release" : offer.successNode;
  refreshGlobalGCC();
  refreshWorldStatusCharacterPanel(worldStatusDisplay);
  audioEvents?.play("itemFound");
  showLootNotification("Compra realizada com sucesso!", "success");
  return true;
}

function showLootNotification(message, type = "info") {
  if (!interfaceUI?.notifications) {
    console.info("[Chess RPG]", message);
    return;
  }
  const notificationType = type === "success" ? NOTIFICATION_TYPES.SUCCESS
    : type === "warning" ? NOTIFICATION_TYPES.WARNING
    : type === "error" ? NOTIFICATION_TYPES.ERROR
    : NOTIFICATION_TYPES.INFO;
  notify(interfaceUI.notifications, message, {
    type: notificationType,
    title: type === "success" ? "Exploração" : "Interação",
  });
}

function showStartupError(error) {
  console.error("Chess RPG:", error);
  const panel = document.createElement("section");
  panel.className = "chess-rpg-error";
  const title = document.createElement("h2");
  title.textContent = "Não foi possível iniciar o Chess RPG";
  const message = document.createElement("p");
  message.textContent = error?.message || "Ocorreu um erro inesperado ao iniciar o jogo.";
  panel.append(title, message);
  app.appendChild(panel);
}


let spaceSkyState = null;
let phaseIntroElement = null;
let phaseIntroTimer = null;
function showPhaseIntro(phaseName = "THE GLOOMY FOG!", actNumber = 1) {
  if (!app) return false;
  phaseIntroElement?.remove();
  if (phaseIntroTimer !== null) globalThis.clearTimeout(phaseIntroTimer);
  const overlay = document.createElement("div");
  overlay.className = "chess-rpg-phase-intro";
  overlay.setAttribute("aria-live", "polite");
  const phase = document.createElement("div");
  phase.className = "chess-rpg-phase-intro__phase";
  phase.textContent = `PHASE: ${phaseName} 🌫️♟️`;
  const ornament = document.createElement("div");
  ornament.className = "chess-rpg-phase-intro__ornament";
  ornament.textContent = "✦  ⚜  ✦";
  const act = document.createElement("div");
  act.className = "chess-rpg-phase-intro__act";
  act.textContent = `ACT: ${actNumber}! 🌫️♟️`;
  overlay.append(phase, ornament, act);
  app.appendChild(overlay);
  phaseIntroElement = overlay;
  phaseIntroTimer = globalThis.setTimeout(() => {
    overlay.classList.add("is-leaving");
    phaseIntroTimer = globalThis.setTimeout(() => {
      overlay.remove();
      if (phaseIntroElement === overlay) phaseIntroElement = null;
      phaseIntroTimer = null;
    }, 500);
  }, 3600);
  return true;
}
function createSpaceSky(THREE, world, camera) {
  const group = new THREE.Group();
  group.name = "PureBlackSpaceSky";
  const starPositions = [];
  for (let n = 0; n < 720; n += 1) {
    const radius = 65 + Math.random() * 65;
    const theta = Math.random() * Math.PI * 2;
    const y = 8 + Math.random() * 70;
    starPositions.push(Math.cos(theta) * radius, y, Math.sin(theta) * radius);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(starPositions, 3));
  const stars = new THREE.Points(geometry, new THREE.PointsMaterial({ color: 0xffffff, size: 0.22, sizeAttenuation: false }));
  stars.name = "PixelStars";
  group.add(stars);

  // Pequenas galáxias estilizadas como nuvens de pontos pixelados.
  for (let g = 0; g < 4; g += 1) {
    const points = [];
    for (let n = 0; n < 90; n += 1) {
      const angle = Math.random() * Math.PI * 2;
      const radius = Math.random() * 4.5;
      points.push(Math.cos(angle) * radius, (Math.random() - 0.5) * 0.7, Math.sin(angle) * radius * 0.42);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
    const galaxy = new THREE.Points(geo, new THREE.PointsMaterial({ color: g % 2 ? 0x7770b8 : 0x8d91bb, size: 0.3, transparent: true, opacity: 0.55, sizeAttenuation: false }));
    galaxy.position.set((g - 1.5) * 24, 26 + g * 5, -52 - g * 3);
    group.add(galaxy);
  }
  world.layers.effects.add(group);

  const nova = new THREE.Mesh(new THREE.SphereGeometry(0.42, 6, 5), new THREE.MeshBasicMaterial({ color: 0xc477ff }));
  nova.name = "RandomPurpleSupernova";
  nova.visible = false;
  world.layers.effects.add(nova);
  const light = new THREE.PointLight(0xa94dff, 0, 150, 2.1);
  light.castShadow = true;
  light.shadow.mapSize.set(512, 512);
  light.shadow.camera.near = 0.5;
  light.shadow.camera.far = 150;
  light.shadow.bias = -0.0002;
  light.name = "SupernovaPurpleLight";
  world.layers.effects.add(light);
  spaceSkyState = { THREE, world, camera, group, nova, light, timer: 0, activeTime: 0, nextCheck: 20, active: false };
}
function updateSpaceSky(deltaTime) {
  const state = spaceSkyState;
  if (!state) return;
  state.timer += deltaTime;
  if (state.active) {
    state.activeTime += deltaTime;
    const fade = Math.min(1, state.activeTime / 0.45, (5 - state.activeTime) / 0.65);
    state.light.intensity = Math.max(0, fade) * 75;
    if (state.activeTime >= 5) {
      state.active = false;
      state.nova.visible = false;
      state.light.intensity = 0;
      state.nextCheck = state.timer + 20;
    }
  } else if (state.timer >= state.nextCheck) {
    state.nextCheck = state.timer + 20;
    if (Math.random() < 0.2) {
      const camera = state.camera;
      const azimuth = Math.random() * Math.PI * 2;
      const elevation = 0.25 + Math.random() * 0.9;
      const horizontal = Math.cos(elevation);
      const direction = new state.THREE.Vector3(
        Math.cos(azimuth) * horizontal,
        Math.sin(elevation),
        Math.sin(azimuth) * horizontal
      ).normalize();
      const position = camera.position.clone().add(direction.multiplyScalar(24 + Math.random() * 12));
      state.nova.position.copy(position);
      state.light.position.copy(position);
      state.nova.visible = true;
      state.active = true;
      state.activeTime = 0;
    }
  }
  state.group.position.copy(state.camera.position);
}

function applyWorldPixelShader(root) {
  root.traverse((object) => {
    if (!object.isMesh || !object.material) return;
    const materials = Array.isArray(object.material) ? object.material : [object.material];
    for (const mat of materials) {
      if (!mat.isMeshStandardMaterial && !mat.isMeshPhongMaterial && !mat.isMeshLambertMaterial) continue;
      if (mat.userData?.chessPixelShaderApplied) continue;
      mat.onBeforeCompile = (shader) => {
        shader.fragmentShader = shader.fragmentShader.replace(
          "#include <color_fragment>",
          `#include <color_fragment>
          diffuseColor.rgb = floor(diffuseColor.rgb * 5.0 + vec3(0.5)) / 5.0;
          diffuseColor.rgb *= vec3(1.025, 1.0, 0.94);`
        );
      };
      mat.customProgramCacheKey = () => "chess-rpg-pixel-shader-v1";
      mat.userData = { ...mat.userData, chessPixelShaderApplied: true };
      mat.needsUpdate = true;
    }
  });
}

async function createScene() {
  // Renderização em baixa resolução com ampliação por pixels: estética 3D pixel art.
  renderer = new THREE.WebGLRenderer({ antialias: false, alpha: false });
  renderer.setPixelRatio(0.5);
  renderer.setSize(viewport.clientWidth || window.innerWidth, viewport.clientHeight || window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.domElement.setAttribute("aria-label", "Visualização 3D pixel art do Chess RPG");
  renderer.domElement.style.imageRendering = "pixelated";
  viewport.replaceChildren(renderer.domElement);

  world = createWorld(THREE, {
    name: "Chess RPG — Reino do Xadrez",
    backgroundColor: 0x000000,
    worldSize: 100,
  });
  enterWorld(world);

  const mapResponse = await fetch(new URL("./assets/maps/kingdom-of-chess.json?v=rookAccessibleGate01", import.meta.url));
  if (!mapResponse.ok) throw new Error("Não foi possível carregar o mapa do Reino do Xadrez.");
  const mapData = await mapResponse.json();
  mapData.mapId = mapData.mapId ?? "kingdom-of-chess";
  board = createKingdomMap(THREE, world, mapData, { tileSize: 2, tileHeight: 0.16 });
  actMaps = new Map([[1, board]]);
  const playerStart = "k2";
  const companionStart = "j2";
  if (!board.isWalkable(playerStart) || !board.isWalkable(companionStart)) {
    throw new Error("As casas iniciais k2 e j2 precisam ser caminháveis.");
  }

  playerModel = createCharacterModel(THREE, "joker-pawn", "world");
  playerModel.name = "JokerPawnPlayer";
  playerModel.userData = { ...playerModel.userData, pieceId: "joker-pawn-player", characterId: "joker-pawn", pieceType: "JP", interactable: true, speechHeight: 2.4, coordinate: playerStart };
  playerModel.position.copy(board.getWorldPosition(playerStart));
  world.layers.pieces.add(playerModel);

  companionModel = createCharacterModel(THREE, "makemake", "world");
  companionModel.name = "MakemakeCompanion";
  companionModel.userData = { ...companionModel.userData, pieceId: "makemake", characterId: "makemake", pieceType: "M", interactable: true, speechHeight: 2.6, coordinate: companionStart };
  companionModel.position.copy(board.getWorldPosition(companionStart));
  world.layers.pieces.add(companionModel);

  worldPieces = { models: new Map(board.pieces.filter((piece) => piece.model).map((piece) => [piece.id, { model: piece.model }])) };
  explorationController = createWorldController({ moveSpeed: 4, runMultiplier: 1.7 });
  limitations = createWorldLimitations(THREE, { worldSize: 80 });
  tileOccupancy = createTileOccupancy(THREE, board);
  registerTileOccupant(tileOccupancy, "joker-pawn", playerModel.position);
  registerTileOccupant(tileOccupancy, "makemake", companionModel.position);
  for (const mapPiece of board.pieces) {
    if (mapPiece.model) registerTileOccupant(tileOccupancy, mapPiece.id, mapPiece.model.position);
  }
  ambientPieceMovement = createAmbientPieceMovement(board, tileOccupancy, {
    moveSpeed: 3.2,
    knightSpeed: 3.8,
    pawnJumpHeight: 0.32,
    knightJumpHeight: 1.35,
    playSound: (eventName, soundOptions) => audioEvents?.play(eventName, soundOptions),
    // Usa o mesmo roster que alimenta Q e os inventários, sem depender apenas
    // da flag visual userData.recruited em cada modelo.
    isAllied: (piece) => getPartyMembers().some((member) =>
      member.model === piece?.model ||
      member.id === piece?.model?.userData?.characterId ||
      member.id === piece?.model?.userData?.pieceId
    ),
  });
  companionFollower = createCompanionFollower(THREE, playerModel, companionModel, {
    board, tileOccupancy, actorId: "makemake", limitations, canOccupyPosition, getPartyMembers: () => getPartyMembers(),
    stepSpeed: explorationController.moveSpeed, jumpHeight: 0.42, smoothness: 5,
    getMovementSpeedMultiplier: () => getCharacterMovementMultiplier("makemake"),
  });
  jokerFollower = createCompanionFollower(THREE, companionModel, playerModel, {
    board, tileOccupancy, actorId: "joker-pawn", limitations, canOccupyPosition, getPartyMembers: () => getPartyMembers(),
    stepSpeed: explorationController.moveSpeed, jumpHeight: 0.42, smoothness: 5,
    getMovementSpeedMultiplier: () => getCharacterMovementMultiplier("joker-pawn-player"),
  });
  activeCharacterModel = playerModel;
  controllingMakemake = false;
  characterInventories = createCharacterInventories({
    "joker-pawn": 2,
    makemake: 3,
  });
  itemCatalog = ensureCoreItemDefinitions(createItemCatalog());

  cameraController = createWorldCamera(THREE, {
    aspect: (viewport.clientWidth || window.innerWidth) / (viewport.clientHeight || window.innerHeight),
    position: { x: playerModel.position.x + 1, y: playerModel.position.y + 8, z: playerModel.position.z + 12 },
    target: { x: playerModel.position.x, y: playerModel.position.y + 1, z: playerModel.position.z },
  });
  const orbitControls = new OrbitControls(cameraController.camera, renderer.domElement);
  orbitControls.enableDamping = true;
  orbitControls.dampingFactor = 0.075;
  orbitControls.enablePan = false;
  orbitControls.enableZoom = true;
  orbitControls.enableRotate = true;
  orbitControls.minDistance = 3;
  orbitControls.maxDistance = 16;
  orbitControls.maxPolarAngle = Math.PI * 0.495;
  // Left click remains exclusively for piece interactions.
  // Right-drag rotates the camera around Joker Pawn; wheel controls zoom.
  orbitControls.mouseButtons.LEFT = null;
  orbitControls.mouseButtons.RIGHT = THREE.MOUSE.ROTATE;
  orbitControls.mouseButtons.MIDDLE = THREE.MOUSE.DOLLY;
  orbitControls.target.copy(playerModel.position).add(new THREE.Vector3(0, 1, 0));
  orbitControls.update();
  cameraController.controls = orbitControls;
  setCameraFollowTarget(cameraController, playerModel);

  worldStatusDisplay = createWorldStatusDisplay({ THREE, root: app, camera: cameraController.camera, renderer, initialGCC: 0 });
  setWorldStatusBandoControllerHandler(worldStatusDisplay, handleBandoControllerAssignment);
  setWorldStatusBandoRenameHandler(worldStatusDisplay, (characterId) => {
    if (characterId === "joker-pawn" || characterId === "makemake") return false;
    const currentName = getPartyMemberDisplayName(characterId);
    const nextName = app.ownerDocument.defaultView?.prompt?.("Novo nome da peça (máximo 24 caracteres):", currentName);
    if (nextName === null || nextName === undefined) return false;
    const normalized = String(nextName).trim().replace(/\s+/g, " ");
    if (!normalized || [...normalized].length > 24) {
      showLootNotification("O nome precisa ter entre 1 e 24 caracteres.", "warning");
      return false;
    }
    const key = (value) => String(value).toLocaleLowerCase("pt-BR");
    const duplicate = getPartyMembers().some((member) =>
      member.id !== characterId && key(getPartyMemberDisplayName(member.id)) === key(normalized)
    );
    if (duplicate) {
      showLootNotification("Já existe uma peça no Bando com esse nome. Escolha outro!", "warning");
      return false;
    }
    const member = getPartyMembers().find((entry) => entry.id === characterId);
    if (!member) return false;
    if (characterId === "black-pawn-a") blackPawnStoryState.displayName = normalized;
    else if (characterId === "black-bishop-a") blackBishopStoryState.displayName = normalized;
    else if (characterId === "black-pawn-b") {
      blackBishopStoryState.pawnBName = normalized;
      blackPawnBStoryState.displayName = normalized;
    } else if (characterId === "black-horse-a" || characterId === "black-horse-b") {
      blackHorseStoryState[characterId].displayName = normalized;
    }
    member.model.name = normalized;
    member.model.userData.displayName = normalized;
    renameWorldPieceStatus(worldStatusDisplay, characterId, normalized);
    refreshGlobalGCC();
    refreshWorldStatusCharacterPanel(worldStatusDisplay);
    showLootNotification("Nome atualizado para " + normalized + "!", "success");
    return true;
  });
  registerWorldPieceStatus(worldStatusDisplay, { id: "joker-pawn-player", object: playerModel, name: "Joker Pawn", type: "JP" });
  registerWorldPieceStatus(worldStatusDisplay, { id: "makemake", object: companionModel, name: "Makemake", type: "M" });
  setWorldStatusActiveCharacter(worldStatusDisplay, "joker-pawn-player");
  setWorldStatusSlotUpgradeHandler(worldStatusDisplay, {
    getInventory: (statusId) => getInventorySnapshot(
      characterInventories,
      statusId === "joker-pawn-player" ? "joker-pawn" : statusId
    ),
    onUpgradeSlots: (statusId) => upgradeWorldPieceInventorySlots(
      worldStatusDisplay,
      statusId,
      characterInventories
    ),
  });
  setWorldStatusDropItemHandler(worldStatusDisplay, (statusId, itemId, quantity, slotIndex) => {
    const characterId = statusId === "joker-pawn-player" ? "joker-pawn" : statusId;
    const inventory = getInventorySnapshot(characterInventories, characterId);
    dropDialogCharacterId = characterId;
    const opened = dropItemDialog?.open(
      inventory.slots,
      (id) => getItemDefinition(itemCatalog, id),
      slotIndex
    );
    return {
      pending: Boolean(opened),
      message: opened
        ? "Escolha quantas unidades de " + getItemDefinition(itemCatalog, itemId).name + " deseja descartar."
        : "Não foi possível abrir o seletor de descarte.",
    };
  });
  setWorldStatusMovementUpgradeHandler(worldStatusDisplay, {
    getMovementStats: (statusId) => ({
      strength: getWorldPieceStatus(worldStatusDisplay, statusId).strength,
      weight: getInventoryWeight(characterInventories, statusId === "joker-pawn-player" ? "joker-pawn" : statusId, itemCatalog),
    }),
    onUpgradeStrength: (statusId) => upgradeWorldPieceStrength(worldStatusDisplay, statusId),
  });
  setWorldStatusStackUpgradeHandler(worldStatusDisplay, {
    getItemCatalog: () => getItemCatalogSnapshot(itemCatalog),
    onUpgradeItemStack: (statusId, itemId) => upgradeWorldPieceItemStack(
      worldStatusDisplay,
      statusId,
      itemId,
      characterInventories,
      itemCatalog
    ),
  });
  setWorldStatusTimeContributionHandler(worldStatusDisplay, {
    onUpgradeTimeContribution: (statusId) =>
      upgradeWorldPieceTimeContribution(worldStatusDisplay, statusId),
  });
  speechBubbles = createWorldSpeechBubbles({
    THREE, root: app, camera: cameraController.camera, renderer,
    onBubbleVisibilityChange: (id, visible) => setWorldPieceBubbleVisible(worldStatusDisplay, id, visible),
    onCharacter: (character, speaker) => {
      const partyId = resolvePartyCharacterIdBySpeaker(speaker);
      const voiceSpeaker = ({
        "joker-pawn": "Joker Pawn",
        makemake: "Makemake",
        "black-pawn-a": "Peão Preto",
        "black-pawn-b": "Peão Preto",
        "black-bishop-a": "Bispo",
        "black-horse-a": "Cavalo",
        "black-horse-b": "Cavalo",
      })[partyId] ?? speaker;
      audioEvents?.playVoice(voiceSpeaker, character);
    },
  });
  applyWorldPixelShader(world.scene);
  createSpaceSky(THREE, world, cameraController.camera);
  chestLootSystem = createChestLootSystem({
    THREE,
    board,
    getActiveCharacter: () => activeCharacterModel,
    getActiveCharacterId: () => getActiveCharacterId(),
    getCharacterModel: (characterId) => ({
      "joker-pawn": playerModel,
      "makemake": companionModel,
      "black-pawn-a": blackPawnModel,
      "black-bishop-a": blackBishopModel,
      "black-pawn-b": blackPawnBModel,
      "black-horse-a": blackHorseAModel,
      "black-horse-b": blackHorseBModel,
    })[characterId] ?? null,
    inventories: characterInventories,
    catalog: itemCatalog,
    getItemDefinition: (itemId) => getItemDefinition(itemCatalog, itemId),
    notify: showLootNotification,
    refreshCurrency: refreshGlobalGCC,
  });
  actTwoMechanismSystem = createActTwoMechanismSystem({
    board,
    inventories: characterInventories,
    catalog: itemCatalog,
    getActiveCharacterId: () => getActiveCharacterId(),
    getActiveCharacter: () => activeCharacterModel,
    notify: showLootNotification,
    playSound: (eventName) => audioEvents?.play(eventName),
  });
  refreshGlobalGCC();
  worldInteractions = createWorldInteractionSystem({
    THREE,
    element: renderer.domElement,
    camera: cameraController.camera,
    player: playerModel,
    tileSize: board.tileSize,
    getInteractables: () => [
      ...board.pieces
        .filter((piece) => piece.allegiance !== "player" &&
          piece.model?.userData?.recruited !== true)
        .map((piece) => piece.model)
        .filter(Boolean),
      ...getChestLootInteractables(chestLootSystem).filter(isObjectVisibleInHierarchy),
      ...getActTwoMechanismInteractables(actTwoMechanismSystem).filter(isObjectVisibleInHierarchy),
    ],
    onInteract: ({ target, context, text, actor }) => {
      if (interfaceUI?.dialogs?.session) return;
      // Qualquer peça recrutada pertence ao Bando: não recebe interação de NPC.
      if (target.userData?.recruited === true ||
          getPartyMembers().some((member) => member.model === target)) return;
      // Makemake é um companheiro: suas falas acontecem espontaneamente,
      // nunca por clique direto do jogador.
      if (target.userData?.characterId === "makemake" || target.userData?.pieceId === "makemake") return;
      if (blackPawnArenaView) return;
      const mechanismInteraction = interactWithActTwoMechanism(actTwoMechanismSystem, target, actor);
      if (mechanismInteraction.handled) {
        refreshWorldStatusCharacterPanel(worldStatusDisplay);
        refreshGlobalGCC();
        if (mechanismInteraction.success) saveCurrentCampaign(interfaceUI?.notifications);
        const finalDoor = ACT_FINAL_DOOR_COORDINATES[phaseProgression.act];
        if (
          target.userData?.coordinate === finalDoor &&
          (mechanismInteraction.opened || board.getCell(finalDoor)?.decor === "gateOpen")
        ) {
          scheduleNextActTransition();
        }
        return;
      }
      const lootInteraction = interactWithChestLoot(chestLootSystem, target, actor);
      if (lootInteraction.handled) {
        refreshWorldStatusCharacterPanel(worldStatusDisplay);
        const finalDoor = ACT_FINAL_DOOR_COORDINATES[phaseProgression.act];
        if (
          target.userData?.coordinate === finalDoor &&
          (lootInteraction.opened || board.getCell(finalDoor)?.decor === "gateOpen")
        ) {
          scheduleNextActTransition();
        }
        return lootInteraction;
      }

      // A coordenada muda quando uma peça patrulha. A identidade persistente
      // (pieceId) é a fonte de verdade para interações dos Cavalos.
      const targetCoordinate = String(target.userData?.coordinate ?? "");
      const targetPieceId = String(target.userData?.pieceId ?? "");
      if (phaseProgression.act === 2) {
        const actTwoDefinition = getActTwoBattleDefinitionForCoordinate(targetCoordinate, targetPieceId);
        if (actTwoDefinition) {
          const progress = actTwoBattleProgress.get(actTwoDefinition.id);
          if (progress) {
            const originalCoordinate = actTwoDefinition.mapPieces[0]?.coordinate;
            const recruitKey = originalCoordinate === "|8" ? "whiteBishop" : "whiteRook";
            if (progress.result === "checkmate" && progress.recruitable &&
                !actTwoRecruitmentState[recruitKey].recruited) {
              actTwoRecruitmentPendingCoordinate = originalCoordinate;
              actTwoRecruitmentChoice = null;
              const recruitSpeaker = target.userData?.pieceType === "B" ? "Bispo Branco" : "Torre Branca";
              startNearbyWorldDialogue(target, {
                id: `act-two-recruit-${originalCoordinate}`,
                startId: "recruit-offer",
                nodes: [
                  {
                    id: "recruit-offer", speaker: recruitSpeaker,
                    text: "Você venceu por xeque-mate. Não tenho mais motivos para lutar. Posso entrar para o seu Bando?",
                    lookAt: "Joker Pawn",
                    choices: [
                      { id: "accept", label: "Joker Pawn: Pode vir conosco.", nextId: "recruit-accepted", lookAt: recruitSpeaker },
                      { id: "decline", label: "Joker Pawn: Ainda não. Fique por aqui.", nextId: "recruit-declined", lookAt: recruitSpeaker },
                    ],
                  },
                  { id: "recruit-accepted", speaker: "Makemake", text: "Então está decidido. Agora somos um grupo maior.", lookAt: "Joker Pawn" },
                  { id: "recruit-declined", speaker: recruitSpeaker, text: "Entendo. Continuarei esperando.", lookAt: "Joker Pawn" },
                ],
              });
            } else {
              showWorldSpeechBubble(speechBubbles, {
                id: `act-two-${actTwoDefinition.id}`,
                speaker: target.userData?.pieceType === "R" ? "Torre" :
                  target.userData?.pieceType === "B" ? "Bispo" :
                    target.userData?.pieceType === "N" ? "Cavalo" : "Peão",
                text: progress.result === "checkmate" ? "Você conseguiu me colocar em xeque-mate..." : "...",
                object: target,
              });
            }
          } else {
            startActTwoBattle(actTwoDefinition.id);
          }
          return;
        }
      }
      // A Torre Preta Chefe é a peça imóvel ao lado da montanha, em w3.
      const isBlackRookChief = targetPieceId === "map-piece-w3" ||
        (targetCoordinate === "w3" && target.userData?.pieceType === "R" && target.userData?.color === "black");
      if (isBlackRookChief) {
        const controlledCoordinate = String(actor?.userData?.coordinate ?? activeCharacterModel?.userData?.coordinate ?? "");
        const targetParts = parseKingdomCoordinate("w3", board.mapData.rows);
        const actorParts = controlledCoordinate ? parseKingdomCoordinate(controlledCoordinate, board.mapData.rows) : null;
        const isAdjacent = Boolean(actorParts && targetParts &&
          Math.max(
            Math.abs(actorParts.column - targetParts.column),
            Math.abs(actorParts.row - targetParts.row)
          ) === 1);
        if (!isAdjacent) return;
        dialogueNpcSpeakerModel = target;
        if (blackRookChiefStoryState.battleCompleted || blackRookChiefStoryState.defeated) {
          showWorldSpeechBubble(speechBubbles, {
            id: "black-rook-chief-w3", speaker: "Torre Preta Chefe",
            text: blackRookChiefStoryState.defeated ? "..." : "Vocês conseguiram passar...",
            object: target,
          });
        } else {
          blackRookChiefStoryState.lastNodeId = null;
          startNearbyWorldDialogue(target, getBlackRookChiefDialogue(blackRookChiefStoryState));
        }
        return;
      }

      const isBlackHorseA = targetPieceId === "map-piece-f20" ||
        (targetCoordinate === "f20" && target.userData?.pieceType === "N" && target.userData?.color === "black");
      const isBlackHorseB = targetPieceId === "map-piece-i23" ||
        (targetCoordinate === "i23" && target.userData?.pieceType === "N" && target.userData?.color === "black");
      if (isBlackHorseA || isBlackHorseB) {
        const horseId = isBlackHorseA ? "black-horse-a" : "black-horse-b";
        dialogueNpcSpeakerModel = target;
        const foodId = BLACK_HORSE_CONFIG[horseId].foodId;
        const foodQuantity = countInventoryItem(
          characterInventories, getActiveCharacterId(), foodId
        );
        startNearbyWorldDialogue(target, getBlackHorseDialogue(horseId, blackHorseStoryState, foodQuantity));
        return;
      }

      const isWhitePawnGuard = target.userData?.pieceType === "P" && target.userData?.color === "white";
      if (isWhitePawnGuard) {
        if (targetCoordinate === "b10") {
          dialogueNpcSpeakerModel = target;
          const hasGoldRock = getPartyCharacterIds().some((characterId) =>
            countInventoryItem(characterInventories, characterId, "massive-gold-rock") >= 1
          );
          startNearbyWorldDialogue(target, hasGoldRock
            ? getWhitePawnGoldRockDialogue()
            : getWhitePawnChiefDialogue());
        } else {
          showWorldSpeechBubble(speechBubbles, {
            id: `white-pawn-guard-${targetCoordinate}`,
            speaker: "Peão Branco",
            text: getWhitePawnSilentReaction(),
            object: target,
          });
        }
        return;
      }

      const isBlackRookANpc = targetPieceId === "map-piece-~7" ||
        (target.userData?.coordinate === "~7" &&
          target.userData?.pieceType === "R" && target.userData?.color === "black");
      if (isBlackRookANpc) {
        dialogueNpcSpeakerModel = target;
        const bothRecruited = areBothBlackHorsesRecruited(blackHorseStoryState);
        const bothDefeated = areBothBlackHorsesDefeated(blackHorseStoryState);
        if (!blackHorseStoryState.towerReleased && (bothRecruited || bothDefeated)) {
          dialogueNpcSpeakerModel = target;
          const outcome = bothDefeated ? "defeated" : "recruited";
          startNearbyWorldDialogue(target, getBlackRookDepartureDialogue(outcome));
          return;
        }
        showWorldSpeechBubble(speechBubbles, {
          id: "black-rook-a",
          speaker: "Torre Preta A",
          text: blackHorseStoryState.towerReleased ? "..." : text,
          object: target,
        });
        return;
      }

      const isBlackBishopNpc = (
        target.userData.pieceId === `map-piece-${BLACK_BISHOP_COORDINATE}` ||
        target.userData.coordinate === BLACK_BISHOP_COORDINATE
      ) && target.userData.pieceType === "B" && target.userData.color === "black";
      if (isBlackBishopNpc) {
        dialogueNpcSpeakerModel = target;
        hideWorldSpeechBubble(speechBubbles, "black-bishop-x9");
        const interaction = getBlackBishopInteraction(blackBishopStoryState, context.distanceBand, {
          blackPawnRecruited: blackPawnStoryState.recruited,
          includePawnB: !blackPawnBStoryState.defeated,
        });
        if (interaction.type === "silent") {
          showWorldSpeechBubble(speechBubbles, {
            id: "black-bishop-x9",
            speaker: "Bispo Preto",
            text: "...",
            object: target,
          });
          return;
        }
        if ((interaction.type === "dialogue" || interaction.type === "recruitment") && interfaceUI?.dialogs) {
          startNearbyWorldDialogue(target, interaction.dialogue);
          return;
        }
        if (interaction.type === "battle") {
          blackBishopStoryState.battlePending = true;
          startBlackBishopBattle();
          return;
        }
        return;
      }

      const isBlackPawnNpc = (
        target.userData.pieceId === `map-piece-${BLACK_PAWN_COORDINATE}` ||
        target.userData.coordinate === BLACK_PAWN_COORDINATE
      ) && target.userData.pieceType === "P"
        && target.userData.color === "black";
      if (isBlackPawnNpc) {
        dialogueNpcSpeakerModel = target;
        hideWorldSpeechBubble(speechBubbles, "black-pawn-r14");
        const interaction = getBlackPawnInteraction(blackPawnStoryState, context.distanceBand);
        if (interaction.type === "silent") {
          showWorldSpeechBubble(speechBubbles, {
            id: "black-pawn-r14",
            speaker: "Peão Preto",
            text: "...",
            object: target,
          });
          return;
        }
        if (interaction.type === "dialogue" && interfaceUI?.dialogs) {
          startNearbyWorldDialogue(target, interaction.dialogue);
          return;
        }
        if (interaction.type === "battle") {
          blackPawnStoryState.battlePending = true;
          startBlackPawnBattle();
          return;
        }
        return;
      }
      const isBlackPawnBNpc = (
        target.userData.pieceId === "map-piece-y10" ||
        target.userData.coordinate === "y10"
      ) && target.userData.pieceType === "P" && target.userData.color === "black";
      if (isBlackPawnBNpc) {
        const interaction = getBlackPawnBInteraction(blackPawnBStoryState, context.distanceBand);
        if (interaction.type === "dialogue" && interfaceUI?.dialogs) {
          startNearbyWorldDialogue(target, interaction.dialogue);
        } else if (interaction.type === "silent") {
          showWorldSpeechBubble(speechBubbles, {
            id: "black-pawn-y10", speaker: "Peão Preto B", text: "...", object: target,
          });
        }
        return;
      }
      const id = target.userData.pieceId ?? target.userData.characterId ?? target.uuid;
      showWorldSpeechBubble(speechBubbles, {
        id,
        speaker: id === "makemake" ? "Makemake" : target.userData.coordinate === "~7" ? "Torre Preta A" : target.userData.characterId ?? "Peça",
        text,
        object: target,
      });
    },
  });

  // O listener acompanha a câmera; os efeitos de situação são sintetizados
  // em JavaScript e passam pela saída de áudio do Three.js.
  audioSystem = createAudioSystem(THREE, cameraController.camera);
  audioEvents = createGameAudioEvents(audioSystem, { volume: 0.24 });
  for (const map of actMaps.values()) map.setAudioEventHandler?.((eventName) => audioEvents?.play(eventName));
  getGameSettings();
}


function createInterface() {
  initializeGame();
  letterbox = createLetterbox(app);

  // Em celulares, permite recolher a HUD para liberar a visão do cenário.
  const mobileUiToggle = document.createElement("button");
  mobileUiToggle.id = "mobile-ui-toggle";
  mobileUiToggle.type = "button";
  mobileUiToggle.textContent = "☰ UI";
  mobileUiToggle.setAttribute("aria-label", "Ocultar interface do jogo");
  mobileUiToggle.setAttribute("aria-pressed", "false");
  mobileUiToggle.addEventListener("click", () => {
    const collapsed = app.classList.toggle("mobile-ui-collapsed");
    mobileUiToggle.textContent = collapsed ? "＋ UI" : "☰ UI";
    mobileUiToggle.setAttribute("aria-pressed", String(collapsed));
    mobileUiToggle.setAttribute(
      "aria-label",
      collapsed ? "Mostrar interface do jogo" : "Ocultar interface do jogo"
    );
    if (collapsed) {
      document.getElementById("chess-rpg-character-panel")?.setAttribute("hidden", "");
      document.getElementById("chess-rpg-inventory-panel")?.setAttribute("hidden", "");
    }
  });
  app.appendChild(mobileUiToggle);
  const gamepadHint = document.createElement("div");
  gamepadHint.id = "chess-rpg-gamepad-hint";
  gamepadHint.textContent = "B: PEÇAS";
  gamepadHint.hidden = true;
  app.appendChild(gamepadHint);

  const dialogs = createDialogSystem({
    root: app,
    autoAdvance: true,
    speechPauseMs: 2000,
    typingIntervalMs: 34,
    onCharacter: (character, speaker) => {
      audioEvents?.playVoice(speaker, character);
    },
    onNode: (node, dialogueId) => {
      if (dialogueId === "white-pawn-gang-chest-guards" || dialogueId === "white-pawn-gold-rock-challenge" || dialogueId === "white-pawn-gold-exchange") whitePawnDialogueLastNodeId = node.id;
      if (dialogueId === "black-horse-a-dialogue" || dialogueId === "black-horse-b-dialogue") {
        blackHorseStoryState.lastNodeId = node.id;
      }
      if (dialogueId === "black-rook-chief-confrontation") {
        blackRookChiefStoryState.lastNodeId = node.id;
      }
      if (dialogueId === "black-rook-a-departure") {
        blackHorseStoryState.towerLastNodeId = node.id;
      }
      clearWorldInput(explorationController);
      if (explorationSession) {
        explorationSession.pendingMove = null;
        explorationSession.moveQueue = [];
      }
      setWorldControlsEnabled(explorationController, false);
      if (ambientBanterBubbleId && speechBubbles) {
        hideWorldSpeechBubble(speechBubbles, ambientBanterBubbleId);
        ambientBanterBubbleId = null;
      }
      const inferredTension = /ameaç|matar|bater|destruir|problema|grosseir|surra|grrr|vou ver|ódio|vingança|miserável|covarde/i.test(node.text)
        || dialogueId === "black-pawn-final-confrontation";
      const explicitTension = node.tension;
      const tensionLevel = explicitTension === false ? 0
        : typeof explicitTension === "number" ? Math.max(0, Math.min(1, explicitTension))
        : explicitTension && typeof explicitTension === "object"
          ? Math.max(0, Math.min(1, Number(explicitTension.level ?? explicitTension.intensity ?? 0.65)))
          : explicitTension === true ? 0.65
          : inferredTension ? 0.65 : 0;
      dialogueTensionLevel = tensionLevel;
      if (tensionLevel > 0) letterbox?.setTension(tensionLevel);
      else letterbox?.clearTension();

      const cinematicCamera = cameraController?.camera;
      if (cinematicCamera?.isPerspectiveCamera) {
        if (cinematicOriginalFov === null) cinematicOriginalFov = cinematicCamera.fov;
        cinematicCamera.fov = tensionLevel > 0
          ? Math.max(28, cinematicOriginalFov - (2 + tensionLevel * 5))
          : cinematicOriginalFov;
        cinematicCamera.updateProjectionMatrix();
      }
      if (cinematicCameraTimer !== null) {
        globalThis.clearTimeout(cinematicCameraTimer);
        cinematicCameraTimer = null;
      }
      audioEvents?.play("dialogue");
      noteBlackPawnDialogueNode(blackPawnStoryState, node, dialogueId);
      if (dialogueId === "black-horse-a-dialogue" || dialogueId === "black-horse-b-dialogue") {
        blackHorseStoryState.lastNodeId = node.id;
      }
      if (
        dialogueId === "black-bishop-a-greeting" ||
        dialogueId === "black-bishop-recruitment"
      ) {
        noteBlackBishopDialogueNode(blackBishopStoryState, node);
      }

      stopWhitePawnLaughterSequence();
      if (activeNarrativeBubbleId && speechBubbles) {
        hideWorldSpeechBubble(speechBubbles, activeNarrativeBubbleId);
      }
      applyCurrentPartyNamesToDialogue(node);
      const speakerName = String(node.speaker ?? "").trim().toLocaleLowerCase("pt-BR");
      const speakerId = node.partyMemberId ?? resolvePartyCharacterIdBySpeaker(node.speaker);
      const partySpeakerModel = node.partyMemberId
        ? getPartyMembers().find((member) => member.id === node.partyMemberId)?.model ?? null
        : null;
      const activeDialogueSession = interfaceUI?.dialogs?.session;
      const storedNode = activeDialogueSession?.nodes?.get(node.id);
      if (activeDialogueSession && storedNode?.nextId && !node.choices?.length && !node.input) {
        storedNode.nextId = appendPartyInterjections(activeDialogueSession,node.speaker,node.id,storedNode.nextId);
      }
      const whitePawnSpeakerCoordinates = {
        "peão branco chefe": "b10", "peão branco c9": "c9", "peão branco a8": "a8",
        "peão branco b7": "b7", "peão branco c7": "c7", "peão branco a7": "a7",
        "peão branco a9": "a9", "peão branco b8": "b8",
        "peão branco a6": "a6", "peão branco c6": "c6", "peão branco d6": "d6",
        "peões brancos": "b10",
      };
      const whitePawnCoordinate = whitePawnSpeakerCoordinates[speakerName];
      const whitePawnSpeakerModel = whitePawnCoordinate
        ? board?.pieces?.find((piece) =>
            String(piece.coordinate ?? "").toLowerCase() === whitePawnCoordinate
          )?.model
          ?? board?.pieces?.find((piece) =>
            String(piece.model?.userData?.coordinate ?? "").toLowerCase() === whitePawnCoordinate
          )?.model
          ?? (whitePawnCoordinate === "b10" ? dialogueNpcSpeakerModel : null)
        : null;
      const speakerModel = partySpeakerModel ?? (speakerId === "joker-pawn" ? playerModel
        : speakerId === "makemake" ? companionModel
        : speakerId === "black-bishop-a"
          ? blackBishopModel ?? findMapPieceForRecruitment(BLACK_BISHOP_COORDINATE)?.model ?? dialogueNpcSpeakerModel
        : speakerId === "black-pawn-b"
          ? blackPawnBModel ?? findMapPieceForRecruitment("y10")?.model
        : speakerId === "black-horse-a" ? blackHorseAModel ?? dialogueNpcSpeakerModel
        : speakerId === "black-horse-b" ? blackHorseBModel ?? dialogueNpcSpeakerModel
        : speakerId === "black-pawn-a" ? dialogueNpcSpeakerModel ?? blackPawnModel
        : whitePawnSpeakerModel ?? dialogueNpcSpeakerModel ?? null);
      if (speakerModel) {
        const defaultDialogueTarget = speakerModel === activeCharacterModel
          ? (speakerModel === playerModel ? companionModel : playerModel)
          : activeCharacterModel;
        const lookTargetModel = node.partyInterjection
          ? dialogueNpcSpeakerModel
          : node.lookAt === null && !node._lookAtExplicit
            ? defaultDialogueTarget
            : resolveDialogueModelByName(node.lookAt);
        stagePartyForDialogue(speakerModel, lookTargetModel);
      }
      const letterCount = [...node.text].filter((character) => character.toLocaleLowerCase() !== character.toLocaleUpperCase()).length;
      const animationDurationMs = Number.isFinite(node.animationDurationMs)
        ? Math.max(150, node.animationDurationMs)
        : dialogueId === "black-pawn-b-interaction"
          ? 1100
          : Math.max(150, letterCount * 150);

      if (speechBubbles && speakerName === "peões brancos") {
        activeNarrativeBubbleId = null;
        startWhitePawnLaughterSequence();
      } else if (speechBubbles && speakerModel) {
        activeNarrativeBubbleId = ({
          "joker-pawn": "joker-pawn-player",
          makemake: "makemake",
          "black-bishop-a": "black-bishop-x9",
          "black-pawn-b": "black-pawn-y10",
          "black-pawn-a": "black-pawn-r14",
          "black-horse-a": "black-horse-f20",
          "black-horse-b": "black-horse-i23",
        })[speakerId] ?? (whitePawnCoordinate ? `white-pawn-${whitePawnCoordinate}` : "ambient-party-banter");
        showWorldSpeechBubble(speechBubbles, {
          id: activeNarrativeBubbleId,
          speaker: node.speaker,
          text: node.text,
          object: speakerModel,
          animationDurationMs,
          typingIntervalMs: 34,
          onCharacter: (character, speaker) => audioEvents?.playVoice(
            getPartyVoiceProfileName(speakerId) ?? speaker, character
          ),
          dismissible: false,
        });
      } else {
        activeNarrativeBubbleId = null;
      }
      return animationDurationMs;
    },
    onChoice: (choice, dialogueId) => {
      audioEvents?.play("menuClick");
      if (String(dialogueId ?? "").startsWith("act-two-recruit-")) {
        actTwoRecruitmentChoice = choice.id;
      }
      // A opção escolhida é a fala do protagonista, não apenas um rótulo de botão.
      if (choice.purchase) {
        purchaseBishopStock(choice);
        return 0;
      }
      if (choice.horseRecruit && !recruitBlackHorse(choice.horseRecruit)) {
        // Uma falha encerra esta tentativa; não volta à mesma pergunta com
        // uma opção de entrega obsoleta, evitando o loop de diálogo.
        choice.nextId = "no-food-end";
        choice.speech = "Ainda não consegui entregar os alimentos...";
      }
      const activeDialogueSession = interfaceUI?.dialogs?.session;
      const currentDialogueNode = activeDialogueSession?.nodes?.get(activeDialogueSession.currentNodeId);
      if (activeDialogueSession && currentDialogueNode?.choices?.length) {
        choice.nextId = appendPartyInterjections(
          activeDialogueSession,currentDialogueNode.speaker,
          currentDialogueNode.id + "-" + choice.id,choice.nextId
        );
      }
      const rawLabel = String(choice.label ?? "").trim();
      const separator = rawLabel.indexOf(":");
      if (!speechBubbles) return 0;
      // Ações são rótulos de interface, não falas. Só "speech" representa
      // o que o personagem efetivamente pronuncia ao executar a ação.
      if (choice.action && typeof choice.speech !== "string") return 0;
      const speakerLabel = choice.action
        ? choice.speaker ?? "Joker Pawn"
        : separator >= 0 ? rawLabel.slice(0, separator).trim() : "";
      if (!speakerLabel) return 0;
      const quotedText = choice.action
        ? choice.speech
        : rawLabel.slice(separator + 1).trim();
      const spokenText = quotedText.replace(/^["“]/, "").replace(/["”]$/, "");
      if (!spokenText) return 0;
      const speakerName = speakerLabel.toLocaleLowerCase("pt-BR");
      const speakerId = resolvePartyCharacterIdBySpeaker(speakerLabel);
      if (!speakerId) return 0;
      const speakerModel = speakerId === "joker-pawn" ? playerModel
        : speakerId === "makemake" ? companionModel
        : speakerId === "black-bishop-a"
          ? blackBishopModel ?? dialogueNpcSpeakerModel
        : speakerId === "black-pawn-b"
          ? blackPawnBModel ?? dialogueNpcSpeakerModel
        : speakerId === "black-horse-a" ? blackHorseAModel ?? dialogueNpcSpeakerModel
        : speakerId === "black-horse-b" ? blackHorseBModel ?? dialogueNpcSpeakerModel
        : dialogueNpcSpeakerModel ?? blackPawnModel;
      if (!speakerModel) return 0;
      stagePartyForDialogue(speakerModel, resolveDialogueModelByName(choice.lookAt));
      if (activeNarrativeBubbleId) {
        hideWorldSpeechBubble(speechBubbles, activeNarrativeBubbleId);
      }
      const bubbleId = ({
        "joker-pawn": "joker-pawn-player",
        makemake: "makemake",
        "black-bishop-a": "black-bishop-x9",
        "black-pawn-b": "black-pawn-y10",
        "black-pawn-a": "black-pawn-r14",
        "black-horse-a": "black-horse-f20",
        "black-horse-b": "black-horse-i23",
      })[speakerId];
      activeNarrativeBubbleId = bubbleId;
      const letterCount = [...spokenText].filter((character) => character.trim().length > 0).length;
      const animationDurationMs = Math.max(150, letterCount * 150);
      showWorldSpeechBubble(speechBubbles, {
        id: bubbleId,
        speaker: speakerLabel,
        text: spokenText,
        object: speakerModel,
        animationDurationMs,
        typingIntervalMs: 34,
        onCharacter: (character, speaker) => audioEvents?.playVoice(
          getPartyVoiceProfileName(speakerId) ?? speaker, character
        ),
        dismissible: false,
      });
      return animationDurationMs + 420;
    },
    onInputSubmit: (value, dialogueId, nodeId) => {
      if (dialogueId === "white-pawn-gang-chest-guards" || dialogueId === "white-pawn-gold-rock-challenge") {
        const lastNodeId = whitePawnDialogueLastNodeId;
        whitePawnDialogueLastNodeId = null;
        if (dialogueId === "white-pawn-gold-rock-challenge" && lastNodeId === "gold-rock-battle-ready") {
          startWhitePawnGangBattle({ goldRockChallenge: true });
        } else if (dialogueId === "white-pawn-gang-chest-guards" && lastNodeId === "battle-ready") {
          startWhitePawnGangBattle();
        } else if (explorationSession?.status === "active" && getGameState().current === GAME_STATES.EXPLORATION) {
          setWorldControlsEnabled(explorationController, true);
        }
        return;
      }
      if (dialogueId === "black-pawn-recruitment-offer") {
        setBlackPawnPendingName(blackPawnStoryState, value);
      } else if (dialogueId === "black-bishop-recruitment") {
        if (nodeId === "bishop-name-entry") setBlackBishopPendingName(blackBishopStoryState, value);
        if (nodeId === "pawn-b-name-entry") setBlackPawnBPendingNameForBishop(blackBishopStoryState, value);
      }
    },
    onComplete: (dialogueId, result) => {
      stopWhitePawnLaughterSequence();
      if (String(dialogueId ?? "").startsWith("act-two-recruit-")) {
        const coordinate = actTwoRecruitmentPendingCoordinate;
        const choice = actTwoRecruitmentChoice;
        actTwoRecruitmentPendingCoordinate = null;
        actTwoRecruitmentChoice = null;
        if (result === "completed" && choice === "accept" && coordinate) {
          recruitActTwoMapPiece(coordinate);
        } else if (explorationSession?.status === "active" && getGameState().current === GAME_STATES.EXPLORATION) {
          setWorldControlsEnabled(explorationController, true);
        }
        restorePartyAfterDialogue();
        return;
      }
      if (dialogueId === "white-pawn-gold-exchange") {
        const lastNodeId = whitePawnDialogueLastNodeId;
        whitePawnDialogueLastNodeId = null;
        if (result === "completed" && lastNodeId === "exchange-final") acceptWhitePawnGoldExchange();
        else if (result === "completed" && lastNodeId === "exchange-declined-final") {
          whitePawnArmyState.declined = true;
          whitePawnArmyState.accepted = false;
        }
        restorePartyAfterDialogue();
        if (explorationSession?.status === "active" && getGameState().current === GAME_STATES.EXPLORATION) setWorldControlsEnabled(explorationController, true);
        return;
      }
      if (dialogueId === "white-pawn-gang-chest-guards" || dialogueId === "white-pawn-gold-rock-challenge") {
        const lastNodeId = whitePawnDialogueLastNodeId;
        whitePawnDialogueLastNodeId = null;
        const isGoldRockBattle = dialogueId === "white-pawn-gold-rock-challenge" && lastNodeId === "gold-rock-battle-ready";
        const isOriginalBattle = dialogueId === "white-pawn-gang-chest-guards" && lastNodeId === "battle-ready";
        if ((isGoldRockBattle || isOriginalBattle) && result === "completed") {
          globalThis.setTimeout(() => startWhitePawnGangBattle({ goldRockChallenge: isGoldRockBattle }), 180);
        } else if (explorationSession?.status === "active" && getGameState().current === GAME_STATES.EXPLORATION) {
          setWorldControlsEnabled(explorationController, true);
        }
      }
      if (dialogueId === "black-rook-chief-confrontation") {
        const lastNodeId = blackRookChiefStoryState.lastNodeId;
        blackRookChiefStoryState.lastNodeId = null;
        if (lastNodeId === "chief-threat" && result === "completed") {
          globalThis.setTimeout(() => startBlackRookChiefBattle(), 180);
        } else if (explorationSession?.status === "active" && getGameState().current === GAME_STATES.EXPLORATION) {
          setWorldControlsEnabled(explorationController, true);
        }
      }
      if (dialogueId === "black-horse-a-dialogue" || dialogueId === "black-horse-b-dialogue") {
        const lastNodeId = blackHorseStoryState.lastNodeId;
        blackHorseStoryState.lastNodeId = null;
        if (lastNodeId === "battle-ready" && result === "completed") {
          globalThis.setTimeout(() => startBlackHorsePairBattle(), 180);
        } else if (explorationSession?.status === "active" && getGameState().current === GAME_STATES.EXPLORATION) {
          setWorldControlsEnabled(explorationController, true);
        }
      }
      if (dialogueId === "black-rook-a-departure") {
        const lastNodeId = blackHorseStoryState.towerLastNodeId;
        blackHorseStoryState.towerLastNodeId = null;
        if (lastNodeId === "departure" && result === "completed" && !blackHorseStoryState.towerReleased) {
          blackHorseStoryState.towerReleased = true;
          blackHorseStoryState.towerOutcome = areBothBlackHorsesDefeated(blackHorseStoryState) ? "defeated" : "recruited";
          removeBlackRookFromWorld();
          const rock = spawnGroundItemAt(chestLootSystem, "~7", "massive-gold-rock", 1, null);
          if (rock) {
            showLootNotification("A Torre Preta saiu da passagem e deixou uma ROCHA MACIÇA DE OURO! Peso: 10.", "success");
          } else {
            showLootNotification("A Torre saiu, mas não foi possível posicionar a Rocha Maciça de Ouro na casa ~7.", "warning");
          }
        }
        if (explorationSession?.status === "active" && getGameState().current === GAME_STATES.EXPLORATION) {
          setWorldControlsEnabled(explorationController, true);
        }
      }
      restorePartyAfterDialogue();
      letterbox?.clearTension();
      if (cinematicOriginalFov !== null && cameraController?.camera?.isPerspectiveCamera && !blackPawnArenaView) {
        cameraController.camera.fov = cinematicOriginalFov;
        cameraController.camera.updateProjectionMatrix();
      }
      cinematicOriginalFov = null;
      if (activeNarrativeBubbleId && speechBubbles) {
        hideWorldSpeechBubble(speechBubbles, activeNarrativeBubbleId);
      }
      if (speechBubbles) {
        activeCollectiveBubbleIds.forEach((id) => hideWorldSpeechBubble(speechBubbles, id));
        activeCollectiveBubbleIds = [];
      }
      activeNarrativeBubbleId = null;
      if (cinematicCameraTimer !== null) {
        globalThis.clearTimeout(cinematicCameraTimer);
        cinematicCameraTimer = null;
      }
      if (cinematicOriginalFov !== null && cameraController?.camera?.isPerspectiveCamera && !blackPawnArenaView) {
        cameraController.camera.fov = cinematicOriginalFov;
        cameraController.camera.updateProjectionMatrix();
      }
      cinematicOriginalFov = null;
      if (dialogueId === "black-pawn-recruitment-offer") {
        const lastNodeId = blackPawnStoryState.lastNodeId;
        blackPawnStoryState.lastNodeId = null;
        if (lastNodeId === "recruit-accept-end") {
          recruitBlackPawn({ name: blackPawnStoryState.pendingName });
          blackPawnStoryState.pendingName = null;
        } else if (lastNodeId === "recruit-decline-end") {
          blackPawnStoryState.pendingName = null;
          blackPawnStoryState.recruitmentDeclined = true;
          showLootNotification("O Peão Preto continuará no Reino. Vocês poderão conversar sobre o convite novamente.", "info");
        }
        if (explorationSession?.status === "active" && getGameState().current === GAME_STATES.EXPLORATION) {
          setWorldControlsEnabled(explorationController, true);
        }
        return;
      }
      if (dialogueId === "black-bishop-recruitment") {
        const lastNodeId = blackBishopStoryState.lastNodeId;
        blackBishopStoryState.lastNodeId = null;
        if (lastNodeId === "bishop-recruitment-end") {
          recruitBlackBishopAndPawnB({
            bishopName: blackBishopStoryState.pendingName,
            pawnBName: blackBishopStoryState.pendingPawnBName,
          });
          blackBishopStoryState.pendingName = "";
          blackBishopStoryState.pendingPawnBName = "";
        } else if (lastNodeId === "bishop-recruit-declined") {
          showLootNotification("O Bispo e o Peão Preto B continuarão no Reino.", "info");
        }
        if (explorationSession?.status === "active" && getGameState().current === GAME_STATES.EXPLORATION) {
          setWorldControlsEnabled(explorationController, true);
        }
        return;
      }
      if (dialogueId === "black-bishop-a-greeting") {
        if (result === "completed" || result === "closed" || result === "dismissed") {
          blackBishopStoryState.salesOpened = true;
        }
        const bishopOutcome = completeBlackBishopDialogue(blackBishopStoryState, dialogueId, result);
        if (bishopOutcome.released) {
          const bishopPiece = board?.pieces?.find((piece) =>
            piece.coordinate === BLACK_BISHOP_COORDINATE ||
            piece.model?.userData?.pieceId === `map-piece-${BLACK_BISHOP_COORDINATE}`
          );
          if (bishopPiece?.model) {
            bishopPiece.model.userData.ambientMovementEnabled = true;
            bishopPiece.model.userData.coordinate = bishopPiece.coordinate;
          }
          showLootNotification("O Bispo Preto foi libertado e agora pode se mover pelas diagonais!", "success");
        }
        if (bishopOutcome.startBattle) {
          startBlackBishopBattle();
        }
        if (explorationSession?.status === "active" && getGameState().current === GAME_STATES.EXPLORATION) {
          setWorldControlsEnabled(explorationController, true);
        }
        return;
      }
      const outcome = completeBlackPawnDialogue(blackPawnStoryState, dialogueId, result);
      if (outcome.startBattle) {
        startBlackPawnBattle();
      } else if (explorationSession?.status === "active" && getGameState().current === GAME_STATES.EXPLORATION) {
        setWorldControlsEnabled(explorationController, true);
      }
    },
  });
  const notifications = createNotificationSystem({ root: app, maxVisible: 4 });
  dropItemDialog = createDropItemDialog({
    root: app,
    onConfirm: ({ itemId, quantity, slotIndex }) => {
      try {
        const characterId = dropDialogCharacterId ?? getActiveCharacterId();
        const result = dropInventoryItem(chestLootSystem, characterId, itemId, quantity, slotIndex);
        refreshWorldStatusCharacterPanel(worldStatusDisplay);
        return result?.removed > 0 ? result : false;
      } catch (error) {
        showLootNotification(error.message, "warning");
        return false;
      }
    },
    onClose: () => {
      dropDialogCharacterId = null;
    },
  });
  const menus = createMenuSystem({
    root: app,
    onMenuSound: () => audioEvents?.play("menuClick"),
    getProgression: () => ({ ...phaseProgression }),
    getSettings: () => getGameSettings(),
    onOpenSettings: () => {},
    onSettingsChange: (settings) => applyGameSettings(settings),
    onSaveCampaign: () => saveCurrentCampaign(notifications),
    onLoadCampaign: () => loadCurrentCampaign(notifications),
    onStartAct: (act) => {
      try {
        globalThis.sessionStorage?.setItem("chessRPG:developmentStartAct", String(act));
        if (typeof globalThis.location?.reload === "function") {
          globalThis.location.reload();
          return;
        }
      } catch {
        // Se o armazenamento da sessão estiver indisponível, inicia sem recarregar.
      }
      setGameState(GAME_STATES.EXPLORATION);
      activateActMap(act, { showIntro: true }).then(() => {
        showLootNotification(`Modo de desenvolvimento: Ato ${act} iniciado diretamente.`, "success");
      }).catch((error) => {
        setGameState(GAME_STATES.MAIN_MENU);
        showLootNotification(`Não foi possível iniciar o Ato ${act}: ${error.message}`, "error");
      });
    },
  });
  if (worldStatusDisplay) {
    worldStatusDisplay.onOpenMenu = () => openPauseMenu(menus);
  }

  return { menus, dialogs, notifications };
}

function recruitWhitePawnArmy({ silent = false, restoring = false } = {}) {
  if (!board || !characterInventories || !worldStatusDisplay) return false;
  if (whitePawnArmyModels.length === 10) return true;
  const mapPieces = whitePawnArmyCoordinates.map((coordinate) => ({
    coordinate, mapPiece: findMapPieceForRecruitment(coordinate),
  }));
  const missing = mapPieces.find(({ mapPiece }) => !mapPiece?.model);
  if (missing) {
    if (!silent) showLootNotification(`Não foi possível localizar o Peão Branco em ${missing.coordinate}.`, "warning");
    return false;
  }
  const models = [];
  for (let index = 0; index < mapPieces.length; index += 1) {
    const { coordinate, mapPiece } = mapPieces[index];
    const id = `white-pawn-army-${index + 1}`;
    const displayName = whitePawnArmyState.displayNames[index] ?? `Peão Branco ${index + 1}`;
    const model = mapPiece.model;
    stopAmbientMovementForPiece(ambientPieceMovement, mapPiece.id);
    unregisterTileOccupant(tileOccupancy, mapPiece.id);
    unregisterTileOccupant(tileOccupancy, `map-piece-${coordinate}`);
    const parsedCoordinate = parseKingdomCoordinate(coordinate, board.mapData.rows);
    if (parsedCoordinate) {
      const cellIndex = parsedCoordinate.row * board.mapData.cols + parsedCoordinate.column;
      if (board.mapData.cells[cellIndex]?.piece) board.mapData.cells[cellIndex].piece = null;
    }
    mapPiece.id = id;
    mapPiece.allegiance = "player";
    registerTileOccupant(tileOccupancy, id, model.position);
    model.name = displayName;
    model.userData = { ...model.userData, pieceId: id, characterId: id, characterKey: displayName,
      displayName, pieceType: "P", interactable: false, recruited: true,
      ambientMovementEnabled: false, speechHeight: 2.4 };
    registerWorldPieceStatus(worldStatusDisplay, { id, object: model, name: displayName, type: "P", totalXP: 0 });
    ensureCharacterInventory(characterInventories, id, 2);
    const follower = createCompanionFollower(THREE,
      index === 0 ? (activeCharacterModel ?? playerModel) : models[index - 1], model, {
        board, tileOccupancy, actorId: id, limitations, canOccupyPosition, getPartyMembers: () => getPartyMembers(),
        stepSpeed: explorationController.moveSpeed, jumpHeight: 0.42, smoothness: 5,
        getMovementSpeedMultiplier: () => getCharacterMovementMultiplier(id),
      });
    models.push(model);
    whitePawnArmyFollowers[index] = follower;
  }
  whitePawnArmyModels.splice(0, whitePawnArmyModels.length, ...models);
  whitePawnArmyState.recruited = true;
  whitePawnArmyState.accepted = true;
  const chief = findMapPieceForRecruitment("b10");
  if (chief?.model) {
    chief.model.visible = false;
    chief.model.parent?.remove(chief.model);
    chief.model = null;
    unregisterTileOccupant(tileOccupancy, chief.id);
    unregisterTileOccupant(tileOccupancy, "map-piece-b10");
  }
  whitePawnGangCleared = true;
  if (chestLootSystem) chestLootSystem.guardiansCleared = true;
  configurePartyFollowers();
  refreshGlobalGCC();
  refreshWorldStatusCharacterPanel(worldStatusDisplay);
  if (!silent) showLootNotification("A troca foi concluída! Dez Peões Brancos entraram para o Bando e agora seguem em formação.", "success");
  return true;
}

function acceptWhitePawnGoldExchange() {
  if (whitePawnArmyState.accepted) return true;
  const holder = getPartyCharacterIds().find((id) =>
    countInventoryItem(characterInventories, id, "massive-gold-rock") > 0
  );
  if (!holder) {
    showLootNotification("A Rocha Maciça de Ouro não está mais no inventário do Bando.", "warning");
    return false;
  }
  removeInventoryItem(characterInventories, holder, itemCatalog, "massive-gold-rock", 1);
  whitePawnArmyState.displayNames = whitePawnArmyCoordinates.map((_, index) =>
    whitePawnArmyState.displayNames[index] ?? `Peão Branco ${index + 1}`
  );
  if (!recruitWhitePawnArmy()) {
    addInventoryItem(characterInventories, holder, itemCatalog, "massive-gold-rock", 1);
    return false;
  }
  whitePawnArmyState.accepted = true;
  whitePawnArmyState.declined = false;
  refreshGlobalGCC();
  return true;
}

function removeWhitePawnGangFromWorld() {
  const coordinates = ["b10", "a9", "c9", "a8", "b8", "a7", "b7", "c7", "a6", "c6", "d6"];
  for (const coordinate of coordinates) {
    const piece = board?.pieces?.find((entry) => entry.coordinate === coordinate);
    // Os dez peões recrutados continuam no mundo: a limpeza da gangue
    // remove apenas os guardas que ainda pertencem ao grupo inimigo.
    const isRecruitedArmyMember = whitePawnArmyState.recruited &&
      /^white-pawn-army-\\d+$/.test(piece?.id ?? "");
    if (isRecruitedArmyMember) continue;
    if (piece?.model) {
      piece.model.visible = false;
      piece.model.parent?.remove(piece.model);
      piece.model = null;
    }
    if (piece) {
      const parsed = parseKingdomCoordinate(coordinate, board.mapData.rows);
      if (parsed) {
        const index = parsed.row * board.mapData.cols + parsed.column;
        if (board.mapData.cells[index]?.piece) board.mapData.cells[index].piece = null;
      }
      if (piece.id) unregisterTileOccupant(tileOccupancy, piece.id);
    }
    unregisterTileOccupant(tileOccupancy, `map-piece-${coordinate}`);
  }
  whitePawnGangCleared = true;
  if (chestLootSystem) chestLootSystem.guardiansCleared = true;
}

async function closeWorldForBattleTransition() {
  if (battleTransitionPending) return false;
  battleTransitionPending = true;
  try {
    // Aguarda as barras e o blackout terminarem enquanto o mundo normal
    // ainda está visível. A troca de câmera/cenário só ocorre depois.
    await letterbox?.closeAndWait(650);
    // Balões HTML do World não pertencem à arena: remove todos antes de trocar o cenário.
    if (speechBubbles) clearWorldSpeechBubbles(speechBubbles);
    activeNarrativeBubbleId = null;
    activeCollectiveBubbleIds = [];
    ambientBanterBubbleId = null;
    return true;
  } finally {
    battleTransitionPending = false;
  }
}

function captureBattleCameraControls(controls) {
  if (!controls) return null;
  return {
    enabled: controls.enabled,
    enablePan: controls.enablePan,
    enableRotate: controls.enableRotate,
    enableZoom: controls.enableZoom,
    minDistance: controls.minDistance,
    maxDistance: controls.maxDistance,
    minPolarAngle: controls.minPolarAngle,
    maxPolarAngle: controls.maxPolarAngle,
    screenSpacePanning: controls.screenSpacePanning,
    mouseButtons: { ...controls.mouseButtons },
  };
}

function configureBattleCameraControls(controls) {
  if (!controls) return false;
  controls.enabled = true;
  controls.enablePan = true;
  controls.enableRotate = true;
  controls.enableZoom = true;
  controls.minDistance = 3;
  controls.maxDistance = 90;
  controls.minPolarAngle = 0.035;
  controls.maxPolarAngle = Math.PI - 0.035;
  controls.screenSpacePanning = true;
  // Clique esquerdo continua selecionando peças; direito gira; meio desloca.
  controls.mouseButtons.LEFT = null;
  controls.mouseButtons.RIGHT = THREE.MOUSE.ROTATE;
  controls.mouseButtons.MIDDLE = THREE.MOUSE.PAN;
  controls.update();
  return true;
}

function restoreBattleCameraControls(controls, savedSettings, fallbackEnabled, savedTarget) {
  if (!controls) return false;
  if (savedSettings) {
    controls.enablePan = savedSettings.enablePan;
    controls.enableRotate = savedSettings.enableRotate;
    controls.enableZoom = savedSettings.enableZoom;
    controls.minDistance = savedSettings.minDistance;
    controls.maxDistance = savedSettings.maxDistance;
    controls.minPolarAngle = savedSettings.minPolarAngle;
    controls.maxPolarAngle = savedSettings.maxPolarAngle;
    controls.screenSpacePanning = savedSettings.screenSpacePanning;
    if (savedSettings.mouseButtons) Object.assign(controls.mouseButtons, savedSettings.mouseButtons);
    controls.enabled = savedSettings.enabled;
  } else {
    controls.enabled = fallbackEnabled;
  }
  if (savedTarget) controls.target.copy(savedTarget);
  controls.update();
  return true;
}

function removeActTwoEnemyFromWorld(coordinate) {
  const mapPiece = findMapPieceForRecruitment(coordinate);
  if (mapPiece?.model) {
    mapPiece.model.visible = false;
    mapPiece.model.userData.interactable = false;
    mapPiece.model.userData.defeated = true;
    mapPiece.model.parent?.remove(mapPiece.model);
    mapPiece.model = null;
  }
  if (mapPiece) mapPiece.defeated = true;
  const parsed = parseKingdomCoordinate(coordinate, board?.mapData?.rows ?? 24);
  if (parsed && board?.mapData?.cells) {
    const index = parsed.row * board.mapData.cols + parsed.column;
    if (board.mapData.cells[index]?.piece) board.mapData.cells[index].piece = null;
  }
  if (mapPiece?.id) unregisterTileOccupant(tileOccupancy, mapPiece.id);
  unregisterTileOccupant(tileOccupancy, `map-piece-${coordinate}`);
}

async function startActTwoBattle(arenaId) {
  if (phaseProgression.act !== 2 || actTwoBattleProgress.has(arenaId) ||
      blackPawnArenaView || !world || !cameraController || !renderer || !board?.mapData) return false;
  const definition = getActTwoBattleDefinition(arenaId);
  if (!definition) return false;
  battleVictoryPresentationPending = false;
  const camera = cameraController.camera;
  const controls = cameraController.controls;
  blackPawnBattleRestoreState = {
    worldVisible: world.root.visible,
    background: world.scene.background?.clone?.() ?? world.scene.background,
    cameraPosition: camera.position.clone(),
    cameraQuaternion: camera.quaternion.clone(),
    cameraFov: camera.fov,
    cameraUp: camera.up.clone(),
    controlsEnabled: controls?.enabled ?? false,
    controlsTarget: controls?.target?.clone?.() ?? new THREE.Vector3(),
    cameraControls: captureBattleCameraControls(controls),
    playerPosition: playerModel.position.clone(),
    companionPosition: companionModel.position.clone(),
  };
  clearWorldInput(explorationController);
  setWorldControlsEnabled(explorationController, false);
  if (!await closeWorldForBattleTransition()) return false;
  setGameState(GAME_STATES.BATTLE);
  setWorldStatusBattleMode(worldStatusDisplay, true);
  world.root.visible = false;
  world.scene.background = new THREE.Color(0x000000);
  if (controls) controls.enabled = false;

  activeBattleKind = "act-two";
  activeActTwoBattleId = arenaId;
  const makemakeProgress = getWorldPieceStatus(worldStatusDisplay, "makemake");
  blackPawnBattleState = createActTwoBattle({
    arenaId,
    mapData: board.mapData,
    makemakeAura: {
      maximum: makemakeProgress.auraMaximum ?? 10,
      level: makemakeProgress.auraMaximumLevel ?? 0,
      mastery: makemakeProgress.masteryPoints ?? 0,
    },
  });
  blackPawnBattleState = addPartyAlliesToBattle(blackPawnBattleState);
  const columns = blackPawnBattleState.board.size.columns;
  const rows = blackPawnBattleState.board.size.rows;
  const extent = Math.max(columns, rows);
  camera.up.set(0, 1, 0);
  camera.position.set(0, Math.max(12, extent * 1.35), Math.max(15, extent * 1.7));
  camera.fov = 43;
  camera.lookAt(0, 0, 0);
  if (controls?.target) {
    controls.target.set(0, 0, 0);
    controls.update();
  }
  camera.updateProjectionMatrix();
  configureBattleCameraControls(controls);

  const finishIfNeeded = () => {
    const result = blackPawnBattleState?.result;
    if (!result || result === "active") return;
    blackPawnArenaView?.afterAnimations(() => {
      if (blackPawnArenaView && activeBattleKind === "act-two" &&
          activeActTwoBattleId === arenaId && blackPawnBattleState?.result === result) {
        finishActTwoBattle(result);
      }
    });
  };
  const runEnemyTurn = () => {
    if (!blackPawnArenaView || activeBattleKind !== "act-two" ||
        activeActTwoBattleId !== arenaId || blackPawnBattleState?.result !== "active" ||
        blackPawnBattleState.turn !== "black") return;
    try {
      const move = chooseActTwoBotMove(blackPawnBattleState);
      blackPawnBattleState = move
        ? playActTwoBattleMove(blackPawnBattleState, move.pieceId, move.destination)
        : skipActTwoBattleTurn(blackPawnBattleState, "no-legal-moves");
      blackPawnArenaView.update(blackPawnBattleState, getActTwoBattleTimer(blackPawnBattleState));
      finishIfNeeded();
    } catch (error) {
      recoverBattleEnemyTurn(error, getActTwoBattleTimer);
    }
  };
  const queueEnemyTurn = () => blackPawnArenaView?.afterAnimations(runEnemyTurn);

  blackPawnArenaView = createBlackPawnArenaView(THREE, {
    onAudioEvent: (eventName, soundOptions) => audioEvents?.play(eventName, soundOptions),
    scene: world.scene, camera, renderer, viewport,
    title: definition.title,
    enemyTurnLabel: definition.enemyLabel,
    battleCharacters: [
      { id: "joker-pawn-battle", characterId: "joker-pawn" },
      { id: "makemake-battle", characterId: "makemake" },
      ...definition.mapPieces.map((piece) => ({
        id: `act-two-enemy-${piece.coordinate}`,
        characterId: piece.type === "knight" ? "horse" : piece.type,
        primaryColor: piece.color === "black" ? 0x181818 : 0xe9e5dc,
        accentColor: piece.color === "black" ? 0x050505 : 0xb8b0a2,
      })),
    ],
    tipsLines: [
      "1. Esta arena reproduz somente o recorte indicado do mapa do Ato 2.",
      "2. Construções, portões e elementos bloqueadores continuam ocupando suas casas; os espaços vazios fora do recorte não fazem parte do tabuleiro.",
      definition.recruitable
        ? "3. Para vencer e poder recrutar esta peça, consiga xeque-mate nela. Capturá-la elimina a possibilidade de recrutamento."
        : "3. Para vencer, elimine todas as peças adversárias. Estas peças não podem ser recrutadas.",
      "4. Joker Pawn, Makemake e os aliados recrutados participam juntos.",
      "Você tem 3 minutos. Se o tempo acabar, a batalha termina e será possível tentar novamente.",
      "Câmera: botão direito + arrastar = girar; botão do meio + arrastar = mover; roda = zoom.",
    ],
    getBattle: () => blackPawnBattleState,
    getLegalMoves: (battle, pieceId) => getActTwoBattleLegalMoves(battle, pieceId),
    onTipsDismiss: () => {
      if (!blackPawnBattleState?.metadata) return;
      const now = globalThis.performance?.now?.() ?? Date.now();
      const durationSeconds = blackPawnBattleState.metadata.durationSeconds ?? 180;
      blackPawnBattleState.metadata.timerStartedAt = now;
      blackPawnBattleState.metadata.timerDeadline = now + durationSeconds * 1000;
      blackPawnArenaView?.update(blackPawnBattleState, getActTwoBattleTimer(blackPawnBattleState, now));
    },
    onMove: (pieceId, destination) => {
      try {
        blackPawnBattleState = playActTwoBattleMove(blackPawnBattleState, pieceId, destination);
        awardBattleCaptureRewards(blackPawnBattleState);
        blackPawnArenaView?.update(blackPawnBattleState, getActTwoBattleTimer(blackPawnBattleState));
        finishIfNeeded();
        if (blackPawnBattleState.result === "active" && blackPawnBattleState.turn === "black") queueEnemyTurn();
      } catch (error) {
        showLootNotification(error.message, "warning");
      }
    },
    onAbility: (abilityId, params) => {
      try {
        blackPawnBattleState = playActTwoMakemakeAbility(blackPawnBattleState, abilityId, params);
        awardBattleCaptureRewards(blackPawnBattleState);
        blackPawnArenaView?.update(blackPawnBattleState, getActTwoBattleTimer(blackPawnBattleState));
        finishIfNeeded();
        if (blackPawnBattleState.result === "active" && blackPawnBattleState.turn === "black") queueEnemyTurn();
      } catch (error) {
        showLootNotification(error.message, "warning");
      }
    },
  });
  blackPawnArenaView.update(blackPawnBattleState, getActTwoBattleTimer(blackPawnBattleState));
  letterbox?.openAfter(950);
  return true;
}

function finishActTwoBattle(result) {
  if (!blackPawnArenaView || !blackPawnBattleRestoreState || activeBattleKind !== "act-two") return;
  const arenaId = activeActTwoBattleId;
  const definition = getActTwoBattleDefinition(arenaId);
  if (result === "timeout") {
    blackPawnArenaView.showTimeoutPresentation("O tempo acabou... As peças adversárias continuam no mapa.", {
      onRestart: () => finishActTwoBattle("timeout-restart"),
      onExit: () => finishActTwoBattle("timeout-exit"),
    });
    return;
  }
  if (result === "defeat") {
    blackPawnArenaView.showDefeatPresentation("Sua jogada deixou Joker Pawn ou Makemake em ameaça.", {
      onRestart: () => finishActTwoBattle("defeat-restart"),
      onExit: () => finishActTwoBattle("defeat-exit"),
    });
    return;
  }
  const restart = result === "timeout-restart" || result === "defeat-restart";
  const exiting = result === "timeout-exit" || result === "defeat-exit";
  const victory = result === "checkmate" || result === "elimination";
  if (victory && !battleVictoryPresentationPending) {
    battleVictoryPresentationPending = true;
    blackPawnArenaView.showVictoryPresentation(
      result === "checkmate"
        ? "VITÓRIA! XEQUE-MATE CONCLUÍDO!\nA peça adversária se rendeu."
        : definition?.recruitable
          ? "A PEÇA RECRUTÁVEL FOI CAPTURADA.\nEla não poderá entrar no Bando."
          : "VITÓRIA! TODAS AS PEÇAS ADVERSÁRIAS FORAM ELIMINADAS!",
      4
    );
    globalThis.setTimeout(() => finishActTwoBattle(result), 4000);
    return;
  }
  if (victory && definition) {
    actTwoBattleProgress.set(arenaId, {
      result,
      recruitable: Boolean(definition.recruitable && result === "checkmate"),
      mapCoordinates: definition.mapPieces.map((piece) => piece.coordinate),
    });
    if (result === "elimination") {
      for (const coordinate of definition.mapPieces.map((piece) => piece.coordinate)) {
        removeActTwoEnemyFromWorld(coordinate);
      }
    } else if (result === "checkmate") {
      const coordinate = definition.mapPieces[0]?.coordinate;
      const mapPiece = findMapPieceForRecruitment(coordinate);
      if (mapPiece?.model) {
        mapPiece.model.userData.checkmated = true;
        mapPiece.model.userData.interactable = true;
        freezeAmbientMovementForPiece(ambientPieceMovement, mapPiece.id);
      }
      if (mapPiece) mapPiece.checkmated = true;
    }
  }

  letterbox?.close();
  blackPawnArenaView.snapToBattleState(blackPawnBattleState);
  blackPawnArenaView.destroy();
  blackPawnArenaView = null;
  blackPawnBattleState = null;
  activeBattleKind = "pawn";
  activeActTwoBattleId = null;
  const saved = blackPawnBattleRestoreState;
  blackPawnBattleRestoreState = null;
  playerModel.position.copy(saved.playerPosition);
  companionModel.position.copy(saved.companionPosition);
  world.root.visible = saved.worldVisible;
  world.scene.background = saved.background;
  const restoredCamera = cameraController.camera;
  restoredCamera.position.copy(saved.cameraPosition);
  restoredCamera.quaternion.copy(saved.cameraQuaternion);
  restoredCamera.up.copy(saved.cameraUp);
  if (Number.isFinite(saved.cameraFov) && restoredCamera.isPerspectiveCamera) restoredCamera.fov = saved.cameraFov;
  restoredCamera.updateProjectionMatrix();
  restoreBattleCameraControls(
    cameraController.controls, saved.cameraControls, saved.controlsEnabled, saved.controlsTarget
  );
  setCameraFollowTarget(cameraController, activeCharacterModel);
  setGameState(GAME_STATES.EXPLORATION);
  setWorldStatusBattleMode(worldStatusDisplay, false);
  setWorldControlsEnabled(explorationController, false);
  if (victory) {
    showLootNotification(
      result === "checkmate"
        ? "Xeque-mate! A peça está rendida; o recrutamento será tratado na próxima etapa."
        : definition?.recruitable
          ? "A peça recrutável foi capturada e não poderá entrar no Bando."
          : "Vitória! As peças adversárias foram removidas do mapa.",
      "success"
    );
  } else if (restart) {
    showLootNotification("Nova tentativa iniciada.", "info");
  } else if (exiting) {
    showLootNotification("Você saiu da batalha. As peças adversárias continuam no mapa.", "info");
  }
  if (victory) saveCurrentCampaign(interfaceUI?.notifications);
  letterbox?.openAfter(1000).then(() => {
    if (restart) startActTwoBattle(arenaId);
    else if (explorationSession?.status === "active" && !getGameState().isPaused) {
      setWorldControlsEnabled(explorationController, true);
    }
  });
}

async function startWhitePawnGangBattle({ goldRockChallenge = false } = {}) {
  battleVictoryPresentationPending = false;
  if (blackPawnArenaView || !world || !cameraController || !renderer || whitePawnGangCleared) return false;
  const camera = cameraController.camera;
  const controls = cameraController.controls;
  blackPawnBattleRestoreState = {
    worldVisible: world.root.visible,
    background: world.scene.background?.clone?.() ?? world.scene.background,
    cameraPosition: camera.position.clone(),
    cameraQuaternion: camera.quaternion.clone(),
    cameraFov: camera.fov,
    cameraUp: camera.up.clone(),
    controlsEnabled: controls?.enabled ?? false,
    controlsTarget: controls?.target?.clone?.() ?? new THREE.Vector3(),
    cameraControls: captureBattleCameraControls(controls),
    playerPosition: playerModel.position.clone(),
    companionPosition: companionModel.position.clone(),
  };

  clearWorldInput(explorationController);
  setWorldControlsEnabled(explorationController, false);
  if (!await closeWorldForBattleTransition()) return false;
  setGameState(GAME_STATES.BATTLE);
  setWorldStatusBattleMode(worldStatusDisplay, true);
  world.root.visible = false;
  world.scene.background = new THREE.Color(0x000000);
  if (controls) controls.enabled = false;
  camera.up.set(0, 1, 0);
  camera.position.set(0, 17.5, -19.5);
  camera.fov = 43;
  camera.lookAt(0, 0, 0);
  if (controls?.target) {
    controls.target.set(0, 0, 0);
    controls.update();
  }
  camera.updateProjectionMatrix();
  configureBattleCameraControls(controls);

  activeBattleKind = goldRockChallenge ? "white-pawns-gold-rock" : "white-pawns";
  const makemakeProgress = getWorldPieceStatus(worldStatusDisplay, "makemake");
  blackPawnBattleState = createWhitePawnGangBattle({
    goldRockChallenge,
    makemakeAura: {
      maximum: makemakeProgress.auraMaximum ?? 10,
      level: makemakeProgress.auraMaximumLevel ?? 0,
      mastery: makemakeProgress.masteryPoints ?? 0,
    },
  });
  blackPawnBattleState = addPartyAlliesToBattle(blackPawnBattleState);
  const finishIfNeeded = () => {
    const result = blackPawnBattleState?.result;
    if (!result || result === "active") return;
    blackPawnArenaView?.afterAnimations(() => {
      if (blackPawnArenaView && blackPawnBattleState?.result === result) finishWhitePawnGangBattle(result);
    });
  };
  const runEnemyTurn = () => {
    if (!blackPawnArenaView || !activeBattleKind.startsWith("white-pawns") ||
        blackPawnBattleState?.result !== "active" || blackPawnBattleState.turn !== "black") return;
    try {
      const move = chooseWhitePawnGangBotMove(blackPawnBattleState);
      if (!move) {
        blackPawnBattleState = skipWhitePawnGangBattleTurn(blackPawnBattleState, "no-legal-moves");
      } else {
        blackPawnBattleState = playWhitePawnGangBattleMove(blackPawnBattleState, move.pieceId, move.destination);
      }
      blackPawnArenaView.update(blackPawnBattleState, getWhitePawnGangBattleTimer(blackPawnBattleState));
      finishIfNeeded();
    } catch (error) {
      recoverBattleEnemyTurn(error, getWhitePawnGangBattleTimer);
    }
  };
  const queueEnemyTurn = () => blackPawnArenaView?.afterAnimations(runEnemyTurn);

  blackPawnArenaView = createBlackPawnArenaView(THREE, {
    onAudioEvent: (eventName, soundOptions) => audioEvents?.play(eventName, soundOptions),
    scene: world.scene, camera, renderer, viewport,
    title: goldRockChallenge ? "DESAFIO DA ROCHA MACIÇA DE OURO" : "CONFRONTO: OS 11 PEÕES BRANCOS",
    enemyTurnLabel: "Gangue dos Peões Brancos",
    battleCharacters: [
      { id: "joker-pawn-battle", characterId: "joker-pawn" },
      { id: "makemake-battle", characterId: "makemake" },
      ...["b10", "a9", "c9", "a8", "b8", "a7", "b7", "c7", "a6", "c6", "d6"].map((coordinate) => ({
        id: `white-pawn-guard-${coordinate}`, characterId: "pawn",
        primaryColor: 0xe9e5dc, accentColor: 0xb8b0a2,
      })),
    ],
    tipsLines: [
      "1. O tabuleiro representa a região A6 até F12 do mapa original.",
      goldRockChallenge
        ? "2. Dê xeque-mate em dez peões brancos diferentes. Cada peão só conta uma vez."
        : "2. Elimine os onze peões brancos para vencer. Não existe xeque-mate nem recrutamento.",
      "3. Casas com construções e água são obstáculos intransponíveis.",
      "4. As construções ocupam F6, F7, F8 e B9; a água ocupa F9 e F10.",
      "5. Joker Pawn e Makemake jogam juntos. Os peões brancos respondem em equipe.",
      "Você tem 3 minutos. Se o tempo acabar, o confronto termina em empate.",
      "Câmera: botão direito + arrastar = girar; botão do meio + arrastar = mover; roda = zoom.",
    ],
    getBattle: () => blackPawnBattleState,
    getLegalMoves: (battle, pieceId) => getWhitePawnGangBattleLegalMoves(battle, pieceId),
    onTipsDismiss: () => {
      if (!blackPawnBattleState?.metadata) return;
      const now = globalThis.performance?.now?.() ?? Date.now();
      blackPawnBattleState.metadata.timerStartedAt = now;
      blackPawnBattleState.metadata.timerDeadline = now + 180_000;
      blackPawnArenaView?.update(blackPawnBattleState, getWhitePawnGangBattleTimer(blackPawnBattleState, now));
    },
    onMove: (pieceId, destination) => {
      try {
        blackPawnBattleState = playWhitePawnGangBattleMove(blackPawnBattleState, pieceId, destination);
        if (!goldRockChallenge) awardBattleCaptureRewards(blackPawnBattleState);
        blackPawnArenaView?.update(blackPawnBattleState, getWhitePawnGangBattleTimer(blackPawnBattleState));
        finishIfNeeded();
        if (blackPawnBattleState.result === "active" && blackPawnBattleState.turn === "black") queueEnemyTurn();
      } catch (error) { showLootNotification(error.message, "warning"); }
    },
    onAbility: (abilityId, params) => {
      try {
        blackPawnBattleState = playWhitePawnGangMakemakeAbility(blackPawnBattleState, abilityId, params);
        if (!goldRockChallenge) awardBattleCaptureRewards(blackPawnBattleState);
        blackPawnArenaView?.update(blackPawnBattleState, getWhitePawnGangBattleTimer(blackPawnBattleState));
        finishIfNeeded();
        if (blackPawnBattleState.result === "active" && blackPawnBattleState.turn === "black") queueEnemyTurn();
      } catch (error) { showLootNotification(error.message, "warning"); }
    },
  });
  blackPawnArenaView.update(blackPawnBattleState, getWhitePawnGangBattleTimer(blackPawnBattleState));
  letterbox?.openAfter(950);
  return true;
}

function finishBattleAfterAnimations(finishHandler) {
  const battleView = blackPawnArenaView;
  const battleState = blackPawnBattleState;
  const result = battleState?.result;
  if (!battleView || !result || result === "active" || typeof finishHandler !== "function") return;
  battleView.afterAnimations(() => {
    if (blackPawnArenaView === battleView &&
        blackPawnBattleState === battleState &&
        battleState.result === result) finishHandler(result);
  });
}

function finishWhitePawnGangBattle(result) {
  if (!blackPawnArenaView || !blackPawnBattleRestoreState || !activeBattleKind.startsWith("white-pawns")) return;
  if (result === "timeout") {
    blackPawnArenaView.showTimeoutPresentation("O tempo acabou... Os onze guardas continuam protegendo o baú.", {
      onRestart: () => finishWhitePawnGangBattle("timeout-restart"),
      onExit: () => finishWhitePawnGangBattle("timeout-exit"),
    });
    return;
  }
  if (result === "defeat") {
    blackPawnArenaView.showDefeatPresentation(
      "Sua jogada deixou Joker Pawn ou Makemake em ameaça. A batalha foi interrompida.",
      {
        onRestart: () => finishWhitePawnGangBattle("defeat-restart"),
        onExit: () => finishWhitePawnGangBattle("defeat-exit"),
      }
    );
    return;
  }
  const defeatRestart = result === "defeat-restart";
  const defeatExit = result === "defeat-exit";
  const timeoutRestart = result === "timeout-restart";
  const timeoutExit = result === "timeout-exit";
  const goldRockChallenge = activeBattleKind === "white-pawns-gold-rock";
  const startGoldExchange = goldRockChallenge && result === "gold-rock-checkmate";
  const victory = goldRockChallenge ? result === "gold-rock-checkmate" : result === "elimination";
  if (victory && !battleVictoryPresentationPending) {
    battleVictoryPresentationPending = true;
    blackPawnArenaView.showVictoryPresentation(
      goldRockChallenge
        ? "VITÓRIA! DEZ PEÕES RECEBERAM XEQUE-MATE!\nA Rocha Maciça de Ouro continua com vocês!"
        : "VITÓRIA! OS 11 PEÕES BRANCOS FORAM ELIMINADOS!\nO caminho até o baú está livre!",
      5
    );
    globalThis.setTimeout(() => finishWhitePawnGangBattle(result), 5000);
    return;
  }
  letterbox?.close();
  if (result === "elimination" && !goldRockChallenge) removeWhitePawnGangFromWorld();
  blackPawnArenaView.snapToBattleState(blackPawnBattleState);
  blackPawnArenaView.destroy();
  blackPawnArenaView = null;
  blackPawnBattleState = null;
  activeBattleKind = "pawn";
  const saved = blackPawnBattleRestoreState;
  blackPawnBattleRestoreState = null;
  playerModel.position.copy(saved.playerPosition);
  companionModel.position.copy(saved.companionPosition);
  world.root.visible = saved.worldVisible;
  world.scene.background = saved.background;
  const restoredCamera = cameraController.camera;
  restoredCamera.position.copy(saved.cameraPosition);
  restoredCamera.quaternion.copy(saved.cameraQuaternion);
  restoredCamera.up.copy(saved.cameraUp);
  if (Number.isFinite(saved.cameraFov) && restoredCamera.isPerspectiveCamera) restoredCamera.fov = saved.cameraFov;
  restoredCamera.updateProjectionMatrix();
  restoreBattleCameraControls(
    cameraController.controls,
    saved.cameraControls,
    saved.controlsEnabled,
    saved.controlsTarget
  );
  setCameraFollowTarget(cameraController, activeCharacterModel);
  setGameState(GAME_STATES.EXPLORATION);
  setWorldStatusBattleMode(worldStatusDisplay, false);
  setWorldControlsEnabled(explorationController, false);
  if (result === "elimination" && !goldRockChallenge) {
    showLootNotification("Vitória! Os onze guardas foram derrotados. O baú B6 está livre!", "success");
  } else if (result === "gold-rock-checkmate") {
    showLootNotification("Vitória! Dez Peões Brancos receberam xeque-mate. A Rocha Maciça de Ouro permanece com o Bando.", "success");
  } else if (timeoutRestart) {
    showLootNotification("Nova tentativa iniciada.", "info");
  } else if (timeoutExit) {
    showLootNotification("Você saiu da batalha. Os guardas continuam no local.", "info");
  } else if (defeatExit) {
    showLootNotification("Você saiu da batalha. Os guardas continuam no local.", "info");
  } else if (defeatRestart) {
    showLootNotification("Nova tentativa iniciada.", "info");
  }
  letterbox?.openAfter(1000).then(() => {
    if (defeatRestart || timeoutRestart) startWhitePawnGangBattle({ goldRockChallenge });
    else if (startGoldExchange) {
      setWorldControlsEnabled(explorationController, false);
      startDialogue(interfaceUI.dialogs, getWhitePawnGoldExchangeDialogue());
    } else if (explorationSession?.status === "active" && !getGameState().isPaused) {
      setWorldControlsEnabled(explorationController, true);
    }
  });
}

async function startBlackPawnBattle() {
  battleVictoryPresentationPending = false;
  if (blackPawnArenaView || !world || !cameraController || !renderer) return false;

  // Cada nova tentativa começa limpa: um empate anterior não pode bloquear
  // a oferta de recrutamento caso a próxima batalha termine em xeque-mate.
  blackPawnStoryState.timedOut = false;
  blackPawnStoryState.battlePending = false;

  const camera = cameraController.camera;
  const controls = cameraController.controls;
  blackPawnBattleRestoreState = {
    worldVisible: world.root.visible,
    background: world.scene.background?.clone?.() ?? world.scene.background,
    cameraPosition: camera.position.clone(),
    cameraQuaternion: camera.quaternion.clone(),
    cameraFov: camera.fov,
    cameraUp: camera.up.clone(),
    controlsEnabled: controls?.enabled ?? false,
    controlsTarget: controls?.target?.clone?.() ?? new THREE.Vector3(),
    cameraControls: captureBattleCameraControls(controls),
    playerPosition: playerModel.position.clone(),
    companionPosition: companionModel.position.clone(),
  };

  clearWorldInput(explorationController);
  setWorldControlsEnabled(explorationController, false);
  if (!await closeWorldForBattleTransition()) return false;
  setGameState(GAME_STATES.BATTLE);
  setWorldStatusBattleMode(worldStatusDisplay, true);
  world.root.visible = false;
  world.scene.background = new THREE.Color(0x000000);
  if (controls) controls.enabled = false;

  camera.up.set(0, 1, 0);
  camera.position.set(0, 11.5, 14.5);
  camera.fov = 43;
  camera.lookAt(0, 0, 0);
  if (controls?.target) {
    controls.target.set(0, 0, 0);
    controls.update();
  }
  camera.updateProjectionMatrix();
  configureBattleCameraControls(controls);

  activeBattleKind = "pawn";
  const makemakeProgress = getWorldPieceStatus(worldStatusDisplay, "makemake");
  blackPawnBattleState = createBlackPawnBattle({ makemakeAura: {
    maximum: makemakeProgress.auraMaximum ?? 10,
    level: makemakeProgress.auraMaximumLevel ?? 0,
    mastery: makemakeProgress.masteryPoints ?? 0,
  } });
  blackPawnBattleState = addPartyAlliesToBattle(blackPawnBattleState);
  blackPawnArenaView = createBlackPawnArenaView(THREE, {
    onAudioEvent: (eventName, soundOptions) => audioEvents?.play(eventName, soundOptions),
    scene: world.scene,
    camera,
    renderer,
    viewport,
    tipsLines: [
      "1. A arena contém o Peão Preto A e seus aliados enfrentam apenas esse adversário.",
      "2. 1ª forma de vencer: consiga dois xeques-mates no Peão Preto A, sem capturá-lo. Complete a barra para concluir o desafio e poder recrutá-lo.",
      "3. 2ª forma de vencer: capture o Peão Preto A. Nesse caso, ele será eliminado e não poderá ser recrutado.",
      "4. Afogamento também vence imediatamente: deixe o Peão sem movimentos possíveis e sem estar ameaçado.",
      "Você tem 3 minutos. Se o tempo acabar, o confronto termina em empate.",
      "Câmera: botão direito + arrastar = girar; botão do meio + arrastar = mover; roda = zoom.",
    ],
    getBattle: () => blackPawnBattleState,
    getLegalMoves: (battle, pieceId) => getBlackPawnBattleLegalMoves(battle, pieceId),
    onTipsDismiss: () => {
      if (!blackPawnBattleState?.metadata) return;
      const now = globalThis.performance?.now?.() ?? Date.now();
      const durationSeconds = blackPawnBattleState.metadata.durationSeconds ?? 180;
      blackPawnBattleState.metadata.timerStartedAt = now;
      blackPawnBattleState.metadata.timerDeadline = now + durationSeconds * 1000;
      blackPawnArenaView?.update(blackPawnBattleState, getBlackPawnBattleTimer(blackPawnBattleState, now));
    },
    onMove: (pieceId, destination) => {
      try {
        blackPawnBattleState = playBlackPawnBattleMove(
          blackPawnBattleState,
          pieceId,
          destination
        );
        awardBattleCaptureRewards(blackPawnBattleState);

        const timer = getBlackPawnBattleTimer(blackPawnBattleState);
        blackPawnArenaView?.update(blackPawnBattleState, timer);

        if (blackPawnBattleState.result !== "active") {
          finishBattleAfterAnimations(finishBlackPawnBattle);
          return;
        }

        // O Peão Preto só responde depois que a animação da jogada do jogador termina.
        if (blackPawnBattleState.turn === "black") {
          blackPawnArenaView?.afterAnimations(() => {
            if (!blackPawnArenaView || blackPawnBattleState?.result !== "active" ||
                blackPawnBattleState.turn !== "black") return;
            try {
              const botDestination = chooseBlackPawnBotMove(blackPawnBattleState);
              if (!botDestination) {
                blackPawnBattleState = skipBattleTurn(blackPawnBattleState, "imprisonment");
                blackPawnArenaView.update(blackPawnBattleState, getBlackPawnBattleTimer(blackPawnBattleState));
                return;
              }
              blackPawnBattleState = playBlackPawnBattleMove(
                blackPawnBattleState,
                "black-pawn-r14",
                botDestination
              );
              blackPawnArenaView.update(
                blackPawnBattleState,
                getBlackPawnBattleTimer(blackPawnBattleState)
              );
              if (blackPawnBattleState.result !== "active") {
                finishBattleAfterAnimations(finishBlackPawnBattle);
              }
            } catch (error) {
              recoverBattleEnemyTurn(error, getBlackPawnBattleTimer);
            }
          });
        }
      } catch (error) {
        recoverBattleEnemyTurn(error, getBlackPawnBattleTimer);
      }
    },
    onAbility: (abilityId, params) => {
      try {
        blackPawnBattleState = playBlackPawnMakemakeAbility(blackPawnBattleState, abilityId, params);
        awardBattleCaptureRewards(blackPawnBattleState);
        blackPawnArenaView?.update(blackPawnBattleState, getBlackPawnBattleTimer(blackPawnBattleState));
        if (blackPawnBattleState.result !== "active") {
          finishBattleAfterAnimations(finishBlackPawnBattle);
          return;
        }
        if (blackPawnBattleState.turn === "black") {
          blackPawnArenaView?.afterAnimations(() => {
            if (!blackPawnArenaView || blackPawnBattleState?.result !== "active" || blackPawnBattleState.turn !== "black") return;
            try {
              const botDestination = chooseBlackPawnBotMove(blackPawnBattleState);
              if (!botDestination) {
              blackPawnBattleState = skipBattleTurn(blackPawnBattleState, "imprisonment");
              blackPawnArenaView.update(blackPawnBattleState, getBlackPawnBattleTimer(blackPawnBattleState));
              return;
            }
              blackPawnBattleState = playBlackPawnBattleMove(blackPawnBattleState, "black-pawn-r14", botDestination);
              blackPawnArenaView.update(blackPawnBattleState, getBlackPawnBattleTimer(blackPawnBattleState));
              if (blackPawnBattleState.result !== "active") finishBattleAfterAnimations(finishBlackPawnBattle);
            } catch (error) { recoverBattleEnemyTurn(error, getBlackPawnBattleTimer); }
          });
        }
      } catch (error) { recoverBattleEnemyTurn(error, getBlackPawnBattleTimer); }
    },
  });
  blackPawnArenaView.update(
    blackPawnBattleState,
    getBlackPawnBattleTimer(blackPawnBattleState)
  );
  letterbox?.openAfter(950);
  return true;
}

async function startBlackBishopBattle() {
  battleVictoryPresentationPending = false;
  if (blackPawnArenaView || !world || !cameraController || !renderer) return false;
  blackBishopStoryState.battlePending = false;
  const camera = cameraController.camera;
  const controls = cameraController.controls;
  blackPawnBattleRestoreState = {
    worldVisible: world.root.visible,
    background: world.scene.background?.clone?.() ?? world.scene.background,
    cameraPosition: camera.position.clone(),
    cameraQuaternion: camera.quaternion.clone(),
    cameraFov: camera.fov,
    cameraUp: camera.up.clone(),
    controlsEnabled: controls?.enabled ?? false,
    controlsTarget: controls?.target?.clone?.() ?? new THREE.Vector3(),
    cameraControls: captureBattleCameraControls(controls),
    playerPosition: playerModel.position.clone(),
    companionPosition: companionModel.position.clone(),
  };
  clearWorldInput(explorationController);
  setWorldControlsEnabled(explorationController, false);
  if (!await closeWorldForBattleTransition()) return false;
  setGameState(GAME_STATES.BATTLE);
  setWorldStatusBattleMode(worldStatusDisplay, true);
  world.root.visible = false;
  world.scene.background = new THREE.Color(0x000000);
  if (controls) controls.enabled = false;
  camera.up.set(0, 1, 0);
  camera.position.set(0, 10.5, 13.5);
  camera.fov = 43;
  camera.lookAt(0, 0, 0);
  if (controls?.target) {
    controls.target.set(0, 0, 0);
    controls.update();
  }
  camera.updateProjectionMatrix();
  configureBattleCameraControls(controls);

  activeBattleKind = "bishop";
  const makemakeProgress = getWorldPieceStatus(worldStatusDisplay, "makemake");
  blackPawnBattleState = createBlackBishopBattle({
    pawnBCheckmated: blackPawnBStoryState.checkmated,
    pawnBDefeated: blackPawnBStoryState.defeated,
    makemakeAura: {
      maximum: makemakeProgress.auraMaximum ?? 10,
      level: makemakeProgress.auraMaximumLevel ?? 0,
      mastery: makemakeProgress.masteryPoints ?? 0,
    },
  });
  blackPawnBattleState = addPartyAlliesToBattle(blackPawnBattleState);
  blackPawnArenaView = createBlackPawnArenaView(THREE, {
    onAudioEvent: (eventName, soundOptions) => audioEvents?.play(eventName, soundOptions),
    scene: world.scene,
    camera,
    renderer,
    viewport,
    title: "CONFRONTO: BISPO PRETO A",
    enemyTurnLabel: "Bispo Preto / Peão Preto B",
    battleCharacters: [
      { id: "joker-pawn-battle", characterId: "joker-pawn" },
      { id: "makemake-battle", characterId: "makemake" },
      { id: "black-bishop-x9", characterId: "bishop", primaryColor: 0x181818, accentColor: 0x050505 },
      { id: "black-pawn-y10", characterId: "pawn", primaryColor: 0x202020, accentColor: 0x080808 },
    ],
    tipsLines: [
      "1. A arena possui 4×4 casas e dois adversários.",
      "2. Você precisa conseguir 5 xeques-mates consecutivos para vencer. A barra superior mostra seu progresso.",
      "3. Depois de cada xeque-mate, os adversários ainda podem se movimentar e tentar escapar.",
      "4. Afogamento também vence imediatamente: deixe o Bispo Preto A sem movimentos possíveis e sem estar ameaçado.",
      "5. Outra forma de vencer é capturar o Bispo Preto A. Nesse caso, ele será eliminado e não poderá ser recrutado. Se o Peão B for capturado, ele também não poderá entrar no grupo.",
      "Você tem 3 minutos. Se o tempo acabar, o confronto termina em empate.",
      "Câmera: botão direito + arrastar = girar; botão do meio + arrastar = mover; roda = zoom.",
    ],
    getBattle: () => blackPawnBattleState,
    getLegalMoves: (battle, pieceId) => getBlackBishopBattleLegalMoves(battle, pieceId),
    onTipsDismiss: () => {
      if (!blackPawnBattleState?.metadata) return;
      const now = globalThis.performance?.now?.() ?? Date.now();
      const durationSeconds = blackPawnBattleState.metadata.durationSeconds ?? 180;
      blackPawnBattleState.metadata.timerStartedAt = now;
      blackPawnBattleState.metadata.timerDeadline = now + durationSeconds * 1000;
      blackPawnArenaView?.update(blackPawnBattleState, getBlackBishopBattleTimer(blackPawnBattleState, now));
    },
    onMove: (pieceId, destination) => {
      try {
        const pawnBWasCheckmated = Boolean(blackPawnBattleState.metadata?.pawnCheckmated);
        blackPawnBattleState = playBlackBishopBattleMove(blackPawnBattleState, pieceId, destination);
        awardBattleCaptureRewards(blackPawnBattleState);
        if (blackPawnBattleState.metadata?.pawnCaptured && !blackPawnBStoryState.defeated) {
          removePawnBFromWorld();
        }
        if (blackPawnBattleState.metadata?.pawnCheckmated) blackPawnBStoryState.checkmated = true;
        if (!pawnBWasCheckmated && blackPawnBattleState.metadata?.pawnCheckmated) {
          showLootNotification("Xeque-mate no Peão Preto B! Ele se rendeu, mas o confronto continua contra o Bispo.", "info");
        }
        blackPawnArenaView?.update(blackPawnBattleState, getBlackBishopBattleTimer(blackPawnBattleState));
        if (blackPawnBattleState.result !== "active") {
          finishBattleAfterAnimations(finishBlackBishopBattle);
          return;
        }
        if (blackPawnBattleState.turn === "black") {
          blackPawnArenaView?.afterAnimations(() => {
            if (!blackPawnArenaView || activeBattleKind !== "bishop" ||
                blackPawnBattleState?.result !== "active" || blackPawnBattleState.turn !== "black") return;
            try {
              const botMove = chooseBlackBishopBotMove(blackPawnBattleState);
              if (!botMove) {
                blackPawnBattleState = skipBattleTurn(blackPawnBattleState, "imprisonment");
                blackPawnArenaView.update(blackPawnBattleState, getBlackBishopBattleTimer(blackPawnBattleState));
                return;
              }
              const pawnBWasCheckmated = Boolean(blackPawnBattleState.metadata?.pawnCheckmated);
              blackPawnBattleState = playBlackBishopBattleMove(
                blackPawnBattleState, botMove.pieceId, botMove.destination
              );
              if (blackPawnBattleState.metadata?.pawnCaptured && !blackPawnBStoryState.defeated) {
                removePawnBFromWorld();
              }
              if (blackPawnBattleState.metadata?.pawnCheckmated) blackPawnBStoryState.checkmated = true;
              if (!pawnBWasCheckmated && blackPawnBattleState.metadata?.pawnCheckmated) {
                showLootNotification("Xeque-mate no Peão Preto B! Ele se rendeu, mas o confronto continua contra o Bispo.", "info");
              }
              blackPawnArenaView.update(
                blackPawnBattleState, getBlackBishopBattleTimer(blackPawnBattleState)
              );
              if (blackPawnBattleState.result !== "active") {
                finishBattleAfterAnimations(finishBlackBishopBattle);
              }
            } catch (error) {
              recoverBattleEnemyTurn(error, getBlackBishopBattleTimer);
            }
          });
        }
      } catch (error) {
        recoverBattleEnemyTurn(error, getBlackBishopBattleTimer);
      }
    },
    onAbility: (abilityId, params) => {
      try {
        const pawnBWasCheckmated = Boolean(blackPawnBattleState.metadata?.pawnCheckmated);
        blackPawnBattleState = playBlackBishopMakemakeAbility(blackPawnBattleState, abilityId, params);
        awardBattleCaptureRewards(blackPawnBattleState);
        if (blackPawnBattleState.metadata?.pawnCheckmated) blackPawnBStoryState.checkmated = true;
        if (!pawnBWasCheckmated && blackPawnBattleState.metadata?.pawnCheckmated) {
          showLootNotification("Xeque-mate no Peão Preto B! Ele se rendeu, mas o confronto continua contra o Bispo.", "info");
        }
        blackPawnArenaView?.update(blackPawnBattleState, getBlackBishopBattleTimer(blackPawnBattleState));
        if (blackPawnBattleState.result !== "active") {
          finishBattleAfterAnimations(finishBlackBishopBattle);
          return;
        }
        if (blackPawnBattleState.turn === "black") {
          blackPawnArenaView?.afterAnimations(() => {
            if (!blackPawnArenaView || activeBattleKind !== "bishop" || blackPawnBattleState?.result !== "active" || blackPawnBattleState.turn !== "black") return;
            try {
              const botMove = chooseBlackBishopBotMove(blackPawnBattleState);
              if (!botMove) {
                blackPawnBattleState = skipBattleTurn(blackPawnBattleState, "imprisonment");
                blackPawnArenaView.update(blackPawnBattleState, getBlackBishopBattleTimer(blackPawnBattleState));
                return;
              }
              const pawnWasMated = Boolean(blackPawnBattleState.metadata?.pawnCheckmated);
              blackPawnBattleState = playBlackBishopBattleMove(blackPawnBattleState, botMove.pieceId, botMove.destination);
              if (blackPawnBattleState.metadata?.pawnCheckmated) blackPawnBStoryState.checkmated = true;
              if (!pawnWasMated && blackPawnBattleState.metadata?.pawnCheckmated) {
                showLootNotification("Xeque-mate no Peão Preto B! Ele se rendeu, mas o confronto continua contra o Bispo.", "info");
              }
              blackPawnArenaView.update(blackPawnBattleState, getBlackBishopBattleTimer(blackPawnBattleState));
              if (blackPawnBattleState.result !== "active") finishBattleAfterAnimations(finishBlackBishopBattle);
            } catch (error) { recoverBattleEnemyTurn(error, getBlackBishopBattleTimer); }
          });
        }
      } catch (error) { recoverBattleEnemyTurn(error, getBlackBishopBattleTimer); }
    },
  });
  blackPawnArenaView.update(blackPawnBattleState, getBlackBishopBattleTimer(blackPawnBattleState));
  letterbox?.openAfter(950);
  return true;
}

function removeBishopFromWorld() {
  const mapPiece = findMapPieceForRecruitment(BLACK_BISHOP_COORDINATE);
  if (mapPiece?.model) {
    mapPiece.model.visible = false;
    mapPiece.model.parent?.remove(mapPiece.model);
    mapPiece.model = null;
  }
  if (mapPiece) {
    const coordinate = mapPiece.coordinate ?? BLACK_BISHOP_COORDINATE;
    const parsed = parseKingdomCoordinate(coordinate, board.mapData.rows);
    if (parsed) {
      const index = parsed.row * board.mapData.cols + parsed.column;
      if (board.mapData.cells[index]?.piece) board.mapData.cells[index].piece = null;
    }
  }
  if (mapPiece?.id) unregisterTileOccupant(tileOccupancy, mapPiece.id);
  unregisterTileOccupant(tileOccupancy, "map-piece-" + BLACK_BISHOP_COORDINATE);
  blackBishopStoryState.defeated = true;
  blackBishopStoryState.battlePending = false;
}

function removePawnBFromWorld() {
  const mapPiece = findMapPieceForRecruitment("y10");
  if (mapPiece?.model) {
    mapPiece.model.visible = false;
    mapPiece.model.parent?.remove(mapPiece.model);
    mapPiece.model = null;
  }
  if (mapPiece) {
    const parsed = parseKingdomCoordinate(mapPiece.coordinate ?? "y10", board.mapData.rows);
    if (parsed) {
      const index = parsed.row * board.mapData.cols + parsed.column;
      if (board.mapData.cells[index]?.piece) board.mapData.cells[index].piece = null;
    }
  }
  if (mapPiece?.id) unregisterTileOccupant(tileOccupancy, mapPiece.id);
  unregisterTileOccupant(tileOccupancy, "map-piece-y10");
  blackPawnBStoryState.defeated = true;
}

function startBlackBishopPostBattleDialogue(result, battle) {
  if (!interfaceUI?.dialogs) return;
  if (result === "elimination") {
    startDialogue(interfaceUI.dialogs, {
      id: "black-bishop-elimination-result",
      startId: "makemake-bishop-win",
      nodes: [
        { id: "makemake-bishop-win", speaker: "Makemake", text: "Finalmente abrimos passagem..." },
      ],
    });
    return;
  }
  if (result === "checkmate" || result === "stalemate") {
    const includePawnB = !battle?.metadata?.pawnCaptured;
    blackBishopStoryState.checkmated = true;
    blackPawnBStoryState.defeated = !includePawnB;
    startDialogue(interfaceUI.dialogs, getBlackBishopRecruitmentDialogue({ includePawnB }));
  }
}

function removeBlackRookFromWorld() {
  const coordinate = "~7";
  const piece = board?.pieces?.find((entry) => entry.coordinate === coordinate);
  const model = piece?.model ?? board?.pieceGroup?.getObjectByProperty?.("userData.coordinate", coordinate);
  if (model) {
    model.visible = false;
    model.parent?.remove(model);
  }
  if (piece) {
    piece.model = null;
    const parsed = parseKingdomCoordinate(coordinate, board.mapData.rows);
    if (parsed) {
      const index = parsed.row * board.mapData.cols + parsed.column;
      if (board.mapData.cells[index]?.piece) board.mapData.cells[index].piece = null;
    }
    if (piece.id) unregisterTileOccupant(tileOccupancy, piece.id);
  }
  unregisterTileOccupant(tileOccupancy, "map-piece-~7");
  return Boolean(piece || model);
}

function removeBlackHorseFromWorld(characterId) {
  const coordinate = BLACK_HORSE_CONFIG[characterId]?.coordinate;
  if (!coordinate) return false;
  // A eliminação é persistente em todos os mapas já carregados, não apenas no ativo.
  const maps = new Set([board, ...actMaps.values()].filter(Boolean));
  let removed = false;
  for (const map of maps) {
    const piece = map.pieces?.find((entry) => entry.coordinate === coordinate);
    const model = piece?.model ?? map.pieceGroup?.getObjectByProperty?.("userData.coordinate", coordinate);
    if (model) {
      model.visible = false;
      model.userData.interactable = false;
      model.userData.defeated = true;
      model.parent?.remove(model);
      removed = true;
    }
    if (piece) {
      piece.model = null;
      const parsed = parseKingdomCoordinate(coordinate, map.mapData.rows);
      if (parsed) {
        const index = parsed.row * map.mapData.cols + parsed.column;
        if (map.mapData.cells[index]?.piece) map.mapData.cells[index].piece = null;
      }
      removed = true;
    }
    if (map === board) {
      unregisterTileOccupant(tileOccupancy, piece?.id ?? `map-piece-${coordinate}`);
    }
  }
  return removed;
}

async function startBlackHorsePairBattle() {
  battleVictoryPresentationPending = false;
  // O duelo é exclusivo enquanto nenhum dos dois cavalos tiver sido recrutado.
  // Impede que um cavalo aliado apareça também como adversário na mesma arena.
  if (blackHorseStoryState["black-horse-a"].recruited ||
      blackHorseStoryState["black-horse-b"].recruited) return false;
  if (blackPawnArenaView || !world || !cameraController || !renderer) return false;
  blackHorseStoryState.pairBattleStarted = true;
  const camera = cameraController.camera;
  const controls = cameraController.controls;
  blackPawnBattleRestoreState = {
    worldVisible: world.root.visible,
    background: world.scene.background?.clone?.() ?? world.scene.background,
    cameraPosition: camera.position.clone(),
    cameraQuaternion: camera.quaternion.clone(),
    cameraFov: camera.fov,
    cameraUp: camera.up.clone(),
    controlsEnabled: controls?.enabled ?? false,
    controlsTarget: controls?.target?.clone?.() ?? new THREE.Vector3(),
    cameraControls: captureBattleCameraControls(controls),
    playerPosition: playerModel.position.clone(),
    companionPosition: companionModel.position.clone(),
  };
  clearWorldInput(explorationController);
  setWorldControlsEnabled(explorationController, false);
  if (!await closeWorldForBattleTransition()) return false;
  setGameState(GAME_STATES.BATTLE);
  setWorldStatusBattleMode(worldStatusDisplay, true);
  world.root.visible = false;
  world.scene.background = new THREE.Color(0x000000);
  if (controls) controls.enabled = false;
  camera.up.set(0, 1, 0);
  camera.position.set(0, 27, 37);
  camera.fov = 43;
  camera.lookAt(0, 0, 0);
  if (controls?.target) {
    controls.target.set(0, 0, 0);
    controls.update();
  }
  camera.updateProjectionMatrix();
  configureBattleCameraControls(controls);

  activeBattleKind = "horses";
  const makemakeProgress = getWorldPieceStatus(worldStatusDisplay, "makemake");
  blackPawnBattleState = createBlackHorsePairBattle({
    makemakeAura: {
      maximum: makemakeProgress.auraMaximum ?? 10,
      level: makemakeProgress.auraMaximumLevel ?? 0,
      mastery: makemakeProgress.masteryPoints ?? 0,
    },
  });
  blackPawnBattleState = addPartyAlliesToBattle(blackPawnBattleState);
  const finishIfNeeded = () => {
    const result = blackPawnBattleState?.result;
    if (!result || result === "active") return;
    blackPawnArenaView?.afterAnimations(() => {
      if (blackPawnArenaView && activeBattleKind === "horses" &&
          blackPawnBattleState?.result === result) finishBlackHorsePairBattle(result);
    });
  };
  const runEnemyTurn = () => {
    if (!blackPawnArenaView || activeBattleKind !== "horses" ||
        blackPawnBattleState?.result !== "active" || blackPawnBattleState.turn !== "black") return;
    try {
      const move = chooseBlackHorsePairBotMove(blackPawnBattleState);
      blackPawnBattleState = move
        ? playBlackHorsePairBattleMove(blackPawnBattleState, move.pieceId, move.destination)
        : skipBlackHorsePairBattleTurn(blackPawnBattleState, "no-legal-moves");
      blackPawnArenaView.update(blackPawnBattleState, getBlackHorsePairBattleTimer(blackPawnBattleState));
      finishIfNeeded();
    } catch (error) { recoverBattleEnemyTurn(error, getBlackHorsePairBattleTimer); }
  };
  const queueEnemyTurn = () => blackPawnArenaView?.afterAnimations(runEnemyTurn);

  blackPawnArenaView = createBlackPawnArenaView(THREE, {
    onAudioEvent: (eventName, soundOptions) => audioEvents?.play(eventName, soundOptions),
    scene: world.scene, camera, renderer, viewport,
    title: "CONFRONTO: OS DOIS CAVALOS PRETOS",
    enemyTurnLabel: "Cavalos Pretos A e B",
    battleCharacters: [
      { id: "joker-pawn-battle", characterId: "joker-pawn" },
      { id: "makemake-battle", characterId: "makemake" },
      { id: "black-horse-a-battle", characterId: "knight", primaryColor: 0x181818, accentColor: 0x050505 },
      { id: "black-horse-b-battle", characterId: "knight", primaryColor: 0x181818, accentColor: 0x050505 },
    ],
    tipsLines: [
      "1. Arena: a13 até o24 (15 colunas × 12 linhas).",
      "2. Dê um xeque-mate em cada cavalo. Cada um precisa receber apenas um, e os contadores são independentes.",
      "3. Casas e lagos reproduzem os obstáculos do mapa original e bloqueiam movimento, captura e poderes.",
      "4. 2ª forma de vencer: capture os dois cavalos. Capturar apenas um não encerra a batalha. Essa vitória é por eliminação, não por xeque-mate.",
      "5. Joker Pawn e Makemake jogam juntos; os dois cavalos respondem pela equipe preta.",
      "Você tem 3 minutos para concluir o desafio.",
      "Câmera: botão direito + arrastar = girar; botão do meio + arrastar = mover; roda = zoom.",
    ],
    getBattle: () => blackPawnBattleState,
    getLegalMoves: (battle, pieceId) => getBlackHorsePairBattleLegalMoves(battle, pieceId),
    onTipsDismiss: () => {
      if (!blackPawnBattleState?.metadata) return;
      const now = globalThis.performance?.now?.() ?? Date.now();
      blackPawnBattleState.metadata.timerStartedAt = now;
      blackPawnBattleState.metadata.timerDeadline = now + 180_000;
      blackPawnArenaView?.update(blackPawnBattleState, getBlackHorsePairBattleTimer(blackPawnBattleState, now));
    },
    onMove: (pieceId, destination) => {
      try {
        blackPawnBattleState = playBlackHorsePairBattleMove(blackPawnBattleState, pieceId, destination);
        awardBattleCaptureRewards(blackPawnBattleState);
        blackPawnArenaView?.update(blackPawnBattleState, getBlackHorsePairBattleTimer(blackPawnBattleState));
        finishIfNeeded();
        if (blackPawnBattleState.result === "active" && blackPawnBattleState.turn === "black") queueEnemyTurn();
      } catch (error) { showLootNotification(error.message, "warning"); }
    },
    onAbility: (abilityId, params) => {
      try {
        blackPawnBattleState = playBlackHorsePairMakemakeAbility(blackPawnBattleState, abilityId, params);
        blackPawnArenaView?.update(blackPawnBattleState, getBlackHorsePairBattleTimer(blackPawnBattleState));
        finishIfNeeded();
        if (blackPawnBattleState.result === "active" && blackPawnBattleState.turn === "black") queueEnemyTurn();
      } catch (error) { showLootNotification(error.message, "warning"); }
    },
  });
  world.scene.add(blackPawnArenaView.group);
  blackPawnArenaView.update(blackPawnBattleState, getBlackHorsePairBattleTimer(blackPawnBattleState));
  blackPawnArenaView.openTips();
  letterbox?.openAfter(950);
  return true;
}


async function startBlackRookChiefBattle() {
  battleVictoryPresentationPending = false;
  if (blackPawnArenaView || !world || !cameraController || !renderer ||
      blackRookChiefStoryState.battleCompleted || blackRookChiefStoryState.defeated) return false;
  const camera = cameraController.camera;
  const controls = cameraController.controls;
  blackPawnBattleRestoreState = {
    worldVisible: world.root.visible,
    background: world.scene.background?.clone?.() ?? world.scene.background,
    cameraPosition: camera.position.clone(),
    cameraQuaternion: camera.quaternion.clone(),
    cameraFov: camera.fov,
    cameraUp: camera.up.clone(),
    controlsEnabled: controls?.enabled ?? false,
    controlsTarget: controls?.target?.clone?.() ?? new THREE.Vector3(),
    cameraControls: captureBattleCameraControls(controls),
    playerPosition: playerModel.position.clone(),
    companionPosition: companionModel.position.clone(),
  };
  clearWorldInput(explorationController);
  setWorldControlsEnabled(explorationController, false);
  if (!await closeWorldForBattleTransition()) return false;
  setGameState(GAME_STATES.BATTLE);
  setWorldStatusBattleMode(worldStatusDisplay, true);
  world.root.visible = false;
  world.scene.background = new THREE.Color(0x000000);
  if (controls) controls.enabled = false;
  camera.up.set(0, 1, 0);
  camera.position.set(0, 25, 34);
  camera.fov = 43;
  camera.lookAt(0, 0, 0);
  if (controls?.target) { controls.target.set(0, 0, 0); controls.update(); }
  camera.updateProjectionMatrix();
  configureBattleCameraControls(controls);

  activeBattleKind = "rook-chief";
  const makemakeProgress = getWorldPieceStatus(worldStatusDisplay, "makemake");
  blackPawnBattleState = createBlackRookChiefBattle({
    makemakeAura: {
      maximum: makemakeProgress.auraMaximum ?? 10,
      level: makemakeProgress.auraMaximumLevel ?? 0,
      mastery: makemakeProgress.masteryPoints ?? 0,
    },
  });
  blackPawnBattleState = addPartyAlliesToBattle(blackPawnBattleState);
  const finishIfNeeded = () => {
    const result = blackPawnBattleState?.result;
    if (!result || result === "active") return;
    blackPawnArenaView?.afterAnimations(() => {
      if (blackPawnArenaView && activeBattleKind === "rook-chief" &&
          blackPawnBattleState?.result === result) finishBlackRookChiefBattle(result);
    });
  };
  const runEnemyTurn = () => {
    if (!blackPawnArenaView || activeBattleKind !== "rook-chief" ||
        blackPawnBattleState?.result !== "active" || blackPawnBattleState.turn !== "black") return;
    try {
      const botMove = chooseBlackRookChiefBotMove(blackPawnBattleState);
      blackPawnBattleState = botMove
        ? playBlackRookChiefBattleMove(blackPawnBattleState, botMove.pieceId, botMove.destination)
        : skipBlackRookChiefBattleTurn(blackPawnBattleState, "no-legal-moves");
      blackPawnArenaView.update(blackPawnBattleState, getBlackRookChiefBattleTimer(blackPawnBattleState));
      finishIfNeeded();
    } catch (error) { recoverBattleEnemyTurn(error, getBlackRookChiefBattleTimer); }
  };
  const queueEnemyTurn = () => blackPawnArenaView?.afterAnimations(runEnemyTurn);
  blackPawnArenaView = createBlackPawnArenaView(THREE, {
    onAudioEvent: (eventName, soundOptions) => audioEvents?.play(eventName, soundOptions),
    scene: world.scene, camera, renderer, viewport,
    title: "CONFRONTO FINAL: TORRE PRETA CHEFE",
    enemyTurnLabel: "Exército da Torre Preta",
    battleCharacters: [
      { id: "joker-pawn-battle", characterId: "joker-pawn" },
      { id: "makemake-battle", characterId: "makemake" },
      { id: "black-rook-chief-battle", characterId: "rook", primaryColor: 0x343943, accentColor: 0x17191d },
      { id: "black-rook-guard", characterId: "rook", primaryColor: 0x343943, accentColor: 0x17191d },
      { id: "black-knight-a", characterId: "knight" },
      { id: "black-knight-b", characterId: "knight" },
      { id: "black-pawn-a", characterId: "pawn" },
      { id: "black-pawn-b", characterId: "pawn" },
      { id: "black-pawn-c", characterId: "pawn" },
      { id: "black-pawn-d", characterId: "pawn" },
    ],
    tipsLines: [
      "1. Arena: m1 até y5 (13 colunas × 5 linhas).",
      "2. A montanha em x3 é o único obstáculo e bloqueia movimentos, capturas e poderes.",
      "3. Objetivo: elimine todas as 8 peças pretas para vencer. Não existe recrutamento nem vitória por xeque-mate.",
      "4. Exército inimigo: 2 torres pretas (incluindo a Chefe), 2 cavalos pretos e 4 peões pretos.",
      "5. Joker Pawn, Makemake e os aliados do Bando lutam juntos contra todo o exército.",
      "Você tem 3 minutos para concluir o confronto.",
      "Câmera: botão direito + arrastar = girar; botão do meio + arrastar = mover; roda = zoom.",
    ],
    getBattle: () => blackPawnBattleState,
    getLegalMoves: (battle, pieceId) => getBlackRookChiefBattleLegalMoves(battle, pieceId),
    onTipsDismiss: () => {
      if (!blackPawnBattleState?.metadata) return;
      const now = globalThis.performance?.now?.() ?? Date.now();
      blackPawnBattleState.metadata.timerStartedAt = now;
      blackPawnBattleState.metadata.timerDeadline = now + 180_000;
      blackPawnArenaView?.update(blackPawnBattleState, getBlackRookChiefBattleTimer(blackPawnBattleState, now));
    },
    onMove: (pieceId, destination) => {
      try {
        blackPawnBattleState = playBlackRookChiefBattleMove(blackPawnBattleState, pieceId, destination);
        awardBattleCaptureRewards(blackPawnBattleState);
        blackPawnArenaView?.update(blackPawnBattleState, getBlackRookChiefBattleTimer(blackPawnBattleState));
        finishIfNeeded();
        if (blackPawnBattleState.result === "active" && blackPawnBattleState.turn === "black") queueEnemyTurn();
      } catch (error) { showLootNotification(error.message, "warning"); }
    },
    onAbility: (abilityId, params) => {
      try {
        blackPawnBattleState = playBlackRookChiefMakemakeAbility(blackPawnBattleState, abilityId, params);
        blackPawnArenaView?.update(blackPawnBattleState, getBlackRookChiefBattleTimer(blackPawnBattleState));
        finishIfNeeded();
        if (blackPawnBattleState.result === "active" && blackPawnBattleState.turn === "black") queueEnemyTurn();
      } catch (error) { showLootNotification(error.message, "warning"); }
    },
  });
  world.scene.add(blackPawnArenaView.group);
  blackPawnArenaView.update(blackPawnBattleState, getBlackRookChiefBattleTimer(blackPawnBattleState));
  blackPawnArenaView.openTips();
  letterbox?.openAfter(950);
  return true;
}

function isObjectVisibleInHierarchy(object) {
  let current = object;
  while (current) {
    if (current.visible === false) return false;
    current = current.parent;
  }
  return true;
}

function getGameSettings() {
  if (!getGameSettings.cache) {
    let saved = null;
    try {
      saved = JSON.parse(globalThis.localStorage?.getItem("chessRPG:settings:v1") ?? "null");
    } catch {}
    getGameSettings.cache = {
      soundEnabled: saved?.soundEnabled !== false,
      soundVolume: Number.isFinite(saved?.soundVolume)
        ? Math.max(0, Math.min(1, saved.soundVolume)) : 0.24,
    };
    audioEvents?.setEnabled(getGameSettings.cache.soundEnabled);
    audioEvents?.setVolume(getGameSettings.cache.soundVolume);
  }
  return { ...getGameSettings.cache };
}

function applyGameSettings(settings = {}) {
  const current = getGameSettings();
  const next = {
    soundEnabled: settings.soundEnabled === undefined
      ? current.soundEnabled : Boolean(settings.soundEnabled),
    soundVolume: Number.isFinite(Number(settings.soundVolume))
      ? Math.max(0, Math.min(1, Number(settings.soundVolume)))
      : current.soundVolume,
  };
  getGameSettings.cache = next;
  audioEvents?.setEnabled(next.soundEnabled);
  audioEvents?.setVolume(next.soundVolume);
  try {
    globalThis.localStorage?.setItem("chessRPG:settings:v1", JSON.stringify(next));
  } catch {}
  return { ...next };
}

async function activateActMap(act, { showIntro = false, partyPositions = null } = {}) {
  const requestedAct = Number(act);
  const targetAct = requestedAct === 3 ? 3 : requestedAct === 2 ? 2 : 1;
  let targetMap = actMaps.get(targetAct);
  if (!targetMap && targetAct >= 2) {
    const mapPath = targetAct === 2
      ? "./assets/maps/the-gloomy-fog-act-2.json?v=actTwoMap06"
      : "./assets/maps/the-gloomy-fog-act-3.json?v=actThreeMap02";
    const response = await fetch(new URL(mapPath, import.meta.url));
    if (!response.ok) {
      throw new Error(targetAct === 3
        ? "O Ato 3 foi desbloqueado, mas seu mapa ainda não foi adicionado ao projeto (assets/maps/the-gloomy-fog-act-3.json)."
        : "Não foi possível carregar o mapa do Ato 2.");
    }
    const mapData = await response.json();
    mapData.mapId = mapData.mapId ?? (targetAct === 2 ? ACT_TWO_MAP_CONFIG.id : ACT_THREE_MAP_CONFIG.id);
    targetMap = createKingdomMap(THREE, world, mapData, {
      tileSize: board.tileSize,
      tileHeight: board.tileHeight,
      applyInitialLayout: false,
      doorPairs: [],
      lockedDoors: {},
    });
    actMaps.set(targetAct, targetMap);
  }
  if (!targetMap || targetMap.status !== "active") {
    throw new Error("O mapa solicitado não está disponível.");
  }
  targetMap.setAudioEventHandler?.((eventName) => audioEvents?.play(eventName));
  if (ambientPieceMovement?.status === "active") {
    stopAmbientPieceMovement(ambientPieceMovement);
  }
  ambientPieceMovement = null;

  for (const [mapAct, map] of actMaps) {
    map.group.visible = mapAct === targetAct;
    map.pieceGroup.visible = mapAct === targetAct;
  }
  board = targetMap;
  phaseProgression = {
    phase: typeof phaseProgression.phase === "string" && phaseProgression.phase.trim()
      ? phaseProgression.phase.trim() : PHASE_NAME,
    act: targetAct,
  };

  if (targetAct >= 2) {
    const party = getPartyMembers();
    const activeIndex = party.findIndex((member) => member.model === activeCharacterModel);
    if (activeIndex > 0) party.unshift(...party.splice(activeIndex, 1));
    const columns = [1, 3, 5, 7, 9, 11, 13, 15, 17, 19, 21, 23, 25, 27, 29, 31];
    const rows = [12, 10, 14, 8, 16, 6, 18];
    const fixedStarts = targetAct === 2
      ? new Map([[playerModel, "o1"], [companionModel, "p1"]])
      : new Map();
    for (const coordinate of fixedStarts.values()) {
      if (!targetMap.isWalkable(coordinate)) {
        throw new Error(`A casa inicial ${coordinate} do Ato 2 precisa ser caminhável.`);
      }
    }
    const reservedStarts = new Set(fixedStarts.values());
    const spawnCoordinates = [];
    rows.forEach((row, rowIndex) => {
      const rowColumns = rowIndex === 0
        ? [15, 13, 11, 9, 7, 5, 3, 1]
        : rowIndex % 2 === 1 ? columns : [...columns].reverse();
      for (const column of rowColumns) {
        const coordinate = formatKingdomCoordinate(column, row, targetMap.rows);
        if (coordinate && !reservedStarts.has(coordinate) &&
            targetMap.isWalkable(coordinate) && !targetMap.isSquareOccupiedByPiece(coordinate)) {
          spawnCoordinates.push(coordinate);
        }
      }
    });
    const additionalParty = party.filter((member) => !fixedStarts.has(member.model));
    if (spawnCoordinates.length < additionalParty.length) {
      throw new Error("O mapa do Ato 2 não possui casas iniciais suficientes para todo o Bando.");
    }
    let nextSpawnIndex = 0;
    party.forEach((member) => {
      const coordinate = fixedStarts.get(member.model) ?? spawnCoordinates[nextSpawnIndex++];
      member.model.position.copy(targetMap.getWorldPosition(coordinate));
      member.model.userData.coordinate = coordinate;
    });
  }

  if (partyPositions && typeof partyPositions === "object") {
    for (const member of getPartyMembers()) {
      const saved = partyPositions[member.id];
      const position = saved?.position;
      if (!position || ![position.x, position.y, position.z].every(Number.isFinite)) continue;
      member.model.position.set(position.x, position.y, position.z);
      if (Number.isFinite(saved.rotationY)) member.model.rotation.y = saved.rotationY;
      const coordinate = formatKingdomCoordinate(
        Math.round(member.model.position.x / targetMap.tileSize + (targetMap.columns - 1) / 2),
        Math.round(member.model.position.z / targetMap.tileSize + (targetMap.rows - 1) / 2),
        targetMap.rows
      );
      if (coordinate) member.model.userData.coordinate = coordinate;
    }
  }

  if (tileOccupancy) {
    tileOccupancy.board = targetMap;
    tileOccupancy.occupants.clear();
    tileOccupancy.actors.clear();
    tileOccupancy.reservations.clear();
    tileOccupancy.edges.clear();
    for (const member of getPartyMembers()) {
      registerTileOccupant(tileOccupancy, member.id, member.model.position);
    }
    for (const piece of targetMap.pieces) {
      if (piece.model?.parent && piece.model.visible !== false) {
        registerTileOccupant(tileOccupancy, piece.id, piece.model.position);
      }
    }
  }

  if (explorationSession) {
    explorationSession.board = targetMap;
    explorationSession.stepTarget = null;
    explorationSession.moveQueue = [];
    explorationSession.pendingMove = null;
  }
  for (const session of explorationSessionsByCharacter.values()) {
    session.board = targetMap;
    session.stepTarget = null;
    session.moveQueue = [];
    session.pendingMove = null;
  }
  const followerSessions = [
    companionFollower, jokerFollower, ...getPartyFollowerSessions(),
  ].filter((session, index, all) => session?.status === "active" && all.indexOf(session) === index);
  for (const session of followerSessions) {
    session.board = targetMap;
    session.tileOccupancy = tileOccupancy;
    session.stepTarget = null;
    session.followTarget = null;
    resetCompanionFollower(session);
  }
  configurePartyFollowers();

  if (stationaryPieceTaunts) destroyStationaryPieceTaunts(stationaryPieceTaunts);
  stationaryPieceTaunts = targetAct === 2 ? createStationaryPieceTaunts({
    board: targetMap,
    getPlayerModel: () => activeCharacterModel,
    speechBubbles,
    random: Math.random,
    playVoice: (character, speaker) => audioEvents?.playVoice(speaker, character),
  }) : null;
  ambientPieceMovement = createAmbientPieceMovement(targetMap, tileOccupancy, {
    moveSpeed: 3.2,
    knightSpeed: 3.8,
    pawnJumpHeight: 0.32,
    knightJumpHeight: 1.35,
    playSound: (eventName, soundOptions) => audioEvents?.play(eventName, soundOptions),
    isAllied: (piece) => getPartyMembers().some((member) =>
      member.model === piece?.model ||
      member.id === piece?.model?.userData?.characterId ||
      member.id === piece?.model?.userData?.pieceId
    ),
  });
  if (chestLootSystem) configureChestLootMap(
    chestLootSystem,
    targetMap,
    targetAct === 2 ? ACT_TWO_MAP_CONFIG
      : targetAct === 3 ? ACT_THREE_MAP_CONFIG : KINGDOM_MAP_CONFIG
  );
  if (actTwoMechanismSystem) setActTwoMechanismBoard(actTwoMechanismSystem, targetMap);
  if (worldPieces) {
    worldPieces.models = new Map(targetMap.pieces
      .filter((piece) => piece.model).map((piece) => [piece.id, { model: piece.model }]));
  }
  explorationMoveMarkersVisible = false;
  clearExplorationMoveMarkers();
  gamepadInputState.lastCoordinate = null;
  gamepadInputState.moveMarkersVisible = false;
  hideGamepadVisuals(gamepadInputState);
  for (const state of gamepadStates.values()) {
    state.lastCoordinate = null;
    state.moveMarkersVisible = false;
    hideGamepadVisuals(state);
  }
  if (worldInteractions) worldInteractions.player = activeCharacterModel ?? playerModel;
  setCameraFollowTarget(cameraController, activeCharacterModel ?? playerModel);
  refreshExplorationMoveMarkers();
  if (showIntro) showPhaseIntro(phaseProgression.phase, phaseProgression.act);
  return targetMap;
}

function scheduleNextActTransition() {
  if (actTransitionPending) return false;
  const nextAct = phaseProgression.act + 1;
  if (nextAct > 3) {
    showLootNotification("A campanha já chegou ao último ato configurado.", "info");
    return false;
  }
  actTransitionPending = true;
  setWorldControlsEnabled(explorationController, false);
  showLootNotification(`Portão final aberto! Preparando o Ato ${nextAct}...`, "success");
  globalThis.setTimeout(async () => {
    try {
      await activateActMap(nextAct, { showIntro: true });
      saveCurrentCampaign(interfaceUI?.notifications);
      showLootNotification(`ATO ${nextAct} INICIADO! A aventura continua...`, "success");
    } catch (error) {
      showLootNotification(
        `O portão foi aberto, mas o próximo ato não pôde ser carregado: ${error.message}`,
        "error"
      );
      if (explorationSession?.status === "active" && !getGameState().isPaused) {
        setWorldControlsEnabled(explorationController, true);
      }
    } finally {
      actTransitionPending = false;
    }
  }, 1250);
  return true;
}

function finishBlackRookChiefBattle(result) {
  if (!blackPawnArenaView || !blackPawnBattleRestoreState || activeBattleKind !== "rook-chief") return;
  if (result === "timeout") {
    blackPawnArenaView.showTimeoutPresentation("O tempo acabou... A Torre Preta Chefe continua no mapa.", {
      onRestart: () => finishBlackRookChiefBattle("timeout-restart"),
      onExit: () => finishBlackRookChiefBattle("timeout-exit"),
    });
    return;
  }
  if (result === "defeat") {
    blackPawnArenaView.showDefeatPresentation("Sua jogada deixou Joker Pawn ou Makemake em ameaça.", {
      onRestart: () => finishBlackRookChiefBattle("defeat-restart"),
      onExit: () => finishBlackRookChiefBattle("defeat-exit"),
    });
    return;
  }
  const restart = result === "timeout-restart" || result === "defeat-restart";
  const exiting = result === "timeout-exit" || result === "defeat-exit";
  // A progressão do Ato 1 exige eliminar todas as peças inimigas; xeque-mate ou empate não bastam.
  const victory = result === "elimination";
  if (victory && !battleVictoryPresentationPending) {
    battleVictoryPresentationPending = true;
    blackPawnArenaView.showVictoryPresentation(
      "VITÓRIA! A TORRE PRETA FOI DERROTADA!",
      5
    );
    globalThis.setTimeout(() => finishBlackRookChiefBattle(result), 5000);
    return;
  }
  letterbox?.close();
  if (victory) {
    blackRookChiefStoryState.battleCompleted = true;
    blackRookChiefStoryState.defeated = true;
    const tower = board?.pieces?.find(piece => piece.coordinate === "w3" ||
      piece.model?.userData?.coordinate === "w3" || piece.id === "map-piece-w3");
    if (tower?.model) {
      tower.model.visible = false;
      tower.model.userData.interactable = false;
      tower.model.userData.defeated = true;
    }
  }
  blackPawnArenaView.snapToBattleState(blackPawnBattleState);
  blackPawnArenaView.destroy();
  blackPawnArenaView = null;
  blackPawnBattleState = null;
  activeBattleKind = "pawn";
  const saved = blackPawnBattleRestoreState;
  blackPawnBattleRestoreState = null;
  playerModel.position.copy(saved.playerPosition);
  companionModel.position.copy(saved.companionPosition);
  world.root.visible = saved.worldVisible;
  world.scene.background = saved.background;
  const restoredCamera = cameraController.camera;
  restoredCamera.position.copy(saved.cameraPosition);
  restoredCamera.quaternion.copy(saved.cameraQuaternion);
  restoredCamera.up.copy(saved.cameraUp);
  if (Number.isFinite(saved.cameraFov) && restoredCamera.isPerspectiveCamera) restoredCamera.fov = saved.cameraFov;
  restoredCamera.updateProjectionMatrix();
  restoreBattleCameraControls(cameraController.controls, saved.cameraControls, saved.controlsEnabled, saved.controlsTarget);
  setCameraFollowTarget(cameraController, activeCharacterModel);
  setGameState(GAME_STATES.EXPLORATION);
  setWorldStatusBattleMode(worldStatusDisplay, false);
  setWorldControlsEnabled(explorationController, false);
  if (victory) showLootNotification("A Torre Preta foi derrotada! Continue explorando e encontre a passagem final do ato.", "success");
  else if (restart) showLootNotification("Nova tentativa iniciada.", "info");
  else if (exiting) showLootNotification("Você saiu da batalha. A Torre continua no mapa.", "info");
  letterbox?.openAfter(1000).then(() => {
    if (restart) startBlackRookChiefBattle();
    else if (exiting) showLootNotification("Você saiu da batalha. A Torre continua no mapa.", "info");
    if (explorationSession?.status === "active" && !getGameState().isPaused) {
      setWorldControlsEnabled(explorationController, true);
    }
  });
}

function finishBlackHorsePairBattle(result) {
  if (!blackPawnArenaView || !blackPawnBattleRestoreState || activeBattleKind !== "horses") return;
  if (result === "timeout") {
    blackPawnArenaView.showTimeoutPresentation("O tempo acabou... Os dois Cavalos continuam no mapa.", {
      onRestart: () => finishBlackHorsePairBattle("timeout-restart"),
      onExit: () => finishBlackHorsePairBattle("timeout-exit"),
    });
    return;
  }
  if (result === "defeat") {
    blackPawnArenaView.showDefeatPresentation(
      "Sua jogada deixou Joker Pawn ou Makemake em ameaça. A batalha foi interrompida.",
      {
        onRestart: () => finishBlackHorsePairBattle("defeat-restart"),
        onExit: () => finishBlackHorsePairBattle("defeat-exit"),
      }
    );
    return;
  }
  const defeatRestart = result === "defeat-restart";
  const defeatExit = result === "defeat-exit";
  const timeoutRestart = result === "timeout-restart";
  const timeoutExit = result === "timeout-exit";
  if (result === "checkmate" && !battleVictoryPresentationPending) {
    battleVictoryPresentationPending = true;
    blackPawnArenaView.showVictoryPresentation("VITÓRIA! Cada Cavalo recebeu um xeque-mate!\nRecompensa: 10 GCC.", 5);
    globalThis.setTimeout(() => finishBlackHorsePairBattle(result), 5000);
    return;
  }
  letterbox?.close();
  const completedBattle = blackPawnBattleState;
  let message = null;
  if (result === "checkmate") {
    blackHorseStoryState.pairBattleCompleted = true;
    const reward = addInventoryItem(characterInventories, "joker-pawn", itemCatalog, "gcc-coin", 10);
    refreshGlobalGCC();
    message = reward.complete ? "Desafio concluído! +10 GCC para Joker Pawn." : "Desafio concluído! Parte da recompensa não coube no inventário.";
  } else if (result === "elimination") {
    for (const [id, coordinate] of [["black-horse-a","f20"],["black-horse-b","i23"]]) {
      blackHorseStoryState[id].defeated = true;
      removeBlackHorseFromWorld(id);
    }
    message = "Os dois cavalos foram eliminados. Seus recursos foram recolhidos pelo Bando; não houve recompensa de desafio.";
  } else if (timeoutRestart) {
    message = "Nova tentativa iniciada.";
  } else if (timeoutExit) {
    message = "Você saiu da batalha. Os Cavalos continuam no mapa.";
  } else if (defeatRestart) {
    message = "Nova tentativa iniciada.";
  } else if (defeatExit) {
    message = "Você saiu da batalha. Os Cavalos continuam no mapa.";
  }

  blackPawnArenaView.snapToBattleState(blackPawnBattleState);
  blackPawnArenaView.destroy();
  blackPawnArenaView = null;
  blackPawnBattleState = null;
  activeBattleKind = "pawn";
  const saved = blackPawnBattleRestoreState;
  blackPawnBattleRestoreState = null;
  playerModel.position.copy(saved.playerPosition);
  companionModel.position.copy(saved.companionPosition);
  world.root.visible = saved.worldVisible;
  world.scene.background = saved.background;
  const restoredCamera = cameraController.camera;
  restoredCamera.position.copy(saved.cameraPosition);
  restoredCamera.quaternion.copy(saved.cameraQuaternion);
  restoredCamera.up.copy(saved.cameraUp);
  if (Number.isFinite(saved.cameraFov) && restoredCamera.isPerspectiveCamera) restoredCamera.fov = saved.cameraFov;
  restoredCamera.updateProjectionMatrix();
  restoreBattleCameraControls(
    cameraController.controls,
    saved.cameraControls,
    saved.controlsEnabled,
    saved.controlsTarget
  );
  setCameraFollowTarget(cameraController, activeCharacterModel);
  setGameState(GAME_STATES.EXPLORATION);
  setWorldStatusBattleMode(worldStatusDisplay, false);
  setWorldControlsEnabled(explorationController, false);
  if (message) showLootNotification(message, result === "timeout" ? "warning" : "info");
  letterbox?.openAfter(1000).then(() => {
    if (defeatRestart || timeoutRestart) startBlackHorsePairBattle();
    else if (explorationSession?.status === "active" && !getGameState().isPaused) setWorldControlsEnabled(explorationController, true);
  });
}

function finishBlackBishopBattle(result) {
  if (!blackPawnArenaView || !blackPawnBattleRestoreState || activeBattleKind !== "bishop") return;
  if (result === "timeout") {
    blackBishopStoryState.battlePending = true;
    blackPawnArenaView.showTimeoutPresentation("O tempo acabou... O Bispo continua no santuário.", {
      onRestart: () => finishBlackBishopBattle("timeout-restart"),
      onExit: () => finishBlackBishopBattle("timeout-exit"),
    });
    return;
  }
  if (result === "defeat") {
    blackPawnArenaView.showDefeatPresentation(
      "Sua jogada deixou Joker Pawn ou Makemake em ameaça. A batalha foi interrompida.",
      {
        onRestart: () => finishBlackBishopBattle("defeat-restart"),
        onExit: () => finishBlackBishopBattle("defeat-exit"),
      }
    );
    return;
  }
  const defeatRestart = result === "defeat-restart";
  const defeatExit = result === "defeat-exit";
  const timeoutRestart = result === "timeout-restart";
  const timeoutExit = result === "timeout-exit";
  if ((result === "checkmate" || result === "stalemate") && !battleVictoryPresentationPending) {
    battleVictoryPresentationPending = true;
    blackPawnArenaView.showVictoryPresentation(
      result === "stalemate"
        ? "VITÓRIA POR AFOGAMENTO! O Bispo Preto A ficou sem movimentos possíveis.\nRecrutamento disponível!"
        : "VITÓRIA! Joker Pawn e Makemake venceram!\nRecrutamento disponível!",
      5
    );
    // A contagem começa imediatamente; a animação continua em paralelo.
    // O encerramento sincroniza a posição final antes de destruir a arena.
    globalThis.setTimeout(() => { finishBlackBishopBattle(result); }, 5000);
    return;
  }
  letterbox?.close();
  const completedBattle = blackPawnBattleState;
  let postBattleMessage = null;
  if (result === "timeout") {
    blackBishopStoryState.battlePending = true;
    postBattleMessage = "Tempo esgotado! O confronto terminou em empate. O Bispo poderá ser desafiado novamente.";
  } else if (timeoutRestart) {
    postBattleMessage = "Nova tentativa iniciada.";
  } else if (timeoutExit) {
    postBattleMessage = "Você saiu da batalha. O Bispo continua no santuário.";
  } else if (result === "elimination") {
    blackBishopStoryState.battlePending = false;
    removeBishopFromWorld();
    if (completedBattle?.metadata?.pawnCaptured) removePawnBFromWorld();
    postBattleMessage = "Vitória por captura! O Bispo Preto foi eliminado e a passagem ficou livre.";
  } else if (result === "checkmate" || result === "stalemate") {
    blackBishopStoryState.battlePending = false;
    blackBishopStoryState.checkmated = true;
    if (completedBattle?.metadata?.pawnCaptured) removePawnBFromWorld();
    postBattleMessage = result === "stalemate"
      ? "Afogamento! O Bispo Preto A ficou sem movimentos possíveis e o grupo venceu."
      : "Cinco xeques-mates consecutivos! O Bispo se rendeu e o Peão Preto B também vai se juntar à rendição.";
  } else if (defeatRestart) {
    postBattleMessage = "Nova tentativa iniciada.";
  } else if (defeatExit) {
    postBattleMessage = "Você saiu da batalha. O Bispo continua no santuário.";
  }

  blackPawnArenaView.snapToBattleState(blackPawnBattleState);
  blackPawnArenaView.destroy();
  blackPawnArenaView = null;
  blackPawnBattleState = null;
  activeBattleKind = "pawn";
  const saved = blackPawnBattleRestoreState;
  blackPawnBattleRestoreState = null;
  playerModel.position.copy(saved.playerPosition);
  companionModel.position.copy(saved.companionPosition);
  world.root.visible = saved.worldVisible;
  world.scene.background = saved.background;
  const restoredCamera = cameraController.camera;
  restoredCamera.position.copy(saved.cameraPosition);
  restoredCamera.quaternion.copy(saved.cameraQuaternion);
  restoredCamera.up.copy(saved.cameraUp);
  if (Number.isFinite(saved.cameraFov) && restoredCamera.isPerspectiveCamera) restoredCamera.fov = saved.cameraFov;
  restoredCamera.updateProjectionMatrix();
  restoreBattleCameraControls(
    cameraController.controls,
    saved.cameraControls,
    saved.controlsEnabled,
    saved.controlsTarget
  );
  setCameraFollowTarget(cameraController, activeCharacterModel);
  setGameState(GAME_STATES.EXPLORATION);
  setWorldStatusBattleMode(worldStatusDisplay, false);
  setWorldControlsEnabled(explorationController, false);
  if (postBattleMessage) showLootNotification(postBattleMessage, result === "timeout" ? "warning" : "info");
  letterbox?.openAfter(1000).then(() => {
    if (result === "elimination" || result === "checkmate" || result === "stalemate") {
      startBlackBishopPostBattleDialogue(result, completedBattle);
    } else if (defeatRestart || timeoutRestart) {
      startBlackBishopBattle();
    } else if (explorationSession?.status === "active" && !getGameState().isPaused) {
      setWorldControlsEnabled(explorationController, true);
    }
  });
}

function getBlackPawnWorldStatusId(battlePieceId) {
  if (battlePieceId === "joker-pawn-battle") return "joker-pawn-player";
  if (battlePieceId === "makemake-battle") return "makemake";
  return null;
}

function getBlackPawnInventoryId(battlePieceId) {
  if (battlePieceId === "joker-pawn-battle") return "joker-pawn";
  if (battlePieceId === "makemake-battle") return "makemake";
  return null;
}

function removeBlackPawnFromWorld() {
  const mapPiece = board?.pieces?.find((piece) => piece.coordinate === BLACK_PAWN_COORDINATE);
  if (mapPiece?.model) {
    mapPiece.model.visible = false;
    mapPiece.model.parent?.remove(mapPiece.model);
    mapPiece.model = null;
  }
  if (mapPiece) {
    const parsed = parseKingdomCoordinate(BLACK_PAWN_COORDINATE, board.mapData.rows);
    if (parsed) {
      const cellIndex = parsed.row * board.mapData.cols + parsed.column;
      if (board.mapData.cells[cellIndex]?.piece) {
        board.mapData.cells[cellIndex].piece = null;
      }
    }
  }
  unregisterTileOccupant(tileOccupancy, `map-piece-${BLACK_PAWN_COORDINATE}`);
  blackPawnStoryState.defeated = true;
  blackPawnStoryState.battlePending = false;
  blackPawnStoryState.timedOut = false;
}

function grantBlackPawnStartingGCC() {
  if (!characterInventories || !itemCatalog) return false;
  const remaining = Math.max(0, 25 - (blackPawnStoryState.gccGrantedAmount ?? 0));
  if (remaining > 0) {
    const grant = addInventoryItem(characterInventories, "black-pawn-a", itemCatalog, "gcc-coin", remaining);
    blackPawnStoryState.gccGrantedAmount = (blackPawnStoryState.gccGrantedAmount ?? 0) + grant.added;
    blackPawnStoryState.gccGranted = blackPawnStoryState.gccGrantedAmount >= 25;
    refreshGlobalGCC();
    if (!grant.complete) {
      showLootNotification(`O inventário do PeãoPretoA comportou ${grant.added} de 25 GCC. Libere slots para receber o restante.`, "warning");
    }
  }
  return blackPawnStoryState.gccGrantedAmount >= 25;
}

function recruitBlackPawn({ silent = false, name = blackPawnStoryState.displayName } = {}) {
  if (blackPawnStoryState.recruited && blackPawnModel && blackPawnFollower) {
    grantBlackPawnStartingGCC();
    return true;
  }
  if (!characterInventories || !worldStatusDisplay || !board) {
    blackPawnStoryState.recruitmentAcceptedPending = true;
    return false;
  }

  const mapPiece = findMapPieceForRecruitment(BLACK_PAWN_COORDINATE);
  const model = mapPiece?.model;
  if (!model) {
    blackPawnStoryState.recruitmentAcceptedPending = true;
    if (!silent) showLootNotification("Não foi possível localizar o modelo do Peão Preto para recrutá-lo.", "warning");
    return false;
  }

  ensureCharacterInventory(characterInventories, "black-pawn-a", 2);
  grantBlackPawnStartingGCC();
  stopAmbientMovementForPiece(ambientPieceMovement, mapPiece.id);
  mapPiece.allegiance = "player";
  unregisterTileOccupant(tileOccupancy, mapPiece.id);
  unregisterTileOccupant(tileOccupancy, `map-piece-${BLACK_PAWN_COORDINATE}`);
  registerTileOccupant(tileOccupancy, "black-pawn-a", model.position);

  model.name = "PeãoPretoA";
  model.userData = {
    ...model.userData,
    pieceId: "black-pawn-a",
    characterId: "black-pawn-a",
    characterKey: "PeãoPretoA",
    pieceType: "P",
    displayName: blackPawnStoryState.displayName,
    interactable: false,
    recruited: true,
    ambientMovementEnabled: false,
    speechHeight: 2.4,
  };
  registerWorldPieceStatus(worldStatusDisplay, {
    id: "black-pawn-a",
    object: model,
    name: blackPawnStoryState.displayName,
    type: "P",
    totalXP: RECRUITABLE_ENEMY_INITIAL_XP["black-pawn-a"],
  });

  blackPawnModel = model;
  blackPawnFollower = createCompanionFollower(THREE, activeCharacterModel ?? playerModel, blackPawnModel, {
    board, tileOccupancy, actorId: "black-pawn-a", limitations, canOccupyPosition, getPartyMembers: () => getPartyMembers(),
    stepSpeed: explorationController.moveSpeed, jumpHeight: 0.42, smoothness: 5,
    getMovementSpeedMultiplier: () => getCharacterMovementMultiplier("black-pawn-a"),
  });
  blackPawnStoryState.displayName = getUniquePartyDisplayName(name ?? blackPawnStoryState.displayName, "black-pawn-a");
  model.userData.displayName = blackPawnStoryState.displayName;
  renameWorldPieceStatus(worldStatusDisplay, "black-pawn-a", blackPawnStoryState.displayName);
  blackPawnStoryState.recruited = true;
  blackPawnStoryState.defeated = false;
  let pawnATrainingReward = null;
  if (!blackPawnStoryState.recruitmentTrainingXPGranted) {
    pawnATrainingReward = awardRecruitmentTrainingXP("black-pawn-a", ["black-pawn-a"]);
    blackPawnStoryState.recruitmentTrainingXPGranted = true;
  }
  blackPawnStoryState.recruitmentAcceptedPending = false;
  refreshGlobalGCC();
  configurePartyFollowers();
  blackPawnStoryState.battlePending = false;
  refreshWorldStatusCharacterPanel(worldStatusDisplay);

  if (!silent) {
    const trainingText = pawnATrainingReward
      ? ` Cada aliado recebeu ${pawnATrainingReward.xpPerAlly} XP pela ajuda no recrutamento.`
      : "";
    showLootNotification(`${blackPawnStoryState.displayName} entrou para o grupo! Seu inventário individual já está disponível no sistema.${trainingText}`, "success");
  }
  return true;
}

function findMapPieceForRecruitment(coordinate) {
  const expectedId = `map-piece-${coordinate}`;
  return board?.pieces?.find((piece) =>
    piece.coordinate === coordinate ||
    piece.id === expectedId ||
    piece.model?.userData?.coordinate === coordinate ||
    piece.model?.userData?.pieceId === expectedId ||
    piece.model?.userData?.characterId === expectedId
  ) ?? null;
}

function recruitActTwoMapPiece(coordinate, { silent = false } = {}) {
  const config = coordinate === "|8"
    ? { key: "whiteBishop", id: "white-bishop-act-two", type: "B", name: "Bispo Branco" }
    : coordinate === "y2"
      ? { key: "whiteRook", id: "white-rook-act-two", type: "R", name: "Torre Branca" }
      : null;
  if (!config || !board || !characterInventories || !worldStatusDisplay) return false;
  const state = actTwoRecruitmentState[config.key];
  if (state.recruited && actTwoRecruitmentModels[config.key]) return true;
  const mapPiece = findMapPieceForRecruitment(coordinate);
  const model = mapPiece?.model;
  if (!model) {
    if (!silent) showLootNotification(`Não foi possível localizar a peça em ${coordinate} para recrutá-la.`, "warning");
    return false;
  }
  const displayName = state.displayName || config.name;
  ensureCharacterInventory(characterInventories, config.id, 2);
  stopAmbientMovementForPiece(ambientPieceMovement, mapPiece.id);
  mapPiece.allegiance = "player";
  unregisterTileOccupant(tileOccupancy, mapPiece.id);
  unregisterTileOccupant(tileOccupancy, `map-piece-${coordinate}`);
  registerTileOccupant(tileOccupancy, config.id, model.position);
  const parsed = parseKingdomCoordinate(coordinate, board.mapData.rows);
  if (parsed) {
    const index = parsed.row * board.mapData.cols + parsed.column;
    if (board.mapData.cells[index]?.piece) board.mapData.cells[index].piece = null;
  }
  mapPiece.id = config.id;
  model.name = displayName;
  model.userData = {
    ...model.userData,
    pieceId: config.id, characterId: config.id, characterKey: displayName,
    displayName, pieceType: config.type, interactable: false, recruited: true,
    ambientMovementEnabled: false, speechHeight: 2.6,
  };
  registerWorldPieceStatus(worldStatusDisplay, {
    id: config.id, object: model, name: displayName, type: config.type, totalXP: 0,
  });
  const follower = createCompanionFollower(THREE, activeCharacterModel ?? playerModel, model, {
    board, tileOccupancy, actorId: config.id, limitations, canOccupyPosition,
    getPartyMembers: () => getPartyMembers(),
    stepSpeed: explorationController.moveSpeed, jumpHeight: 0.42, smoothness: 5,
    getMovementSpeedMultiplier: () => getCharacterMovementMultiplier(config.id),
  });
  state.recruited = true;
  state.displayName = displayName;
  actTwoRecruitmentModels[config.key] = model;
  actTwoRecruitmentFollowers[config.key] = follower;
  configurePartyFollowers();
  refreshGlobalGCC();
  refreshWorldStatusCharacterPanel(worldStatusDisplay);
  if (!silent) {
    showLootNotification(`${displayName} entrou para o Bando!`, "success");
    audioEvents?.play("itemFound");
    saveCurrentCampaign(interfaceUI?.notifications);
  }
  return true;
}

function recruitBlackHorse(characterId, { silent = false, restoring = false } = {}) {
  const config = BLACK_HORSE_CONFIG[characterId];
  const horseState = blackHorseStoryState?.[characterId];
  if (!config || !horseState || !characterInventories || !worldStatusDisplay || !board) return false;

  const mapPiece = findMapPieceForRecruitment(config.coordinate);
  if (!mapPiece?.model) {
    if (!silent) showLootNotification("Não foi possível localizar o cavalo no mapa.", "warning");
    return false;
  }

  if (!horseState.recruited && !restoring) {
    const requiredFood = config.foodQuantity;
    const foodOwnerId = getActiveCharacterId();
    const availableFood = countInventoryItem(characterInventories, foodOwnerId, config.foodId);
    if (availableFood < requiredFood) {
      if (!silent) showLootNotification(
        `Você precisa de ${requiredFood} unidade(s) de ${config.foodName.toLocaleLowerCase("pt-BR")} no inventário de quem está entregando.`,
        "warning"
      );
      return false;
    }

    const removed = removeInventoryItem(
      characterInventories, foodOwnerId, itemCatalog, config.foodId, requiredFood
    );
    if (removed.removed !== requiredFood) {
      if (removed.removed > 0) {
        addInventoryItem(characterInventories, foodOwnerId, itemCatalog, config.foodId, removed.removed);
      }
      if (!silent) showLootNotification("Não foi possível concluir a entrega; os alimentos foram devolvidos.", "warning");
      refreshWorldStatusCharacterPanel(worldStatusDisplay);
      return false;
    }
    refreshWorldStatusCharacterPanel(worldStatusDisplay);
  }

  const model = mapPiece.model;
  const displayName = restoring
    ? horseState.displayName || config.displayName
    : getUniquePartyDisplayName(horseState.displayName || config.displayName, characterId);
  ensureCharacterInventory(characterInventories, characterId, 2);
  if (!horseState.gccGranted) {
    const grant = addInventoryItem(characterInventories, characterId, itemCatalog, "gcc-coin", config.gcc);
    if (!grant.complete) {
      if (!silent) showLootNotification("O inventário do cavalo não comportou as 15 GCC.", "warning");
      return false;
    }
    horseState.gccGranted = true;
  }

  markBlackHorseRecruited(blackHorseStoryState, characterId);
  horseState.displayName = displayName;
  stopAmbientMovementForPiece(ambientPieceMovement, mapPiece.id);
  mapPiece.allegiance = "player";
  unregisterTileOccupant(tileOccupancy, mapPiece.id);
  unregisterTileOccupant(tileOccupancy, `map-piece-${config.coordinate}`);
  registerTileOccupant(tileOccupancy, characterId, model.position);
  model.name = displayName;
  model.userData = {
    ...model.userData,
    pieceId: characterId,
    characterId,
    characterKey: displayName,
    displayName,
    pieceType: "N",
    interactable: false,
    recruited: true,
    ambientMovementEnabled: false,
    speechHeight: 2.8,
  };
  registerWorldPieceStatus(worldStatusDisplay, {
    id: characterId, object: model, name: displayName, type: "N",
    totalXP: config.xp,
  });

  const previousFollower = characterId === "black-horse-a" ? blackHorseAFollower : blackHorseBFollower;
  if (previousFollower?.status === "active") stopCompanionFollower(previousFollower);
  const follower = createCompanionFollower(THREE, activeCharacterModel ?? playerModel, model, {
    board, tileOccupancy, actorId: characterId, limitations, canOccupyPosition, getPartyMembers: () => getPartyMembers(),
    stepSpeed: explorationController.moveSpeed, jumpHeight: 0.42, smoothness: 5,
    getMovementSpeedMultiplier: () => getCharacterMovementMultiplier(characterId),
  });
  if (characterId === "black-horse-a") {
    blackHorseAModel = model;
    blackHorseAFollower = follower;
  } else {
    blackHorseBModel = model;
    blackHorseBFollower = follower;
  }
  configurePartyFollowers();
  refreshGlobalGCC();
  refreshWorldStatusCharacterPanel(worldStatusDisplay);
  if (!silent) {
    showLootNotification(`${displayName} aceitou os alimentos e entrou para o Bando! Nível 4, 40 XP, 3 de maestria e 15 GCC.`, "success");
    audioEvents?.play("itemFound");
  }
  return true;
}

function recruitBlackBishopAndPawnB({
  silent = false,
  bishopName = blackBishopStoryState.displayName,
  pawnBName = blackBishopStoryState.pawnBName,
  includePawnB = !blackPawnBStoryState.defeated,
} = {}) {
  if (!characterInventories || !worldStatusDisplay || !board) return false;
  const bishopMapPiece = findMapPieceForRecruitment(BLACK_BISHOP_COORDINATE);
  const pawnBMapPiece = includePawnB ? findMapPieceForRecruitment("y10") : null;
  if (!bishopMapPiece?.model) {
    if (!silent) showLootNotification("Não foi possível localizar o modelo do Bispo Preto para concluir o recrutamento.", "warning");
    return false;
  }
  // O recrutamento do Bispo não pode falhar porque o Peão B está ausente.
  const recruitPawnB = Boolean(includePawnB && pawnBMapPiece?.model);
  if (includePawnB && !recruitPawnB && !silent) {
    showLootNotification("O Bispo entrará no grupo, mas não foi possível localizar o Peão Preto B.", "warning");
  }

  const bishopDisplayName = getUniquePartyDisplayName(bishopName ?? "Bispo Preto A", "black-bishop-a");
  const pawnDisplayName = recruitPawnB
    ? getUniquePartyDisplayName(pawnBName ?? "Peão Preto B", "black-pawn-b", [bishopDisplayName])
    : String(pawnBName ?? "Peão Preto B").trim().replace(/\s+/g, " ") || "Peão Preto B";

  const registerRecruitedMapPiece = (mapPiece, coordinate, characterId, displayName, type, totalXP) => {
    const model = mapPiece.model;
    stopAmbientMovementForPiece(ambientPieceMovement, mapPiece.id);
    mapPiece.allegiance = "player";
    unregisterTileOccupant(tileOccupancy, mapPiece.id);
    unregisterTileOccupant(tileOccupancy, `map-piece-${coordinate}`);
    registerTileOccupant(tileOccupancy, characterId, model.position);
    model.name = displayName;
    model.userData = {
      ...model.userData,
      pieceId: characterId,
      characterId,
      characterKey: displayName,
      pieceType: type,
      displayName,
      interactable: false,
      recruited: true,
      ambientMovementEnabled: false,
      speechHeight: 2.4,
    };
    registerWorldPieceStatus(worldStatusDisplay, {
      id: characterId, object: model, name: displayName, type, totalXP,
      strengthLevel: characterId === "black-bishop-a" ? 3 : 0,
    });
    const follower = createCompanionFollower(THREE, activeCharacterModel ?? playerModel, model, {
      board, tileOccupancy, actorId: characterId, limitations, canOccupyPosition, getPartyMembers: () => getPartyMembers(),
      stepSpeed: explorationController.moveSpeed, jumpHeight: 0.42,
      smoothness: 5,
      getMovementSpeedMultiplier: () => getCharacterMovementMultiplier(characterId),
    });
    return { model, follower };
  };

  ensureCharacterInventory(characterInventories, "black-bishop-a", 3);
  if (recruitPawnB) ensureCharacterInventory(characterInventories, "black-pawn-b", 2);

  if (!blackBishopStoryState.rewardsGranted) {
    const bishopCoins = 45 + (blackBishopStoryState.fishPurchased ? 3 : 0) +
      (blackBishopStoryState.breadPurchased ? 2 : 0);
    addInventoryItem(characterInventories, "black-bishop-a", itemCatalog, "gcc-coin", bishopCoins);
    if (!blackBishopStoryState.fishPurchased) {
      addInventoryItem(characterInventories, "black-bishop-a", itemCatalog, "fish", 2);
    }
    if (!blackBishopStoryState.breadPurchased) {
      addInventoryItem(characterInventories, "black-bishop-a", itemCatalog, "bread", 1);
    }
    if (recruitPawnB) {
      addInventoryItem(characterInventories, "black-pawn-b", itemCatalog, "gcc-coin", 10);
    }
    blackBishopStoryState.rewardsGranted = true;
  }

  if (!blackBishopStoryState.recruited || !blackBishopModel) {
    const recruited = registerRecruitedMapPiece(
      bishopMapPiece, BLACK_BISHOP_COORDINATE, "black-bishop-a", bishopDisplayName, "B",
      RECRUITABLE_ENEMY_INITIAL_XP["black-bishop-a"]
    );
    blackBishopModel = recruited.model;
    blackBishopFollower = recruited.follower;
  }
  blackBishopStoryState.displayName = bishopDisplayName;
  blackBishopStoryState.recruited = true;
  blackBishopStoryState.defeated = false;
  const recruitmentTrainingRewards = [];
  const newlyRecruitedIds = ["black-bishop-a", ...(recruitPawnB ? ["black-pawn-b"] : [])];
  if (!blackBishopStoryState.bishopTrainingXPGranted) {
    recruitmentTrainingRewards.push(awardRecruitmentTrainingXP("black-bishop-a", newlyRecruitedIds));
    blackBishopStoryState.bishopTrainingXPGranted = true;
  }

  if (recruitPawnB && (!blackBishopStoryState.pawnBRecruited || !blackPawnBModel)) {
    const recruited = registerRecruitedMapPiece(
      pawnBMapPiece, "y10", "black-pawn-b", pawnDisplayName, "P",
      RECRUITABLE_ENEMY_INITIAL_XP["black-pawn-b"]
    );
    blackPawnBModel = recruited.model;
    blackPawnBFollower = recruited.follower;
    blackPawnBStoryState.recruited = true;
    blackPawnBStoryState.displayName = pawnDisplayName;
    blackBishopStoryState.pawnBRecruited = true;
  }
  if (recruitPawnB && !blackBishopStoryState.pawnBTrainingXPGranted) {
    recruitmentTrainingRewards.push(awardRecruitmentTrainingXP("black-pawn-b", newlyRecruitedIds));
    blackBishopStoryState.pawnBTrainingXPGranted = true;
  }
  configurePartyFollowers();
  refreshGlobalGCC();
  refreshWorldStatusCharacterPanel(worldStatusDisplay);
  if (!silent) {
    const trainingText = recruitmentTrainingRewards.length
      ? ` Recompensas de adestramento: ${recruitmentTrainingRewards.map((reward) => `${reward.xpPerAlly} XP por aliado`).join(" e ")}.`
      : "";
    showLootNotification(recruitPawnB
      ? `${bishopDisplayName} e ${pawnDisplayName} entraram no grupo! Os inventários dos dois foram adicionados.${trainingText}`
      : `${bishopDisplayName} entrou no grupo! O Peão Preto B não estava disponível para recrutamento.${trainingText}`,
      "success");
  }
  return true;
}

function getBattleCharacterId(piece) {
  const raw = piece?.attributes?.characterId;
  if (raw && getPartyMembers().some((member) => member.id === raw)) return raw;
  const id = String(piece?.id ?? "");
  if (id === "joker-pawn-battle" || id === "joker-pawn-player") return "joker-pawn";
  if (id === "makemake-battle" || id === "makemake") return "makemake";
  if (id.startsWith("black-pawn-a")) return "black-pawn-a";
  if (id.startsWith("black-pawn-b")) return "black-pawn-b";
  if (id.startsWith("black-bishop-a")) return "black-bishop-a";
  return null;
}
function getBattleStatusId(characterId) {
  return characterId === "joker-pawn" ? "joker-pawn-player" : characterId;
}
function awardBattleCaptureRewards(battle) {
  if (!battle?.pieces || !battle.metadata) return [];
  const rewarded = new Set(battle.metadata.rewardedCaptureIds ?? []);
  const partyIds = getPartyMembers().map((member) => member.id);
  const rewards = [];
  for (const defeatedPiece of battle.pieces) {
    if (defeatedPiece.status !== "captured" || !defeatedPiece.capturedBy || rewarded.has(defeatedPiece.id)) continue;
    const eliminatorPiece = battle.pieces.find((piece) => piece.id === defeatedPiece.capturedBy);
    const eliminatorCharacterId = getBattleCharacterId(eliminatorPiece);
    if (!eliminatorCharacterId || defeatedPiece.color === eliminatorPiece?.color || !partyIds.includes(eliminatorCharacterId)) continue;

    const defaults = { pawn: [5, 3], knight: [12, 8], bishop: [12, 8], rook: [18, 12], queen: [30, 20], king: [40, 30] };
    const [defaultXP, defaultGCC] = defaults[defeatedPiece.type] ?? [0, 0];
    const storedXP = Number(defeatedPiece.attributes?.storedXP ?? defeatedPiece.attributes?.rewardXP ?? defaultXP);
    const storedGCC = Number(defeatedPiece.attributes?.storedGCC ?? defeatedPiece.attributes?.rewardGCC ?? defaultGCC);
    const eliminatorStatusId = getBattleStatusId(eliminatorCharacterId);
    const reward = calculateEliminationXP(
      eliminatorStatusId, partyIds.map(getBattleStatusId), storedXP, storedGCC
    );
    for (const allocation of reward.allocations) {
      if (allocation.xp > 0) addWorldPieceXP(worldStatusDisplay, allocation.characterId, allocation.xp);
    }
    const coins = reward.gcc > 0
      ? addInventoryItem(characterInventories, eliminatorCharacterId, itemCatalog, "gcc-coin", reward.gcc)
      : { added: 0, remaining: 0, complete: true };
    rewarded.add(defeatedPiece.id);
    rewards.push({
      capturedPieceId: defeatedPiece.id, eliminatorCharacterId,
      xp: reward.totalStoredXP, gcc: reward.gcc, allocations: reward.allocations,
      coins,
    });
    if (!coins.complete) showLootNotification(`${coins.remaining} GCC não couberam no inventário de ${eliminatorCharacterId}.`, "warning");
    const eliminatorXP = reward.allocations.find((entry) => entry.characterId === eliminatorStatusId)?.xp ?? 0;
    showLootNotification(`${eliminatorCharacterId} eliminou ${defeatedPiece.name ?? defeatedPiece.id}: +${eliminatorXP} XP e ${coins.added ?? 0} GCC. XP compartilhado com o bando!`, "success");
  }
  if (rewards.length) {
    battle.metadata = {
      ...battle.metadata,
      rewardedCaptureIds: [...rewarded],
      eliminationRewards: [...(battle.metadata.eliminationRewards ?? []), ...rewards],
    };
    refreshGlobalGCC();
    refreshWorldStatusCharacterPanel(worldStatusDisplay);
  }
  return rewards;
}

function awardBlackPawnCheckmateRewards(battle) {
  const battleToStatusId = new Map([
    ["joker-pawn-battle", "joker-pawn-player"],
    ["makemake-battle", "makemake"],
  ]);
  const contributors = [...new Set((battle?.moveHistory ?? [])
    .filter((entry) => entry.playedBy === "white")
    .map((entry) => battleToStatusId.get(entry.pieceId))
    .filter(Boolean))];
  const reward = calculateBlackPawnCheckmateXP(contributors);
  for (const allocation of reward.allocations) {
    addWorldPieceXP(worldStatusDisplay, allocation.characterId, allocation.xp);
  }
  refreshGlobalGCC();
  return reward;
}

function startBlackPawnPostBattleDialogue(result) {
  if (!interfaceUI?.dialogs) return;
  if (result === "elimination") {
    startDialogue(interfaceUI.dialogs, {
      id: "black-pawn-elimination-result",
      startId: "makemake-finally",
      nodes: [
        { id: "makemake-finally", speaker: "Makemake", text: "Finalmente...", nextId: "joker-brutal" },
        { id: "joker-brutal", speaker: "Joker Pawn", text: "... ok, isso foi brutal" },
      ],
    });
    return;
  }
  if (result === "checkmate" || result === "stalemate") {
    startDialogue(interfaceUI.dialogs, getBlackPawnRecruitmentDialogue());
  }
}

function finishBlackPawnBattle(result) {
  if (!blackPawnArenaView || !blackPawnBattleRestoreState) return;
  if (result === "timeout") {
    markBlackPawnTimeout(blackPawnStoryState);
    blackPawnArenaView.showTimeoutPresentation("O tempo acabou... O Peão Preto continua no mapa.", {
      onRestart: () => finishBlackPawnBattle("timeout-restart"),
      onExit: () => finishBlackPawnBattle("timeout-exit"),
    });
    return;
  }
  if (result === "defeat") {
    blackPawnArenaView.showDefeatPresentation(
      "Sua jogada deixou Joker Pawn ou Makemake em ameaça. A batalha foi interrompida.",
      {
        onRestart: () => finishBlackPawnBattle("defeat-restart"),
        onExit: () => finishBlackPawnBattle("defeat-exit"),
      }
    );
    return;
  }
  const defeatRestart = result === "defeat-restart";
  const defeatExit = result === "defeat-exit";
  const timeoutRestart = result === "timeout-restart";
  const timeoutExit = result === "timeout-exit";
  if (result === "checkmate" && !battleVictoryPresentationPending) {
    battleVictoryPresentationPending = true;
    blackPawnArenaView.showVictoryPresentation("VITÓRIA! Joker Pawn e Makemake venceram!\nRecrutamento disponível!", 5);
    // A contagem começa imediatamente; a animação continua em paralelo.
    // O encerramento sincroniza a posição final antes de destruir a arena.
    globalThis.setTimeout(() => { finishBlackPawnBattle(result); }, 5000);
    return;
  }
  letterbox?.close();

  const completedBattle = blackPawnBattleState;
  let postBattleMessage = null;

  if (result === "timeout") {
    postBattleMessage = "Tempo esgotado! O confronto terminou em empate. Na próxima interação, a batalha recomeçará.";
  } else if (timeoutRestart) {
    postBattleMessage = "Nova tentativa iniciada.";
  } else if (timeoutExit) {
    postBattleMessage = "Você saiu da batalha. O Peão Preto continua no mapa.";
  } else if (result === "elimination") {
    blackPawnStoryState.battlePending = false;
    const rewards = completedBattle?.metadata?.eliminationRewards ?? [];
    postBattleMessage = `Vitória por captura! ${rewards.length} eliminação(ões) recompensada(s) durante a batalha.`;
  } else if (result === "checkmate" || result === "stalemate") {
    const reward = awardBlackPawnCheckmateRewards(completedBattle);
    blackPawnStoryState.battlePending = false;
    blackPawnStoryState.checkmated = true;
    const victoryType = result === "stalemate" ? "Afogamento" : "Xeque-mate consecutivo";
    postBattleMessage = `${victoryType}! Cada aliado que participou com jogadas recebeu 10% do XP do Peão Preto: ${reward.allocations.map((entry) => `${entry.characterId}: ${entry.xp} XP`).join(", ") || "nenhum XP distribuído"}.`;
  } else if (defeatRestart) {
    postBattleMessage = "Nova tentativa iniciada.";
  } else if (defeatExit) {
    postBattleMessage = "Você saiu da batalha. O Peão Preto continua no mapa.";
  }

  blackPawnArenaView.snapToBattleState(blackPawnBattleState);
  blackPawnArenaView.destroy();
  blackPawnArenaView = null;
  blackPawnBattleState = null;

  const saved = blackPawnBattleRestoreState;
  blackPawnBattleRestoreState = null;
  playerModel.position.copy(saved.playerPosition);
  companionModel.position.copy(saved.companionPosition);
  world.root.visible = saved.worldVisible;
  world.scene.background = saved.background;
  const camera = cameraController.camera;
  camera.position.copy(saved.cameraPosition);
  camera.quaternion.copy(saved.cameraQuaternion);
  camera.up.copy(saved.cameraUp);
  if (Number.isFinite(saved.cameraFov) && camera.isPerspectiveCamera) camera.fov = saved.cameraFov;
  camera.updateProjectionMatrix();

  restoreBattleCameraControls(
    cameraController.controls,
    saved.cameraControls,
    saved.controlsEnabled,
    saved.controlsTarget
  );
  setCameraFollowTarget(cameraController, activeCharacterModel);
  setGameState(GAME_STATES.EXPLORATION);
  setWorldStatusBattleMode(worldStatusDisplay, false);
  setWorldControlsEnabled(explorationController, false);
  if (postBattleMessage) {
    showLootNotification(postBattleMessage, result === "timeout" ? "warning" : "info");
  }
  letterbox?.openAfter(1000).then(() => {
    if (result === "elimination" || result === "checkmate" || result === "stalemate") {
      startBlackPawnPostBattleDialogue(result);
    } else if (defeatRestart || timeoutRestart) {
      startBlackPawnBattle();
    } else if (explorationSession?.status === "active" && !getGameState().isPaused) {
      setWorldControlsEnabled(explorationController, true);
    }
  });
}

function isBlackBishopAwayFromSanctuaryDoor() {
  if (blackBishopStoryState.defeated || blackBishopStoryState.recruited) return true;
  const bishop = blackBishopModel ?? findMapPieceForRecruitment(BLACK_BISHOP_COORDINATE)?.model;
  if (!bishop?.position || !board?.getWorldPosition) return false;
  const home = board.getWorldPosition(BLACK_BISHOP_COORDINATE, bishop.position.y);
  if (!home) return false;
  const dx = bishop.position.x - home.x;
  const dz = bishop.position.z - home.z;
  return Math.hypot(dx, dz) > board.tileSize * 0.45;
}

function canUseKingdomDoor(coordinate) {
  // A porta atrás do Bispo (x8) permanece selada enquanto ele ainda
  // guarda a entrada em x9. Qualquer uma das três condições a libera.
  if (String(coordinate ?? "").toLowerCase() !== "x8") return true;
  return isBlackBishopAwayFromSanctuaryDoor();
}

function handleGameStateChange(state, ui) {
  if (state.current !== GAME_STATES.EXPLORATION || state.isPaused) clearExplorationMoveMarkers();
  const wasPaused = previousGameState.isPaused;
  const previousState = previousGameState.current;

  if (state.current === GAME_STATES.EXPLORATION) {
    if (previousState !== GAME_STATES.EXPLORATION) {
      audioEvents?.play("adventureStart");
      if (previousState === GAME_STATES.MAIN_MENU) showPhaseIntro(phaseProgression.phase, phaseProgression.act);
    } else if (!wasPaused && state.isPaused) {
      audioEvents?.play("pause");
    } else if (wasPaused && !state.isPaused) {
      audioEvents?.play("resume");
    }
    if (!explorationSession) {
      explorationSession = createExploration({
        THREE,
        world,
        controller: explorationController,
        camera: cameraController.camera,
        limitations,
        character: activeCharacterModel,
        board,
        tileOccupancy,
        actorId: getActiveCharacterId(),
        options: {
          tileSize: board.tileSize,
          getMovementSpeedMultiplier: () => getCharacterMovementMultiplier(
            getActiveStatusId()
          ),
          canUseDoor: canUseKingdomDoor,
        },
      });
      explorationSessionsByCharacter.clear();
      explorationSessionsByCharacter.set(activeCharacterId, explorationSession);
      explorationControllersByCharacter.clear();
      refreshExplorationMoveMarkers();
      notify(ui.notifications, "Joker Pawn e Makemake chegaram ao Reino do Xadrez.", {
        type: NOTIFICATION_TYPES.SUCCESS,
        title: "Aventura iniciada",
      });
    }

    if (state.isPaused) pauseExploration(explorationSession);
    else resumeExploration(explorationSession);
    previousGameState = { current: state.current, isPaused: state.isPaused };
    return;
  }

  // Ao sair da exploração, interrompe a sessão atual. Uma futura
  // transição para batalha poderá criar seu próprio ciclo de atualização.
  if (explorationSession) {
    stopExploration(explorationSession);
    explorationSession = null;
  }

  if (previousState !== state.current && state.current === GAME_STATES.GAME_OVER) {
    audioEvents?.play("checkmate");
  }
  previousGameState = { current: state.current, isPaused: state.isPaused };
}

function getActiveCharacterId() {
  return activeCharacterId;
}

function getActiveStatusId() {
  return activeCharacterId === "joker-pawn" ? "joker-pawn-player" : activeCharacterId;
}

function getPartyMembers() {
  const members = [
    { id: "joker-pawn", model: playerModel },
    { id: "makemake", model: companionModel },
    ...(blackPawnStoryState.recruited ? [{ id: "black-pawn-a", model: blackPawnModel }] : []),
    ...(blackBishopStoryState.recruited ? [{ id: "black-bishop-a", model: blackBishopModel }] : []),
    ...((blackPawnBStoryState.recruited || blackBishopStoryState.pawnBRecruited)
      ? [{ id: "black-pawn-b", model: blackPawnBModel }] : []),
    ...(blackHorseStoryState["black-horse-a"].recruited ? [{ id: "black-horse-a", model: blackHorseAModel }] : []),
    ...(blackHorseStoryState["black-horse-b"].recruited ? [{ id: "black-horse-b", model: blackHorseBModel }] : []),
    ...(actTwoRecruitmentState.whiteBishop.recruited ? [{ id: "white-bishop-act-two", model: actTwoRecruitmentModels.whiteBishop }] : []),
    ...(actTwoRecruitmentState.whiteRook.recruited ? [{ id: "white-rook-act-two", model: actTwoRecruitmentModels.whiteRook }] : []),
  ];
  // Um aliado recrutado sem modelo é uma inconsistência real: não deve sumir
  // silenciosamente do ciclo Q nem dos sistemas de administração do grupo.
  if (whitePawnArmyState.recruited) {
    whitePawnArmyModels.forEach((model, index) => {
      if (model?.position) members.push({ id: `white-pawn-army-${index + 1}`, model });
    });
  }
  return members.filter((member) => member.model?.position && member.model.visible !== false);
}

function getPartyMemberBySpeaker(speaker) {
  const normalized = String(speaker ?? "").trim().toLocaleLowerCase("pt-BR");
  if (!normalized) return null;
  const resolvedId = resolvePartyCharacterIdBySpeaker(speaker);
  return getPartyMembers().find((member) =>
    member.id === resolvedId ||
    getPartyMemberDisplayName(member.id).trim().toLocaleLowerCase("pt-BR") === normalized
  ) ?? null;
}

function getPartyInterjectionText(member, npcSpeaker, partyCount) {
  const authored = {
    "black-pawn-a": [
      "Não confio muito nessa peça ainda. Vamos ouvir, mas ficar atentos.",
      "Antes de acreditar nele, prefiro observar suas atitudes.",
      "Espero que essa conversa seja útil. Não gosto de perder tempo.",
    ],
    "black-bishop-a": [
      "Sugiro ouvir todos os detalhes antes de tirar uma conclusão.",
      "Há algo interessante nessa conversa. Uma análise cuidadosa será útil.",
      "A prudência recomenda que não nos precipitemos.",
    ],
    "black-pawn-b": [
      "Será que ele também já discutiu com uma porta?",
      "Tenho uma pergunta... alguém aqui sabe o que uma nuvem pensa?",
      "Não sei o que está acontecendo, mas parece importante.",
    ],
    "black-horse-a": [
      "Vou ouvir. Mas espero que não seja uma conversa interminável.",
      "Se precisarem de mim, estarei pronto para agir.",
      "Uma conversa em grupo... quantos somos mesmo?",
    ],
    "black-horse-b": [
      "Com tanta gente aqui, alguém certamente terá uma boa pergunta.",
      "Vamos deixar a peça falar. Por enquanto.",
      "Estou prestando atenção. Até demais, talvez.",
    ],
  };
  const army = /^white-pawn-army-(\d+)$/.exec(member.id);
  const armyLines = [
    "Estamos todos ouvindo. Pode continuar.",
    "Só para avisar: o grupo inteiro está prestando atenção.",
    "Alguém deveria anotar isso. Eu não trouxe papel.",
    "Com tanta gente reunida, esta conversa vai longe.",
  ];
  const choices = authored[member.id] ?? (army
    ? [armyLines[(Number(army[1]) - 1) % armyLines.length]]
    : ["Ainda não conheço essa peça. Melhor ouvir antes de confiar."]);
  const line = choices[Math.floor(Math.random() * choices.length)];
  return String(npcSpeaker ?? "").trim() ? line : line + " Somos " + partyCount + " no grupo, afinal.";
}

function appendPartyInterjections(dialogueSession, npcSpeaker, anchorId, originalNextId) {
  if (!dialogueSession || dialogueSession.partyInterjectionsAdded || !originalNextId) return originalNextId;
  if (getPartyMemberBySpeaker(npcSpeaker)) return originalNextId;
  const allies = getPartyMembers().filter((member) =>
    !["joker-pawn", "makemake"].includes(member.id) && member.model?.position
  );
  if (!allies.length) return originalNextId;
  let nextId = originalNextId;
  const safePart = (value) => String(value ?? "dialogue")
    .toLocaleLowerCase("pt-BR")
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+|-+$/g, "") || "dialogue";
  for (let index = allies.length - 1; index >= 0; index -= 1) {
    const member = allies[index];
    const baseId = "party-interjection-" + safePart(anchorId) + "-" + safePart(member.id);
    let nodeId = baseId, suffix = 2;
    while (dialogueSession.nodes.has(nodeId)) nodeId = baseId + "-" + suffix++;
    dialogueSession.nodes.set(nodeId, {
      id: nodeId,
      speaker: getPartyMemberDisplayName(member.id),
      text: getPartyInterjectionText(member, npcSpeaker, allies.length),
      lookAt: String(npcSpeaker),
      _lookAtExplicit: true,
      partyMemberId: member.id,
      partyInterjection: true,
      nextId,
    });
    nextId = nodeId;
  }
  dialogueSession.partyInterjectionsAdded = true;
  return nextId;
}

const BATTLE_ENEMY_CHARACTER_IDS = Object.freeze({
  "black-pawn-r14": "black-pawn-a",
  "black-bishop-x9": "black-bishop-a",
  "black-pawn-y10": "black-pawn-b",
  "black-horse-a-battle": "black-horse-a",
  "black-horse-b-battle": "black-horse-b",
});

function addPartyAlliesToBattle(battle) {
  if (!battle?.board?.files || !battle?.board?.ranks || !Array.isArray(battle.pieces)) {
    throw new Error("Não foi possível preparar o Bando: a arena não possui um tabuleiro válido.");
  }
  const files = typeof battle.board.files === "string"
    ? [...battle.board.files] : [...battle.board.files].map(String);
  const ranks = typeof battle.board.ranks === "string"
    ? [...battle.board.ranks] : [...battle.board.ranks].map(String);
  const blocked = new Set((battle.board.obstacles ?? []).map((obstacle) => obstacle.square));
  const activeSquares = Array.isArray(battle.board.activeSquares) ? new Set(battle.board.activeSquares) : null;
  const occupied = new Set(battle.pieces
    .filter((piece) => piece.status === "active" && piece.position)
    .map((piece) => piece.position));
  const representedCharacterIds = new Set(battle.pieces
    .map((piece) => piece.attributes?.characterId)
    .filter(Boolean));
  const party = getPartyMembers().filter((member) =>
    !["joker-pawn", "makemake"].includes(member.id) &&
    !representedCharacterIds.has(member.id)
  );
  const addedPieces = [];

  for (const member of party) {
    const alreadyOnEnemySide = battle.pieces.some((piece) =>
      BATTLE_ENEMY_CHARACTER_IDS[piece.id] === member.id
    );
    if (alreadyOnEnemySide) continue;

    const position = ranks.flatMap((rank) => files.map((file) => file + rank))
      .find((square) => (!activeSquares || activeSquares.has(square)) && !blocked.has(square) && !occupied.has(square));
    if (!position) {
      throw new Error("Não há casas livres suficientes para posicionar todos os aliados do Bando nesta arena.");
    }

    const type = member.id.includes("horse") ? "knight"
      : member.id.includes("bishop") ? "bishop" : "pawn";
    const characterModelId = type === "knight" ? "horse" : type;
    const isDarkAlly = member.id.startsWith("black-");
    const pieceId = `party-${member.id}-battle`;
    const piece = {
      id: pieceId,
      type,
      color: "white",
      position,
      name: getPartyMemberDisplayName(member.id),
      status: "active",
      capturedBy: null,
      attributes: {
        characterId: member.id,
        characterModelId,
        primaryColor: isDarkAlly ? 0x181818 : 0xe9e5dc,
        accentColor: isDarkAlly ? 0x050505 : 0xb8b0a2,
        arenaId: battle.metadata?.arenaId ?? battle.id,
        isPartyAlly: true,
        ...(type === "pawn" ? { movementDirection: 1, hasReversedDirection: false } : {}),
      },
    };
    addedPieces.push(piece);
    occupied.add(position);
    representedCharacterIds.add(member.id);
  }

  if (!addedPieces.length) return battle;
  return {
    ...battle,
    pieces: [...battle.pieces, ...addedPieces],
    metadata: {
      ...battle.metadata,
      participantCharacterIds: [...new Set([
        ...(battle.metadata?.participantCharacterIds ?? ["joker-pawn", "makemake"]),
        ...addedPieces.map((piece) => piece.attributes.characterId),
      ])],
      partyBattlePieceIds: addedPieces.map((piece) => piece.id),
      // Registra também as casas iniciais dos aliados adicionados após createBattle.
      initialPiecePositions: Object.fromEntries(
        [...battle.pieces, ...addedPieces].map((piece) => [piece.id, piece.position])
      ),
    },
  };
}

function ensureCharacterExplorationSession(characterId) {
  const member = getPartyMembers().find((entry) => entry.id === characterId);
  if (!member?.model || explorationSession?.status !== "active") return null;
  if (characterId === activeCharacterId) {
    const staleSession = explorationSessionsByCharacter.get(characterId);
    if (staleSession && staleSession !== explorationSession) stopExploration(staleSession);
    explorationSessionsByCharacter.set(characterId, explorationSession);
    return explorationSession;
  }
  const existing = explorationSessionsByCharacter.get(characterId);
  if (existing?.status === "active" && existing.character === member.model) return existing;

  const controller = createWorldController({ moveSpeed: 4, runMultiplier: 1.7 });
  const session = createExploration({
    THREE, world, controller, camera: cameraController.camera, limitations,
    character: member.model, board, tileOccupancy, actorId: characterId,
    options: {
      tileSize: board.tileSize,
      skipWorldUpdate: true,
      getMovementSpeedMultiplier: () => getCharacterMovementMultiplier(
        characterId === "joker-pawn" ? "joker-pawn-player" : characterId
      ),
      canUseDoor: canUseKingdomDoor,
    },
  });
  explorationControllersByCharacter.set(characterId, controller);
  explorationSessionsByCharacter.set(characterId, session);
  return session;
}

function awardRecruitmentTrainingXP(enemyCharacterId, excludedCharacterIds = []) {
  const initialTotalXP = RECRUITABLE_ENEMY_INITIAL_XP[enemyCharacterId];
  if (!Number.isFinite(initialTotalXP)) {
    throw new Error(`XP inicial não configurado para ${enemyCharacterId}.`);
  }
  // Reconstrói nível + XP restante para calcular o total acumulado real.
  const enemyProgression = createCharacterProgressionFromTotalXP(initialTotalXP);
  const convertedTotalXP = getTotalCharacterExperience(enemyProgression);
  const xpPerAlly = roundCharacterExperience(convertedTotalXP * 0.1);
  const excluded = new Set(excludedCharacterIds);
  const allocations = [];

  for (const member of getPartyMembers()) {
    if (excluded.has(member.id)) continue;
    const statusId = member.id === "joker-pawn" ? "joker-pawn-player" : member.id;
    addWorldPieceXP(worldStatusDisplay, statusId, xpPerAlly);
    allocations.push({ characterId: member.id, xp: xpPerAlly });
  }

  refreshGlobalGCC();
  return { enemyCharacterId, convertedTotalXP, xpPerAlly, allocations };
}

function getPartyFollowerSessions() {
  // A lista de seguidores é derivada diretamente dos aliados recrutados.
  // Não depende do ciclo de seleção/controlabilidade da equipe.
  const recruitedModels = [
    blackPawnStoryState.recruited ? blackPawnModel : null,
    blackBishopStoryState.recruited ? blackBishopModel : null,
    (blackPawnBStoryState.recruited || blackBishopStoryState.pawnBRecruited)
      ? blackPawnBModel : null,
    actTwoRecruitmentState.whiteBishop.recruited ? actTwoRecruitmentModels.whiteBishop : null,
    actTwoRecruitmentState.whiteRook.recruited ? actTwoRecruitmentModels.whiteRook : null,
  ].filter(Boolean);
  if (blackHorseStoryState["black-horse-a"].recruited) recruitedModels.push(blackHorseAModel);
  if (blackHorseStoryState["black-horse-b"].recruited) recruitedModels.push(blackHorseBModel);
  return [
    blackPawnFollower, blackBishopFollower, blackPawnBFollower, blackHorseAFollower, blackHorseBFollower,
    actTwoRecruitmentFollowers.whiteBishop, actTwoRecruitmentFollowers.whiteRook,
    ...whitePawnArmyFollowers,
  ].filter((session) => session?.status === "active" &&
    (recruitedModels.includes(session.follower) || whitePawnArmyModels.includes(session.follower)));
}

function resolveDialogueModelByName(pieceName) {
  if (pieceName === null || pieceName === undefined) return null;
  const normalized = String(pieceName).trim().toLocaleLowerCase("pt-BR");
  if (!normalized) return null;

  const partyId = resolvePartyCharacterIdBySpeaker(pieceName);
  if (partyId) {
    const knownModels = {
      "joker-pawn": playerModel,
      makemake: companionModel,
      "black-pawn-a": blackPawnModel ?? dialogueNpcSpeakerModel,
      "black-bishop-a": blackBishopModel ?? dialogueNpcSpeakerModel,
      "black-pawn-b": blackPawnBModel ?? dialogueNpcSpeakerModel,
      "black-horse-a": blackHorseAModel ?? dialogueNpcSpeakerModel,
      "black-horse-b": blackHorseBModel ?? dialogueNpcSpeakerModel,
    };
    if (knownModels[partyId]?.position) return knownModels[partyId];
    const member = getPartyMembers().find((entry) => entry.id === partyId);
    if (member?.model?.position) return member.model;
  }

  const whitePawnCoordinates = {
    "peão branco chefe": "b10", "peão branco c9": "c9", "peão branco a8": "a8",
    "peão branco b7": "b7", "peão branco c7": "c7", "peão branco a7": "a7",
    "peão branco a9": "a9", "peão branco b8": "b8",
    "peão branco a6": "a6", "peão branco c6": "c6", "peão branco d6": "d6",
    "peões brancos": "b10",
  };
  const coordinate = whitePawnCoordinates[normalized];
  if (coordinate) {
    const piece = board?.pieces?.find((entry) =>
      String(entry.coordinate ?? entry.model?.userData?.coordinate ?? "").toLowerCase() === coordinate
    );
    if (piece?.model?.position) return piece.model;
    if (coordinate === "b10" && dialogueNpcSpeakerModel?.position) return dialogueNpcSpeakerModel;
  }

  const byDisplayName = getPartyMembers().find((entry) =>
    getPartyMemberDisplayName(entry.id).trim().toLocaleLowerCase("pt-BR") === normalized
  );
  if (byDisplayName?.model?.position) return byDisplayName.model;

  const mapPiece = board?.pieces?.find((entry) => {
    const names = [
      entry.name, entry.displayName, entry.model?.name,
      entry.model?.userData?.displayName, entry.model?.userData?.characterName,
      entry.model?.userData?.pieceName,
    ];
    return names.some((name) => String(name ?? "").trim().toLocaleLowerCase("pt-BR") === normalized);
  });
  return mapPiece?.model?.position ? mapPiece.model : null;
}

function stagePartyForDialogue(speakerModel, lookTargetModel = null) {
  if (!speakerModel?.position) return false;
  const speakerChanged = dialogueFocusModel !== speakerModel;
  dialogueFocusModel = speakerModel;
  dialogueLookTargetModel = lookTargetModel?.position ? lookTargetModel : null;
  for (const { model } of getPartyMembers()) {
    if (!dialogueOriginalRotations.has(model)) dialogueOriginalRotations.set(model, model.rotation?.y ?? 0);
    dialogueParticipantModels.add(model);
  }
  for (const model of [speakerModel, dialogueLookTargetModel]) {
    if (!model) continue;
    if (!dialogueOriginalRotations.has(model)) dialogueOriginalRotations.set(model, model.rotation?.y ?? 0);
    dialogueParticipantModels.add(model);
  }
  setCameraFollowTarget(cameraController, speakerModel);
  for (const session of getPartyFollowerSessions()) {
    if (session.follower === speakerModel) continue;
    if (speakerChanged || session.leader !== speakerModel || !session.forceFollow) {
      const hasMovementInProgress = Boolean(session.stepTarget);
      session.leader = speakerModel;
      session.forceFollow = true;
      session.dialogueHold = false;
      // Não cancele um salto já iniciado: ele precisa chegar à casa de destino.
      if (!hasMovementInProgress) resetCompanionFollower(session);
    }
  }
  return true;
}

function restorePartyAfterDialogue() {
  dialogueFocusModel = null;
  dialogueLookTargetModel = null;
  dialogueParticipantModels.clear();
  dialogueOriginalRotations.clear();
  dialogueTensionLevel = 0;
  if (cameraController && activeCharacterModel) {
    setCameraFollowTarget(cameraController, activeCharacterModel);
  }
  for (const session of getPartyFollowerSessions()) {
    session.forceFollow = false;
    session.dialogueHold = false;
  }
  configurePartyFollowers();
}

function updateDialogueParty(deltaTime) {
  if (!dialogueFocusModel?.position) return;
  dialogueShakeTime += deltaTime;
  const party = getPartyMembers();
  const partyModels = new Set(party.map((member) => member.model));

  // Joker Pawn e Makemake usam sessões próprias, fora da lista de aliados
  // recrutados. Durante o diálogo, conclua qualquer salto já iniciado,
  // mas não calcule novos passos nem inicie outro acompanhamento.
  for (const session of [companionFollower, jokerFollower]) {
    if (!session || session.status !== "active" || !session.stepTarget) continue;
    updateCompanionFollower(session, deltaTime);
    if (!session.stepTarget) session.dialogueHold = true;
  }

  for (const session of getPartyFollowerSessions()) {
    if (!partyModels.has(session.follower) || session.follower === activeCharacterModel) continue;
    if (session.follower === dialogueFocusModel) {
      if (session.stepTarget) {
        updateCompanionFollower(session, deltaTime);
        if (!session.stepTarget) session.dialogueHold = true;
      }
      continue;
    }
    if (isCharacterHumanControlled(session.actorId) && !session.stepTarget) continue;
    session.leader = dialogueFocusModel;
    session.forceFollow = true;

    // Durante diálogos, os aliados só se aproximam até o raio 5x5.
    // Ao entrar nessa área, interrompem o caminho e permanecem parados;
    // as animações de idle/expressão continuam sendo atualizadas pelo jogo.
    const withinDialogueRadius = getBanterTileDistance(
      session.follower, dialogueFocusModel
    ) <= 2;
    if (withinDialogueRadius) {
      // Se o diálogo começar durante um salto, conclui o passo já reservado
      // antes de manter o aliado parado. Resetar aqui interromperia o arco do
      // salto e deixaria o personagem suspenso no ar durante toda a conversa.
      if (session.stepTarget) {
        updateCompanionFollower(session, deltaTime);
        if (!session.stepTarget) session.dialogueHold = true;
        continue;
      }
      if (!session.dialogueHold) {
        session.followTarget = null;
        session.dialogueHold = true;
      }
      continue;
    }

    session.dialogueHold = false;
    updateCompanionFollower(session, deltaTime);
  }
  const participants = new Set([...dialogueParticipantModels, ...party.map((member) => member.model)]);
  for (const model of participants) {
    if (!model?.position || !model.rotation) continue;
    const targetModel = model === dialogueFocusModel
      ? dialogueLookTargetModel
      : dialogueFocusModel;
    let targetRotation;
    if (targetModel?.position) {
      const dx = targetModel.position.x - model.position.x;
      const dz = targetModel.position.z - model.position.z;
      if (Math.abs(dx) + Math.abs(dz) < 0.0001) continue;
      targetRotation = Math.atan2(dx, dz);
    } else if (model === dialogueFocusModel) {
      targetRotation = dialogueOriginalRotations.get(model);
      if (!Number.isFinite(targetRotation)) continue;
    } else {
      continue;
    }
    let difference = targetRotation - model.rotation.y;
    while (difference > Math.PI) difference -= Math.PI * 2;
    while (difference < -Math.PI) difference += Math.PI * 2;
    model.rotation.y += difference * Math.min(1, 6 * Math.min(deltaTime, 0.1));
  }
}

function getNearestProtagonist(model, currentLeader = null) {
  if (!model?.position || !playerModel?.position || !companionModel?.position) {
    return activeCharacterModel ?? playerModel;
  }
  const playerDistance = model.position.distanceTo(playerModel.position);
  const companionDistance = model.position.distanceTo(companionModel.position);
  const nearest = playerDistance <= companionDistance ? playerModel : companionModel;
  // Mantém o líder atual quando a diferença é pequena; seguidores deixam de
  // alternar Joker/Makemake e reiniciar o salto a cada atualização.
  if (currentLeader === playerModel || currentLeader === companionModel) {
    const currentDistance = currentLeader === playerModel ? playerDistance : companionDistance;
    if (currentDistance <= Math.min(playerDistance, companionDistance) + (board?.tileSize ?? 2) * 0.75) {
      return currentLeader;
    }
  }
  return nearest;
}

function configurePartyFollowers() {
  const tileSize = board?.tileSize ?? 2;
  const party = getPartyMembers();
  const activeIndex = party.findIndex((member) => member.model === (activeCharacterModel ?? playerModel));
  if (activeIndex > 0) {
    party.unshift(...party.splice(activeIndex, 1));
  }

  // Forma uma corrente: cada peça acompanha somente a integrante anterior.
  // A distância de 2 casas garante exatamente 1 casa vazia entre vizinhas.
  const sessionsByFollower = new Map();
  for (const session of [
    companionFollower,
    jokerFollower,
    ...getPartyFollowerSessions(),
  ]) {
    if (session?.status === "active" && session.follower) {
      sessionsByFollower.set(session.follower, session);
    }
  }

  for (let index = 1; index < party.length; index += 1) {
    const member = party[index];
    const session = sessionsByFollower.get(member.model);
    if (!session) continue;
    session.leader = party[index - 1].model;
    session.options.distance = tileSize * 2;
    session.options.lateralOffset = 0;
    resetCompanionFollower(session);
  }

  // A peça controlada é a líder e nunca recebe uma sessão de seguidor.
  const controlledSession = sessionsByFollower.get(party[0]?.model);
  if (controlledSession) resetCompanionFollower(controlledSession);
}

function getActiveCharacterName() {
  return activeCharacterId === "black-pawn-a" ? blackPawnStoryState.displayName
    : activeCharacterId === "black-bishop-a" ? blackBishopStoryState.displayName
    : activeCharacterId === "black-pawn-b" ? blackBishopStoryState.pawnBName
    : activeCharacterId === "black-horse-a" ? blackHorseStoryState["black-horse-a"].displayName
    : activeCharacterId === "black-horse-b" ? blackHorseStoryState["black-horse-b"].displayName
    : activeCharacterId === "makemake" ? "Makemake" : "Joker Pawn";
}

function switchControlledCharacter(direction = 1) {
  if (explorationSession?.status !== "active") return false;
  const party = getPartyMembers();
  if (party.length < 2) return false;
  const currentIndex = party.findIndex((member) => member.id === activeCharacterId);
  const baseIndex = currentIndex < 0 ? 0 : currentIndex;
  const nextIndex = (baseIndex + (direction < 0 ? -1 : 1) + party.length) % party.length;
  const next = party[nextIndex];
  if (!next?.model) return false;

  clearWorldInput(explorationController);
  for (const [characterId, session] of [...explorationSessionsByCharacter]) {
    if (session === explorationSession) explorationSessionsByCharacter.delete(characterId);
  }
  explorationMoveMarkersVisible = false;
  clearExplorationMoveMarkers();
  if (gamepadInputState.tileMarker) gamepadInputState.tileMarker.visible = false;
  activeCharacterId = next.id;
  controllingMakemake = activeCharacterId === "makemake";
  activeCharacterModel = next.model;
  gamepadInputState.interactionTarget = null;
  setGamepadInteractionTarget(null);
  configurePartyFollowers();
  switchExplorationCharacter(explorationSession, activeCharacterModel, activeCharacterId);
  explorationSessionsByCharacter.set(activeCharacterId, explorationSession);
  if (connectedGamepadIndexes.length === 1) {
    gamepadAssignments.set(connectedGamepadIndexes[0], activeCharacterId);
    manuallyUnassignedGamepads.delete(connectedGamepadIndexes[0]);
    refreshGlobalGCC();
    configurePartyFollowers();
  }
  setCameraFollowTarget(cameraController, activeCharacterModel);
  if (worldInteractions) worldInteractions.player = activeCharacterModel;
  setWorldStatusActiveCharacter(worldStatusDisplay, getActiveStatusId());
  return true;
}

function handleKeyDown(event, ui) {
  // Shift funciona como corrida temporária: acelera apenas enquanto pressionado.
  if (event.code === "ShiftLeft" || event.code === "ShiftRight") {
    if (explorationSession?.status === "active" &&
        getGameState().current === GAME_STATES.EXPLORATION &&
        !getGameState().isPaused && !interfaceUI?.dialogs?.session &&
        !dropItemDialog?.isOpen()) {
      pressWorldKey(explorationController, event.code);
      event.preventDefault();
    }
    return;
  }

  if (dropItemDialog?.isOpen()) {
    if (event.code === "Escape") {
      dropItemDialog.close();
      event.preventDefault();
    }
    return;
  }

  if (event.code === "Escape") {
    const state = getGameState();

    if ([GAME_STATES.EXPLORATION, GAME_STATES.BATTLE].includes(state.current)) {
      if (state.isPaused) closePauseMenu(ui.menus);
      else openPauseMenu(ui.menus);
    }
    return;
  }

  if (interfaceUI?.dialogs?.session) {
    clearWorldInput(explorationController);
    const typingTarget = event.target?.matches?.("input, textarea, [contenteditable='true']");
    if (!typingTarget) event.preventDefault();
    return;
  }

  if (event.code === "KeyG" && explorationSession?.status === "active") {
    event.preventDefault();
    event.stopPropagation();
    if (event.repeat) return;
    const characterId = getActiveCharacterId();
    const inventory = getInventorySnapshot(characterInventories, characterId);
    dropDialogCharacterId = characterId;
    if (!dropItemDialog?.open(inventory.slots, (itemId) => getItemDefinition(itemCatalog, itemId))) {
      showLootNotification("O inventário está vazio; não há nada para descartar.", "warning");
    }
    return;
  }

  if (event.code === "KeyE" && explorationSession?.status === "active") {
    toggleWorldStatusDisplay(worldStatusDisplay);
    event.preventDefault();
    return;
  }

  // A exploração agora é controlada exclusivamente por cliques no mapa.
}

function handleKeyUp(event) {
  if (event?.code === "ShiftLeft" || event?.code === "ShiftRight") {
    releaseWorldKey(explorationController, event.code);
  }
  // A exploração continua sendo controlada por cliques no mapa.
}

function getBanterTileDistance(first, second) {
  if (!first?.position || !second?.position || !board?.tileSize) return Infinity;
  return Math.max(
    Math.abs(first.position.x - second.position.x),
    Math.abs(first.position.z - second.position.z)
  ) / board.tileSize;
}

function getAmbientBanterContext(playerMoving) {
  const partyModels = getPartyMembers().map((member) => member.model);
  const blackPawnMoving = Boolean(
    blackPawnModel?.position &&
    lastBanterPawnPosition &&
    blackPawnModel.position.distanceTo(lastBanterPawnPosition) > 0.001
  );
  if (blackPawnModel?.position) lastBanterPawnPosition = blackPawnModel.position.clone();
  const activeEnemies = (board?.pieces ?? []).filter((piece) =>
    piece.color === "black" &&
    piece.coordinate !== BLACK_PAWN_COORDINATE &&
    piece.model?.parent &&
    piece.model.visible
  );
  const nearbyEnemyCount = activeEnemies.filter((piece) =>
    partyModels.some((member) => getBanterTileDistance(member, piece.model) <= 3)
  ).length;
  const nearbyNobleKnight = (board?.pieces ?? []).some((piece) =>
    piece.type === "N" &&
    piece.model?.parent &&
    piece.model.visible &&
    partyModels.some((member) => getBanterTileDistance(member, piece.model) <= 4)
  );
  const nearbyIsolatedPiece = (board?.pieces ?? []).some((piece) => {
    if (!piece.model?.parent || !piece.model.visible) return false;
    const nearParty = partyModels.some((member) => getBanterTileDistance(member, piece.model) <= 4);
    if (!nearParty) return false;
    const hasNearbyAlly = (board?.pieces ?? []).some((other) =>
      other !== piece &&
      other.color === piece.color &&
      other.model?.parent &&
      other.model.visible &&
      getBanterTileDistance(piece.model, other.model) <= 1
    );
    return !hasNearbyAlly;
  });
  return {
    playerMoving,
    nearbyEnemyCount,
    nearbyNobleKnight,
    nearbyIsolatedPiece,
    blackPawnAlive: Boolean(blackPawnStoryState.recruited && blackPawnModel?.parent && blackPawnModel.visible && !blackPawnStoryState.defeated),
    blackPawnMoving,
    blackPawnName: blackPawnStoryState.displayName,
    partyMembers: getPartyMembers().map((member) => ({
      id: member.id,
      name: getPartyMemberDisplayName(member.id),
    })),
    dialogueActive: Boolean(interfaceUI?.dialogs?.session),
    battleActive: Boolean(blackPawnArenaView),
    paused: Boolean(getGameState().isPaused),
  };
}

function updateAmbientBanter(deltaTime, playerMoving) {
  if (interfaceUI?.dialogs?.session) {
    if (ambientBanterBubbleId && speechBubbles) {
      hideWorldSpeechBubble(speechBubbles, ambientBanterBubbleId);
      ambientBanterBubbleId = null;
    }
    return;
  }
  if (!speechBubbles || !explorationSession || explorationSession.status !== "active") return;
  const line = updateCompanionBanter(
    companionBanterState,
    getAmbientBanterContext(playerMoving),
    deltaTime
  );
  if (!line) return;
  if (line.type === "hide") {
    if (ambientBanterBubbleId) hideWorldSpeechBubble(speechBubbles, ambientBanterBubbleId);
    ambientBanterBubbleId = null;
    return;
  }
  const speaker = String(line.speaker ?? "");
  const normalized = speaker.toLocaleLowerCase("pt-BR");
  const characterId = line.characterId ??
    (normalized === "makemake" ? "makemake"
      : normalized === "joker pawn" ? "joker-pawn"
      : normalized === blackPawnStoryState.displayName.toLocaleLowerCase("pt-BR") ? "black-pawn-a"
      : normalized === blackBishopStoryState.displayName.toLocaleLowerCase("pt-BR") ? "black-bishop-a"
      : normalized === blackBishopStoryState.pawnBName.toLocaleLowerCase("pt-BR") ? "black-pawn-b"
      : null);
  const object = ({
    "joker-pawn": playerModel,
    makemake: companionModel,
    "black-pawn-a": blackPawnModel,
    "black-bishop-a": blackBishopModel,
    "black-pawn-b": blackPawnBModel,
  })[characterId] ?? null;
  if (!object?.parent) return;
  if (ambientBanterBubbleId) hideWorldSpeechBubble(speechBubbles, ambientBanterBubbleId);
  if (activeNarrativeBubbleId) return;
  ambientBanterBubbleId = "ambient-party-banter";
  showWorldSpeechBubble(speechBubbles, {
    id: ambientBanterBubbleId,
    speaker,
    text: line.text,
    object,
    animationDurationMs: line.durationMs,
    // Balões de conversas espontâneas são apenas visuais: não recebem foco,
    // não interceptam cliques e nunca exigem interação para desaparecer.
    dismissible: false,
  });
}

function animate() {
  if (disposed) return;

  animationFrameId = window.requestAnimationFrame(animate);
  const deltaTime = clock.getDelta();
  const uiState = getGameState();
  app.classList.toggle("chess-rpg-exploration-ui",
    uiState.current === GAME_STATES.EXPLORATION && !uiState.isPaused && !interfaceUI?.dialogs?.session);
  updateGamepadControls(deltaTime);
  const animationTime = clock.elapsedTime;
  const liveMakemakeAura = blackPawnBattleState?.metadata?.makemakeAura?.aura;
  if (Number.isFinite(liveMakemakeAura)) companionModel.userData.aura = Math.max(0, liveMakemakeAura);
  const animatedPartyModels = new Set(getPartyMembers().map((member) => member.model).filter(Boolean));
  for (const model of animatedPartyModels) {
    if (model === companionModel) {
      model.userData?.updateAnimation?.(animationTime, model.userData.aura ?? 10);
    } else {
      model.userData?.updateAnimation?.(animationTime);
    }
  }
  let playerMoving = false;

  if (explorationSession?.status === "active" && !interfaceUI?.dialogs?.session) {
    const result = updateExploration(explorationSession, deltaTime);
    playerMoving = Boolean(result?.movement?.moved);
    for (const [characterId, session] of explorationSessionsByCharacter) {
      if (session === explorationSession || session.status !== "active" ||
          !isCharacterHumanControlled(characterId)) continue;
      updateExploration(session, deltaTime);
    }
    if (result?.movement?.stepCompleted) refreshExplorationMoveMarkers();
    if (
      result?.movement?.moved &&
      explorationSession.elapsedTime - lastFootstepTime >= (result.movement.running ? 0.27 : 0.42)
    ) {
      audioEvents?.play("footstep", { volume: result.movement.running ? 0.8 : 0.55 });
      lastFootstepTime = explorationSession.elapsedTime;
    }
    if (
      result?.movement?.blocked &&
      explorationSession.elapsedTime - lastBlockedSoundTime >= 0.35
    ) {
      audioEvents?.play("blocked", { volume: 0.4 });
      lastBlockedSoundTime = explorationSession.elapsedTime;
    }
  }

  if (explorationSession?.status === "active" && interfaceUI?.dialogs?.session) {
    // Finaliza o salto atual do personagem controlado sem iniciar novos passos.
    if (explorationSession.stepTarget) {
      updateExploration(explorationSession, deltaTime, { completeCurrentStepOnly: true });
    }
    updateDialogueParty(deltaTime);
  } else if (explorationSession?.status === "active") {
    // Atualiza a corrente inteira sem redirecionar todos os aliados ao líder.
    // Cada seguidor mantém como alvo a peça imediatamente anterior na formação.
    const followers = [
      companionFollower,
      jokerFollower,
      ...getPartyFollowerSessions(),
    ];
    const controlledModel = activeCharacterModel ?? playerModel;
    for (const follower of followers) {
      if (!follower || follower.status !== "active" ||
          follower.follower === controlledModel ||
          isCharacterHumanControlled(follower.actorId)) continue;
      follower.forceFollow = false;
      updateCompanionFollower(follower, deltaTime);
    }
  }
  if (board?.status === "active" && activeCharacterModel) {
    board.group.updateWorldMatrix(true, false);
    const local = board.group.worldToLocal(activeCharacterModel.position.clone());
    const column = Math.round(local.x / board.tileSize + (board.columns - 1) / 2);
    const row = Math.round(local.z / board.tileSize + (board.rows - 1) / 2);
    const alphabet = "abcdefghijklmnopqrstuvwxyz{|}~[]";
    const coordinate = row >= 0 && row < board.rows && column >= 0 && column < board.columns ? alphabet[column] + (board.rows - row) : null;
    if (coordinate && coordinate !== lastRenderWindowCoordinate) {
      updateKingdomMapActiveWindow(board, coordinate);
      lastRenderWindowCoordinate = coordinate;
    }
  }
  if (board?.status === "active") updateKingdomMapFog(board, deltaTime);
  if (chestLootSystem) updateChestLootSystem(chestLootSystem, deltaTime);
  if (board?.status === "active") board.updateAnimations?.(deltaTime);
  if (ambientPieceMovement && explorationSession?.status === "active") {
    updateAmbientPieceMovement(ambientPieceMovement, deltaTime, {
      paused: Boolean(blackPawnArenaView || getGameState().isPaused),
      continueExistingMoves: Boolean(interfaceUI?.dialogs?.session),
    });
  }
  if (blackPawnArenaView) {
    // As animações precisam continuar mesmo depois de o estado da batalha
    // virar CHECKMATE: a última jogada ainda precisa chegar à casa de destino
    // para liberar o callback que inicia a apresentação de vitória.
    blackPawnArenaView.updateAnimations(deltaTime);

    // O relógio e as regras de timeout só rodam enquanto a batalha está ativa.
    if (blackPawnBattleState?.result === "active" && !blackPawnArenaView.isTipsOpen()) {
      const now = globalThis.performance?.now?.() ?? Date.now();
      if (activeBattleKind === "white-pawns") {
        blackPawnBattleState = updateWhitePawnGangBattleTimer(blackPawnBattleState, now);
        blackPawnArenaView.update(blackPawnBattleState, getWhitePawnGangBattleTimer(blackPawnBattleState, now));
        if (blackPawnBattleState.result === "timeout") finishWhitePawnGangBattle("timeout");
      } else if (activeBattleKind === "bishop") {
        blackPawnBattleState = updateBlackBishopBattleTimer(blackPawnBattleState, now);
        blackPawnArenaView.update(blackPawnBattleState, getBlackBishopBattleTimer(blackPawnBattleState, now));
        if (blackPawnBattleState.result === "timeout") finishBlackBishopBattle("timeout");
      } else if (activeBattleKind === "rook-chief") {
        blackPawnBattleState = updateBlackRookChiefBattleTimer(blackPawnBattleState, now);
        blackPawnArenaView.update(blackPawnBattleState, getBlackRookChiefBattleTimer(blackPawnBattleState, now));
        if (blackPawnBattleState.result === "timeout") finishBlackRookChiefBattle("timeout");
      } else if (activeBattleKind === "horses") {
        blackPawnBattleState = updateBlackHorsePairBattleTimer(blackPawnBattleState, now);
        blackPawnArenaView.update(blackPawnBattleState, getBlackHorsePairBattleTimer(blackPawnBattleState, now));
        if (blackPawnBattleState.result === "timeout") finishBlackHorsePairBattle("timeout");
      } else if (activeBattleKind === "act-two") {
        blackPawnBattleState = updateActTwoBattleTimer(blackPawnBattleState, now);
        blackPawnArenaView.update(blackPawnBattleState, getActTwoBattleTimer(blackPawnBattleState, now));
        if (blackPawnBattleState.result === "timeout") finishActTwoBattle("timeout");
      } else {
        blackPawnBattleState = updateBlackPawnBattleTimer(blackPawnBattleState, now);
        blackPawnArenaView.update(blackPawnBattleState, getBlackPawnBattleTimer(blackPawnBattleState, now));
        if (blackPawnBattleState.result === "timeout") finishBlackPawnBattle("timeout");
      }
    }
  }


  if (blackPawnArenaView) cameraController.controls?.update();
  else updateWorldCamera(cameraController, deltaTime);
  if (dialogueTensionLevel > 0 && !blackPawnArenaView && cameraController?.camera) {
    const shake = dialogueTensionLevel;
    cameraController.camera.rotation.z += Math.sin(dialogueShakeTime * 31) * 0.0012 * shake;
    cameraController.camera.rotation.x += Math.sin(dialogueShakeTime * 23) * 0.00065 * shake;
  }
  updateSpaceSky(deltaTime);
  if (!blackPawnArenaView) updateAmbientBanter(deltaTime, playerMoving);
  if (stationaryPieceTaunts && !blackPawnArenaView) {
    updateStationaryPieceTaunts(stationaryPieceTaunts, deltaTime, {
      paused: Boolean(uiState.isPaused || interfaceUI?.dialogs?.session),
    });
  }
  if (speechBubbles && !blackPawnArenaView) updateWorldSpeechBubbles(speechBubbles, deltaTime);
  if (worldStatusDisplay) updateWorldStatusDisplay(worldStatusDisplay);
  renderer.render(world.scene, cameraController.camera);
}

function captureCharacterTransform(model) {
  if (!model?.position) return null;
  return {
    position: { x: model.position.x, y: model.position.y, z: model.position.z },
    rotationY: model.rotation?.y ?? 0,
  };
}

function restorePartyPositions(savedPositions) {
  if (!savedPositions || typeof savedPositions !== "object") return false;
  const positions = { ...savedPositions };
  if (!positions["black-pawn-a"] && positions["black-pawn"]) {
    positions["black-pawn-a"] = positions["black-pawn"];
  }
  const party = [
    { id: "joker-pawn", model: playerModel },
    { id: "makemake", model: companionModel },
    ...(blackPawnModel && blackPawnStoryState.recruited
      ? [{ id: "black-pawn-a", model: blackPawnModel }]
      : []),
    ...(blackBishopModel && blackBishopStoryState.recruited
      ? [{ id: "black-bishop-a", model: blackBishopModel }]
      : []),
    ...(blackPawnBModel && blackBishopStoryState.pawnBRecruited
      ? [{ id: "black-pawn-b", model: blackPawnBModel }]
      : []),
    ...(blackHorseAModel && blackHorseStoryState["black-horse-a"].recruited
      ? [{ id: "black-horse-a", model: blackHorseAModel }] : []),
    ...(blackHorseBModel && blackHorseStoryState["black-horse-b"].recruited
      ? [{ id: "black-horse-b", model: blackHorseBModel }] : []),
    ...(actTwoRecruitmentState.whiteBishop.recruited && actTwoRecruitmentModels.whiteBishop
      ? [{ id: "white-bishop-act-two", model: actTwoRecruitmentModels.whiteBishop }] : []),
    ...(actTwoRecruitmentState.whiteRook.recruited && actTwoRecruitmentModels.whiteRook
      ? [{ id: "white-rook-act-two", model: actTwoRecruitmentModels.whiteRook }] : []),
    ...whitePawnArmyModels.map((model, index) => ({ id: `white-pawn-army-${index + 1}`, model })),
  ];
  const valid = party.map(({ id }) => [id, positions[id]])
    .filter(([, saved]) => saved?.position &&
      [saved.position.x, saved.position.y, saved.position.z].every(Number.isFinite));
  if (!valid.length) return false;

  // Libera as casas antigas primeiro para permitir que dois aliados tenham
  // trocado de posição entre salvamentos sem criar colisão temporária.
  for (const { id } of party) unregisterTileOccupant(tileOccupancy, id);
  for (const { id, model } of party) {
    const saved = positions[id];
    if (!saved?.position ||
        ![saved.position.x, saved.position.y, saved.position.z].every(Number.isFinite)) continue;
    model.position.set(saved.position.x, saved.position.y, saved.position.z);
    if (Number.isFinite(saved.rotationY) && model.rotation) model.rotation.y = saved.rotationY;
  }
  for (const { id, model } of party) {
    registerTileOccupant(tileOccupancy, id, model.position);
  }
  return true;
}

function getCurrentCampaignData() {
  return {
    version: 9,
    world: world?.name ?? "Chess RPG",
    phaseProgression: { ...phaseProgression },
    savedAt: new Date().toISOString(),
    player: captureCharacterTransform(playerModel),
    partyPositions: {
      "joker-pawn": captureCharacterTransform(playerModel),
      makemake: captureCharacterTransform(companionModel),
      ...(blackPawnStoryState.recruited && blackPawnModel
        ? { "black-pawn-a": captureCharacterTransform(blackPawnModel) }
        : {}),
      ...(blackBishopStoryState.recruited && blackBishopModel
        ? { "black-bishop-a": captureCharacterTransform(blackBishopModel) }
        : {}),
      ...(blackBishopStoryState.pawnBRecruited && blackPawnBModel
        ? { "black-pawn-b": captureCharacterTransform(blackPawnBModel) }
        : {}),
      ...(blackHorseStoryState["black-horse-a"].recruited && blackHorseAModel
        ? { "black-horse-a": captureCharacterTransform(blackHorseAModel) } : {}),
      ...(blackHorseStoryState["black-horse-b"].recruited && blackHorseBModel
        ? { "black-horse-b": captureCharacterTransform(blackHorseBModel) } : {}),
      ...Object.fromEntries(whitePawnArmyModels.map((model, index) =>
        [`white-pawn-army-${index + 1}`, captureCharacterTransform(model)]
      )),
      ...(actTwoRecruitmentState.whiteBishop.recruited && actTwoRecruitmentModels.whiteBishop
        ? { "white-bishop-act-two": captureCharacterTransform(actTwoRecruitmentModels.whiteBishop) } : {}),
      ...(actTwoRecruitmentState.whiteRook.recruited && actTwoRecruitmentModels.whiteRook
        ? { "white-rook-act-two": captureCharacterTransform(actTwoRecruitmentModels.whiteRook) } : {}),
    },
    progression: getWorldStatusSnapshot(worldStatusDisplay),
    itemCatalog: getItemCatalogSnapshot(itemCatalog),
    inventories: getInventorySnapshots(characterInventories),
    loot: (() => {
      if (!chestLootSystem) return null;
      const activeLootBoard = chestLootSystem.board;
      chestLootSystem.board = actMaps.get(1) ?? activeLootBoard;
      const snapshot = getChestLootSnapshot(chestLootSystem);
      chestLootSystem.board = activeLootBoard;
      return snapshot;
    })(),
    actTwo: {
      mechanisms: actTwoMechanismSystem
        ? getActTwoMechanismSnapshot(actTwoMechanismSystem) : null,
      battleProgress: [...actTwoBattleProgress.entries()].map(([arenaId, progress]) => ({
        arenaId,
        result: progress.result,
        recruitable: Boolean(progress.recruitable),
        mapCoordinates: [...(progress.mapCoordinates ?? [])],
      })),
      recruitment: {
        whiteBishop: { ...actTwoRecruitmentState.whiteBishop },
        whiteRook: { ...actTwoRecruitmentState.whiteRook },
      },
    },
    activeCharacter: getActiveCharacterId(),
    story: {
      blackPawn: {
        firstTopicCompleted: blackPawnStoryState.firstTopicCompleted,
        secondTopicCompleted: blackPawnStoryState.secondTopicCompleted,
        timedOut: blackPawnStoryState.timedOut,
        defeated: blackPawnStoryState.defeated,
        checkmated: blackPawnStoryState.checkmated,
        recruited: blackPawnStoryState.recruited,
        recruitmentTrainingXPGranted: blackPawnStoryState.recruitmentTrainingXPGranted,
        gccGranted: blackPawnStoryState.gccGranted,
        gccGrantedAmount: blackPawnStoryState.gccGrantedAmount,
        displayName: blackPawnStoryState.displayName,
        recruitmentDeclined: blackPawnStoryState.recruitmentDeclined,
        recruitmentAcceptedPending: blackPawnStoryState.recruitmentAcceptedPending,
        battlePending: blackPawnStoryState.battlePending,
      },
      blackBishop: {
        salesOpened: blackBishopStoryState.salesOpened,
        fishPurchased: blackBishopStoryState.fishPurchased,
        breadPurchased: blackBishopStoryState.breadPurchased,
        stockCleared: blackBishopStoryState.stockCleared,
        released: blackBishopStoryState.released,
        defeated: blackBishopStoryState.defeated,
        checkmated: blackBishopStoryState.checkmated,
        recruited: blackBishopStoryState.recruited,
        bishopTrainingXPGranted: blackBishopStoryState.bishopTrainingXPGranted,
        pawnBTrainingXPGranted: blackBishopStoryState.pawnBTrainingXPGranted,
        rewardsGranted: blackBishopStoryState.rewardsGranted,
        pawnBRecruited: blackBishopStoryState.pawnBRecruited,
        displayName: blackBishopStoryState.displayName,
        pawnBName: blackBishopStoryState.pawnBName,
      },
      blackPawnB: {
        interactionCount: blackPawnBStoryState.interactionCount,
        defeated: blackPawnBStoryState.defeated,
        recruited: blackPawnBStoryState.recruited,
        checkmated: blackPawnBStoryState.checkmated,
        displayName: blackPawnBStoryState.displayName,
      },
      blackHorses: blackHorseStoryState,
      blackRookChief: {
        battleCompleted: blackRookChiefStoryState.battleCompleted,
        defeated: blackRookChiefStoryState.defeated,
      },
      whitePawnArmy: {
        ...whitePawnArmyState,
        displayNames: [...whitePawnArmyState.displayNames],
      },
    },
    pieces: [],
  };
}

function saveCurrentCampaign(notifications) {
  try {
    const result = saveCampaign("main-campaign", getCurrentCampaignData());
    audioEvents?.play("save");
    notify(notifications, "Sua campanha foi salva neste dispositivo.", {
      type: NOTIFICATION_TYPES.SUCCESS,
      title: "Campanha salva",
    });
    return result;
  } catch (error) {
    audioEvents?.play("error");
    notify(notifications, error.message, {
      type: NOTIFICATION_TYPES.ERROR,
      title: "Falha ao salvar",
    });
    return null;
  }
}

async function loadCurrentCampaign(notifications) {
  try {
    const data = loadCampaign("main-campaign");
    if (!data) {
      notify(notifications, "Nenhum salvamento foi encontrado neste dispositivo.", {
        type: NOTIFICATION_TYPES.INFO,
        title: "Save não encontrado",
      });
      return false;
    }

    // Prepara e valida catálogo e inventários antes de alterar o estado atual.
    // Saves antigos, anteriores ao inventário, recebem os valores iniciais.
    const restoredCatalog = ensureCoreItemDefinitions(Array.isArray(data.itemCatalog)
      ? createItemCatalog(data.itemCatalog)
      : createItemCatalog());
    const inventorySnapshot = data.inventories ? { ...data.inventories } : null;
    if (inventorySnapshot?.["black-pawn"] && !inventorySnapshot["black-pawn-a"]) {
      inventorySnapshot["black-pawn-a"] = { ...inventorySnapshot["black-pawn"], characterId: "black-pawn-a" };
      delete inventorySnapshot["black-pawn"];
    }
    const restoredInventories = inventorySnapshot
      ? restoreCharacterInventories(inventorySnapshot, restoredCatalog)
      : createCharacterInventories({ "joker-pawn": 2, makemake: 3 });

    // Migra GCCs de saves antigos, quando a moeda ainda era apenas um contador,
    // para o inventário do Joker Pawn (ou Makemake, se não couber).
    const savedGCC = Math.max(0, Math.floor(Number(data.progression?.gcc) || 0));
    const savedCarriedCoins = [...restoredInventories.keys()].reduce(
      (total, characterId) => total + countInventoryItem(restoredInventories, characterId, "gcc-coin"),
      0
    );
    if (savedGCC > 0 && savedCarriedCoins === 0) {
      let remainingCoins = savedGCC;
      for (const characterId of ["joker-pawn", "makemake"]) {
        if (!restoredInventories.has(characterId) || remainingCoins < 1) continue;
        const result = addInventoryItem(
          restoredInventories, characterId, restoredCatalog, "gcc-coin", remainingCoins
        );
        remainingCoins = result.remaining;
      }
    }

    let savedPlayerPosition = null;
    if (data.player?.position) {
      const { x, y, z } = data.player.position;
      if (![x, y, z].every(Number.isFinite)) {
        throw new Error("A posição salva do protagonista é inválida.");
      }
      savedPlayerPosition = { x, y, z };
    }

    if (savedPlayerPosition && playerModel) {
      playerModel.position.set(
        savedPlayerPosition.x,
        savedPlayerPosition.y,
        savedPlayerPosition.z
      );
      if (Number.isFinite(data.player.rotationY)) {
        playerModel.rotation.y = data.player.rotationY;
      }
    }

    blackPawnStoryState = createBlackPawnStoryState(data.story?.blackPawn ?? {});
    blackBishopStoryState = createBlackBishopStoryState(data.story?.blackBishop ?? {});
    blackPawnBStoryState = createBlackPawnBStoryState(data.story?.blackPawnB ?? {});
    blackHorseStoryState = createBlackHorseStoryState(data.story?.blackHorses ?? {});
    blackRookChiefStoryState = createBlackRookChiefStoryState(data.story?.blackRookChief ?? {});
    const savedAct = Number(data.phaseProgression?.act);
    phaseProgression = {
      phase: typeof data.phaseProgression?.phase === "string" && data.phaseProgression.phase.trim()
        ? data.phaseProgression.phase.trim() : PHASE_NAME,
      act: savedAct === 3 ? 3 : savedAct === 2 ? 2 : 1,
    };
    actTwoRecruitmentState = {
      whiteBishop: {
        recruited: Boolean(data.actTwo?.recruitment?.whiteBishop?.recruited),
        displayName: String(data.actTwo?.recruitment?.whiteBishop?.displayName || "Bispo Branco"),
      },
      whiteRook: {
        recruited: Boolean(data.actTwo?.recruitment?.whiteRook?.recruited),
        displayName: String(data.actTwo?.recruitment?.whiteRook?.displayName || "Torre Branca"),
      },
    };
    actTwoRecruitmentModels.whiteBishop = null;
    actTwoRecruitmentModels.whiteRook = null;
    actTwoRecruitmentFollowers.whiteBishop = null;
    actTwoRecruitmentFollowers.whiteRook = null;
    actTwoBattleProgress.clear();
    for (const entry of Array.isArray(data.actTwo?.battleProgress) ? data.actTwo.battleProgress : []) {
      const definition = getActTwoBattleDefinition(entry?.arenaId);
      if (!definition || !["checkmate", "elimination"].includes(entry.result)) continue;
      actTwoBattleProgress.set(definition.id, {
        result: entry.result,
        recruitable: Boolean(definition.recruitable && entry.result === "checkmate" && entry.recruitable),
        mapCoordinates: definition.mapPieces.map((piece) => piece.coordinate),
      });
    }
    whitePawnArmyState = {
      recruited: Boolean(data.story?.whitePawnArmy?.recruited),
      accepted: Boolean(data.story?.whitePawnArmy?.accepted),
      declined: Boolean(data.story?.whitePawnArmy?.declined),
      displayNames: Array.isArray(data.story?.whitePawnArmy?.displayNames)
        ? data.story.whitePawnArmy.displayNames.slice(0, 10) : [],
    };
    if (blackHorseStoryState.towerReleased) removeBlackRookFromWorld();
    if (blackHorseStoryState["black-horse-a"].defeated) removeBlackHorseFromWorld("black-horse-a");
    if (blackHorseStoryState["black-horse-b"].defeated) removeBlackHorseFromWorld("black-horse-b");
    if (blackBishopStoryState.defeated) removeBishopFromWorld();
    if (blackPawnBStoryState.defeated) removePawnBFromWorld();
    if (blackRookChiefStoryState.battleCompleted || blackRookChiefStoryState.defeated) {
      const chiefPiece = board?.pieces?.find((piece) => piece.coordinate === "w3" || piece.id === "map-piece-w3");
      if (chiefPiece?.model) {
        chiefPiece.model.visible = false;
        chiefPiece.model.userData.interactable = false;
        chiefPiece.model.userData.defeated = true;
      }
    }
    if (blackPawnStoryState.defeated) removeBlackPawnFromWorld();
    if (blackBishopStoryState.released) {
      const bishopPiece = board?.pieces?.find((piece) => piece.coordinate === BLACK_BISHOP_COORDINATE);
      if (bishopPiece?.model) bishopPiece.model.userData.ambientMovementEnabled = true;
    }

    itemCatalog = restoredCatalog;
    characterInventories = restoredInventories;
    if (blackPawnStoryState.recruited || blackPawnStoryState.recruitmentAcceptedPending) {
      recruitBlackPawn({ silent: true, name: blackPawnStoryState.displayName });
    }
    if (blackHorseStoryState["black-horse-a"].recruited) recruitBlackHorse("black-horse-a", { silent: true, restoring: true });
    if (blackHorseStoryState["black-horse-b"].recruited) recruitBlackHorse("black-horse-b", { silent: true, restoring: true });
    if (whitePawnArmyState.recruited) recruitWhitePawnArmy({ silent: true, restoring: true });
    if (blackBishopStoryState.recruited) {
      recruitBlackBishopAndPawnB({
        silent: true,
        bishopName: blackBishopStoryState.displayName,
        pawnBName: blackBishopStoryState.pawnBName,
        includePawnB: blackBishopStoryState.pawnBRecruited,
      });
    }
    await activateActMap(phaseProgression.act, { showIntro: false, partyPositions: data.partyPositions });
    if (data.progression) {
      const migratedProgression = {
        ...data.progression,
        pieces: (data.progression.pieces ?? []).map((piece) =>
          piece.id === "black-pawn" ? { ...piece, id: "black-pawn-a" } : piece
        ),
      };
      restoreWorldStatusSnapshot(worldStatusDisplay, migratedProgression);
    }
    if (data.partyPositions) {
      restorePartyPositions(data.partyPositions);
    }
    if (chestLootSystem) {
      chestLootSystem.inventories = characterInventories;
      chestLootSystem.catalog = itemCatalog;
    }
    refreshGlobalGCC();
    if (data.loot && chestLootSystem) {
      const actTwoItems = (data.loot.droppedItems ?? []).filter(
        (item) => item?.mapId === "the-gloomy-fog-act-2"
      );
      const hasActTwoProgress = Boolean(
        data.actTwo?.mechanisms ||
        (Array.isArray(data.actTwo?.battleProgress) && data.actTwo.battleProgress.length)
      );
      if ((actTwoItems.length || hasActTwoProgress || phaseProgression.act >= 2) && !actMaps.has(2)) {
        const savedAct = phaseProgression.act;
        const currentPartyPositions = Object.fromEntries(
          getPartyMembers().map((member) => [member.id, captureCharacterTransform(member.model)])
        );
        await activateActMap(2, { showIntro: false });
        await activateActMap(savedAct, {
          showIntro: false,
          partyPositions: data.partyPositions ?? currentPartyPositions,
        });
      }

      const currentLootBoard = chestLootSystem.board;
      const activeMap = board;
      chestLootSystem.board = actMaps.get(1) ?? currentLootBoard;
      const actOneLoot = {
        ...data.loot,
        droppedItems: (data.loot.droppedItems ?? []).filter(
          (item) => !item?.mapId || item.mapId === "kingdom-of-chess"
        ),
      };
      restoreChestLootSnapshot(chestLootSystem, actOneLoot);
      if (actMaps.has(2)) {
        chestLootSystem.board = actMaps.get(2);
        restoreDroppedItemsForCurrentMap(chestLootSystem, data.loot.droppedItems ?? []);
      }
      chestLootSystem.board = currentLootBoard;
      if (actMaps.has(2)) {
        const activeBoardBeforeActTwoRestore = board;
        board = actMaps.get(2);
        if (actTwoRecruitmentState.whiteBishop.recruited) recruitActTwoMapPiece("|8", { silent: true });
        if (actTwoRecruitmentState.whiteRook.recruited) recruitActTwoMapPiece("y2", { silent: true });
        if (data.partyPositions) restorePartyPositions(data.partyPositions);
        if (actTwoMechanismSystem) {
          setActTwoMechanismBoard(actTwoMechanismSystem, board);
          restoreActTwoMechanismSnapshot(actTwoMechanismSystem, data.actTwo?.mechanisms ?? {});
        }
        for (const [arenaId, progress] of actTwoBattleProgress) {
          const definition = getActTwoBattleDefinition(arenaId);
          if (!definition) continue;
          if (progress.result === "elimination") {
            for (const coordinate of definition.mapPieces.map((piece) => piece.coordinate)) {
              removeActTwoEnemyFromWorld(coordinate);
            }
          } else if (progress.result === "checkmate") {
            const coordinate = definition.mapPieces[0]?.coordinate;
            const mapPiece = findMapPieceForRecruitment(coordinate);
            if (mapPiece) {
              mapPiece.checkmated = true;
              if (mapPiece.model) {
                mapPiece.model.userData.checkmated = true;
                mapPiece.model.userData.interactable = true;
                freezeAmbientMovementForPiece(ambientPieceMovement, mapPiece.id);
              }
            }
          }
        }
        board = activeBoardBeforeActTwoRestore;
        if (actTwoMechanismSystem) setActTwoMechanismBoard(actTwoMechanismSystem, board);
      }
      board = activeMap;
      whitePawnGangCleared = Boolean(chestLootSystem.guardiansCleared);
      if (whitePawnGangCleared) {
        board = actMaps.get(1) ?? board;
        removeWhitePawnGangFromWorld();
        board = activeMap;
      }
    }
    refreshWorldStatusCharacterPanel(worldStatusDisplay);

    const savedActiveCharacter = data.activeCharacter === "black-pawn" ? "black-pawn-a" : data.activeCharacter;
    const savedActiveMember = getPartyMembers().find((member) => member.id === savedActiveCharacter);
    if (savedActiveMember?.model) {
      activeCharacterId = savedActiveCharacter;
      controllingMakemake = activeCharacterId === "makemake";
      activeCharacterModel = savedActiveMember.model;
      configurePartyFollowers();
      if (explorationSession?.status === "active") {
        clearWorldInput(explorationController);
        configurePartyFollowers();
        switchExplorationCharacter(explorationSession, activeCharacterModel, activeCharacterId);
      }
      setCameraFollowTarget(cameraController, activeCharacterModel);
      if (worldInteractions) worldInteractions.player = activeCharacterModel;
      setWorldStatusActiveCharacter(
        worldStatusDisplay,
        getActiveStatusId()
      );
    }

    if (Array.isArray(data.pieces)) {
      // Reservado para o estado das demais peças do tabuleiro.
    }

    audioEvents?.play("load");
    notify(notifications, "Posição, progressão, atributos e inventários foram restaurados.", {
      type: NOTIFICATION_TYPES.SUCCESS,
      title: "Campanha carregada",
    });
    return true;
  } catch (error) {
    audioEvents?.play("error");
    notify(notifications, error.message, {
      type: NOTIFICATION_TYPES.ERROR,
      title: "Falha ao carregar",
    });
    return false;
  }
}


function clearExplorationMoveMarkers() {
  for (const marker of explorationMoveMarkers) {
    marker.parent?.remove(marker);
    marker.geometry?.dispose?.();
    marker.material?.dispose?.();
  }
  explorationMoveMarkers = [];
}

function refreshExplorationMoveMarkers() {
  clearExplorationMoveMarkers();
  if (!explorationMoveMarkersVisible || !explorationSession || explorationSession.status !== "active") return;
  const moves = getExplorationAvailableMoves(explorationSession);
  for (const move of moves) {
    const position = board.getWorldPosition(move.coordinate);
    const marker = new THREE.Mesh(
      new THREE.RingGeometry(board.tileSize * 0.25, board.tileSize * 0.39, 24),
      new THREE.MeshBasicMaterial({
        color: 0x65e6a5, transparent: true, opacity: 0.9,
        side: THREE.DoubleSide, depthWrite: false,
      })
    );
    marker.name = `AvailableMove-${move.coordinate}`;
    marker.rotation.x = -Math.PI / 2;
    marker.position.set(position.x, position.y + 0.035, position.z);
    marker.userData = { explorationMoveCoordinate: move.coordinate };
    world.layers.effects.add(marker);
    explorationMoveMarkers.push(marker);
  }
}

function setupExplorationClickControls() {
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const canvas = renderer.domElement;
  canvas.style.cursor = "pointer";

  const getCoordinateFromHit = (object) => {
    let current = object;
    while (current) {
      if (typeof current.userData?.coordinate === "string") {
        return current.userData.coordinate;
      }
      current = current.parent;
    }
    return null;
  };

  const getCoordinateFromGround = () => {
    if (!board?.group || !board?.getWorldPosition) return null;
    board.group.updateWorldMatrix(true, false);
    const referenceCoordinate = "a" + board.rows;
    const referencePosition = board.getWorldPosition(referenceCoordinate);
    if (!referencePosition) return null;

    const ground = new THREE.Plane(
      new THREE.Vector3(0, 1, 0),
      -referencePosition.y
    );
    const intersection = new THREE.Vector3();
    if (!raycaster.ray.intersectPlane(ground, intersection)) return null;

    const local = board.group.worldToLocal(intersection.clone());
    const column = Math.round(local.x / board.tileSize + (board.columns - 1) / 2);
    const row = Math.round(local.z / board.tileSize + (board.rows - 1) / 2);
    if (column < 0 || column >= board.columns || row < 0 || row >= board.rows) {
      return null;
    }

    const alphabet = "abcdefghijklmnopqrstuvwxyz{|}~[]";
    return alphabet[column] ? alphabet[column] + (board.rows - row) : null;
  };

  canvas.addEventListener("pointerdown", (event) => {
    if (event.button !== 0 ||
        getGameState().current !== GAME_STATES.EXPLORATION ||
        getGameState().isPaused || interfaceUI?.dialogs?.session ||
        !explorationSession || explorationSession.status !== "active") return;

    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
    cameraController.camera.updateMatrixWorld(true);
    raycaster.setFromCamera(pointer, cameraController.camera);

    const party = getPartyMembers();
    const characterHits = raycaster.intersectObjects(
      party.map((member) => member.model), true
    );
    const selectedHit = characterHits.find((hit) => hit.object.visible !== false);
    if (selectedHit) {
      let root = selectedHit.object;
      while (root.parent && !party.some((member) => member.model === root)) {
        root = root.parent;
      }
      const member = party.find((entry) => entry.model === root);
      if (member) {
        if (member.id === activeCharacterId) {
          explorationMoveMarkersVisible = !explorationMoveMarkersVisible;
          refreshExplorationMoveMarkers();
          return;
        }
        if (member.id !== activeCharacterId) {
          explorationMoveMarkersVisible = false;
          clearExplorationMoveMarkers();
          activeCharacterId = member.id;
          activeCharacterModel = member.model;
          controllingMakemake = member.id === "makemake";
          configurePartyFollowers();
          switchExplorationCharacter(explorationSession, activeCharacterModel, activeCharacterId);
          setCameraFollowTarget(cameraController, activeCharacterModel);
          if (worldInteractions) worldInteractions.player = activeCharacterModel;
          setWorldStatusActiveCharacter(worldStatusDisplay, getActiveStatusId());
        }
        refreshExplorationMoveMarkers();
        return;
      }
    }

    const mapHits = raycaster.intersectObjects(
      [...board.cells.values(), ...board.pieceGroup.children], true
    );
    const hitWithCoordinate = mapHits.find((entry) =>
      getCoordinateFromHit(entry.object)
    );
    const coordinate = hitWithCoordinate
      ? getCoordinateFromHit(hitWithCoordinate.object)
      : getCoordinateFromGround();

    if (!coordinate || !explorationMoveMarkersVisible) return;
    const requested = requestExplorationMove(explorationSession, coordinate);
    if (requested) {
      explorationMoveMarkersVisible = false;
      clearExplorationMoveMarkers();
    }
  });
}


function isGamepadButtonPressed(button) {
  return Boolean(button && (button.pressed || button.value > 0.55));
}

function getGamepadFocusableElements(container) {
  if (!container) return [];
  return [...container.querySelectorAll(
    'button:not(:disabled), select:not(:disabled), input:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])'
  )].filter((element) => !element.hidden && element.getAttribute("aria-hidden") !== "true"
    && element.getClientRects().length > 0);
}

function moveGamepadFocus(direction) {
  const dialog = interfaceUI?.dialogs?.session ? interfaceUI.dialogs.element : null;
  const panel = !worldStatusDisplay?.inventoryPanel?.hidden
    ? worldStatusDisplay.inventoryPanel
    : !worldStatusDisplay?.characterPanel?.hidden
      ? worldStatusDisplay.characterPanel
      : !worldStatusDisplay?.bandoPanel?.hidden
        ? worldStatusDisplay.bandoPanel
        : null;
  const container = dialog ? interfaceUI.dialogs.choicesElement : panel;
  if (!container) return false;
  const elements = getGamepadFocusableElements(container);
  if (!elements.length) return false;
  let index = elements.indexOf(document.activeElement);
  if (index < 0) index = direction > 0 ? -1 : 0;
  index = (index + direction + elements.length) % elements.length;
  elements[index].focus({ preventScroll: true });
  elements[index].scrollIntoView?.({ block: "nearest", inline: "nearest" });
  gamepadInputState.menuFocusIndex = index;
  return true;
}

function moveVirtualKeyboardFocus(horizontal, vertical) {
  const container = interfaceUI?.dialogs?.choicesElement;
  const keys = [...(container?.querySelectorAll(".chess-rpg-dialog__virtual-key, [data-virtual-submit]") ?? [])]
    .filter((key) => !key.disabled && !key.hidden);
  if (!keys.length) return false;
  const current = keys.includes(document.activeElement) ? document.activeElement : keys[0];
  if (current !== document.activeElement) {
    current.focus({ preventScroll: true });
    return true;
  }
  const row = Number(current.dataset.keyRow);
  const column = Number(current.dataset.keyColumn);
  let candidates = keys.filter((key) => {
    const nextRow = Number(key.dataset.keyRow);
    const nextColumn = Number(key.dataset.keyColumn);
    if (horizontal) return nextRow === row && (horizontal > 0 ? nextColumn > column : nextColumn < column);
    return vertical > 0 ? nextRow > row : nextRow < row;
  });
  if (!candidates.length) {
    const maxRow = Math.max(...keys.map((key) => Number(key.dataset.keyRow) || 0));
    const targetRow = horizontal ? row : Math.max(0, Math.min(maxRow, row + vertical));
    candidates = keys.filter((key) => Number(key.dataset.keyRow) === targetRow);
  }
  if (!candidates.length) return false;
  candidates.sort((a, b) => {
    const aRow = Number(a.dataset.keyRow), aCol = Number(a.dataset.keyColumn);
    const bRow = Number(b.dataset.keyRow), bCol = Number(b.dataset.keyColumn);
    return (Math.abs(aRow - row) * 2 + Math.abs(aCol - column))
      - (Math.abs(bRow - row) * 2 + Math.abs(bCol - column));
  });
  candidates[0].focus({ preventScroll: true });
  candidates[0].scrollIntoView?.({ block: "nearest", inline: "nearest" });
  return true;
}

function moveMenuGamepadFocus(direction, menu) {
  const elements = getGamepadFocusableElements(menu);
  if (!elements.length) return false;
  let index = elements.indexOf(document.activeElement);
  if (index < 0) index = direction > 0 ? -1 : 0;
  index = (index + direction + elements.length) % elements.length;
  elements[index].focus({ preventScroll: true });
  elements[index].scrollIntoView?.({ block: "nearest", inline: "nearest" });
  gamepadInputState.menuFocusIndex = index;
  return true;
}

function focusFirstGamepadElement(container) {
  const elements = getGamepadFocusableElements(container);
  const first = elements.find((element) => !element.classList.contains("chess-rpg-character-panel__close")) ?? elements[0];
  if (!first) return false;
  first.focus({ preventScroll: true });
  first.scrollIntoView?.({ block: "nearest", inline: "nearest" });
  return true;
}

function getGamepadBoardCoordinate(raycaster) {
  if (!board?.group || !board?.getWorldPosition) return null;
  const hits = raycaster.intersectObjects(
    [...board.cells.values(), ...board.pieceGroup.children], true
  );
  for (const hit of hits) {
    let current = hit.object;
    while (current) {
      if (typeof current.userData?.coordinate === "string") return current.userData.coordinate;
      current = current.parent;
    }
  }

  const reference = board.getWorldPosition("a" + board.rows);
  if (!reference) return null;
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -reference.y);
  const intersection = new THREE.Vector3();
  if (!raycaster.ray.intersectPlane(plane, intersection)) return null;
  const local = board.group.worldToLocal(intersection.clone());
  const column = Math.round(local.x / board.tileSize + (board.columns - 1) / 2);
  const row = Math.round(local.z / board.tileSize + (board.rows - 1) / 2);
  if (column < 0 || column >= board.columns || row < 0 || row >= board.rows) return null;
  const alphabet = "abcdefghijklmnopqrstuvwxyz{|}~[]";
  return alphabet[column] ? alphabet[column] + (board.rows - row) : null;
}

function createGamepadState() {
  return {
    previousButtons: [], cursor: new THREE.Vector2(0, 0),
    cursorElement: null, tileMarker: null, interactionMarker: null,
    interactionLabel: null, interactionTarget: null, moveMarkers: [],
    moveMarkersVisible: false, lastCoordinate: null, raycaster: null,
    navigationCooldown: 0, menuSelectionActive: false, menuChoice: 1,
    menuFocusIndex: -1, connectedIndex: null,
  };
}

function getGamepadState(padIndex, isPrimary) {
  if (isPrimary) return gamepadInputState;
  if (!gamepadStates.has(padIndex)) gamepadStates.set(padIndex, createGamepadState());
  return gamepadStates.get(padIndex);
}

function ensureGamepadVisuals(state = gamepadInputState, padIndex = 0) {
  const palette = [0xf4d995, 0x70d9ff, 0xff8cc8, 0x9cf58b, 0xc5a2ff, 0xffa36c];
  const color = palette[Math.abs(padIndex) % palette.length];
  if (!state.cursor) state.cursor = new THREE.Vector2(0, 0);
  if (!state.cursorElement) {
    const cursor = document.createElement("div");
    cursor.id = padIndex === 0 ? "chess-rpg-gamepad-cursor" : "chess-rpg-gamepad-cursor-" + padIndex;
    cursor.className = "chess-rpg-gamepad-cursor";
    cursor.setAttribute("aria-hidden", "true");
    app.appendChild(cursor);
    state.cursorElement = cursor;
  }
  if (!state.tileMarker) {
    state.tileMarker = new THREE.Mesh(
      new THREE.RingGeometry(board.tileSize * 0.31, board.tileSize * 0.43, 24),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.98, side: THREE.DoubleSide, depthWrite: false })
    );
    state.tileMarker.rotation.x = -Math.PI / 2;
    state.tileMarker.visible = false;
    world.layers.effects.add(state.tileMarker);
  }
  if (!state.interactionMarker) {
    state.interactionMarker = new THREE.Mesh(
      new THREE.TorusGeometry(0.72, 0.075, 6, 20),
      new THREE.MeshBasicMaterial({ color, depthTest: false })
    );
    state.interactionMarker.visible = false;
    world.layers.effects.add(state.interactionMarker);
  }
  if (!state.interactionLabel) {
    const label = document.createElement("div");
    label.id = "chess-rpg-gamepad-interaction-" + padIndex;
    label.className = "chess-rpg-gamepad-interaction";
    label.textContent = "X • INTERAGIR";
    label.hidden = true;
    app.appendChild(label);
    state.interactionLabel = label;
  }
}

function hideGamepadVisuals(state) {
  if (!state) return;
  if (state.cursorElement) state.cursorElement.hidden = true;
  if (state.tileMarker) state.tileMarker.visible = false;
  if (state.interactionMarker) state.interactionMarker.visible = false;
  if (state.interactionLabel) state.interactionLabel.hidden = true;
  for (const marker of state.moveMarkers ?? []) {
    world?.layers?.effects?.remove(marker);
    marker.geometry?.dispose?.();
    marker.material?.dispose?.();
  }
  state.moveMarkers = [];
  state.interactionTarget = null;
  state.moveMarkersVisible = false;
}

function setGamepadInteractionTarget(target, state = gamepadInputState) {
  state.interactionTarget = target ?? null;
  if (!target) {
    if (state.interactionMarker) state.interactionMarker.visible = false;
    if (state.interactionLabel) state.interactionLabel.hidden = true;
    return;
  }
  state.interactionMarker.visible = true;
  state.interactionLabel.hidden = false;
  const data = target.userData ?? {};
  state.interactionLabel.textContent = (data.chestRoot || data.lootItem)
    ? getChestLootInteractionHint(chestLootSystem, target) : "X • INTERAGIR";
}

function cycleGamepadInteractionTarget(state, characterModel) {
  if (!worldInteractions || !characterModel || interfaceUI?.dialogs?.session) return false;
  const allies = new Set(getPartyMembers().map((member) => member.model));
  const candidates = worldInteractions.getInteractables().filter((target) => {
    if (!target?.position || target.visible === false || allies.has(target)) return false;
    const data = target.userData ?? {};
    const isNpcPiece = typeof data.pieceId === "string" && data.characterId !== "makemake" && data.pieceId !== "makemake";
    const isNearbyLoot = (data.chestRoot || data.lootItem) && isChestLootAdjacent(chestLootSystem, target, characterModel);
    return isNpcPiece || isNearbyLoot;
  }).sort((a, b) => characterModel.position.distanceTo(a.position) - characterModel.position.distanceTo(b.position));
  if (!candidates.length) {
    setGamepadInteractionTarget(null, state);
    return false;
  }
  const currentIndex = candidates.indexOf(state.interactionTarget);
  setGamepadInteractionTarget(candidates[(currentIndex + 1) % candidates.length], state);
  return true;
}

function confirmGamepadInteraction(state, characterModel) {
  const target = state.interactionTarget;
  if (!target || !worldInteractions || !characterModel) return false;
  const context = getInteractionContext(characterModel, target, board.tileSize);
  const isLootTarget = Boolean(target.userData?.chestRoot || target.userData?.lootItem);
  const text = isLootTarget ? "" : resolveWorldPieceReaction(target, context);
  const result = worldInteractions.onInteract({ target, context, text, actor: characterModel });
  if (isLootTarget && (target.userData?.chestRoot || target.parent)) setGamepadInteractionTarget(target, state);
  else setGamepadInteractionTarget(null, state);
  return Boolean(result?.handled ?? true);
}

function refreshGamepadMoveMarkers(state, session) {
  for (const marker of state.moveMarkers ?? []) {
    world.layers.effects.remove(marker);
    marker.geometry.dispose();
    marker.material.dispose();
  }
  state.moveMarkers = [];
  if (!state.moveMarkersVisible || !session || session.status !== "active") return;
  const palette = [0xf4d995, 0x70d9ff, 0xff8cc8, 0x9cf58b, 0xc5a2ff, 0xffa36c];
  const color = palette[Math.abs(state.connectedIndex ?? 0) % palette.length];
  for (const move of getExplorationAvailableMoves(session)) {
    const position = board.getWorldPosition(move.coordinate);
    const marker = new THREE.Mesh(
      new THREE.RingGeometry(board.tileSize * 0.25, board.tileSize * 0.39, 24),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false })
    );
    marker.rotation.x = -Math.PI / 2;
    marker.position.set(position.x, position.y + 0.04, position.z);
    marker.userData.explorationMoveCoordinate = move.coordinate;
    world.layers.effects.add(marker);
    state.moveMarkers.push(marker);
  }
}

function confirmGamepadAction(state, characterId, session, isPrimary) {
  const dialogs = interfaceUI?.dialogs;
  if (dialogs?.session) {
    if (!isPrimary) return false;
    const focused = dialogs.choicesElement.querySelector("button:focus");
    if (focused && !focused.disabled) focused.click();
    else if (dialogs.element.dataset.mode === "choices") {
      const first = getGamepadFocusableElements(dialogs.choicesElement)[0];
      if (first) first.click();
    } else if (!dialogs.nextButton.hidden) dialogs.nextButton.click();
    return true;
  }
  if (state.menuSelectionActive && isPrimary) {
    state.menuSelectionActive = false;
    updateGamepadMenuSelectionVisual(state);
    if (state.menuChoice === 0) {
      worldStatusDisplay?.characterButton?.click();
      globalThis.requestAnimationFrame?.(() => focusFirstGamepadElement(worldStatusDisplay?.characterPanel));
      return true;
    }
    if (state.menuChoice === 1) {
      worldStatusDisplay?.inventoryButton?.click();
      globalThis.requestAnimationFrame?.(() => focusFirstGamepadElement(worldStatusDisplay?.inventoryPanel));
      return true;
    }
    if (state.menuChoice === 2) {
      worldStatusDisplay?.bandoButton?.click();
      globalThis.requestAnimationFrame?.(() => focusFirstGamepadElement(worldStatusDisplay?.bandoPanel));
      return true;
    }
    worldStatusDisplay?.setPanelOpen?.(false);
    worldStatusDisplay?.setInventoryPanelOpen?.(false);
    worldStatusDisplay?.setBandoPanelOpen?.(false);
    return true;
  }
  const panel = !worldStatusDisplay?.bandoPanel?.hidden ? worldStatusDisplay.bandoPanel
    : !worldStatusDisplay?.inventoryPanel?.hidden ? worldStatusDisplay.inventoryPanel
      : !worldStatusDisplay?.characterPanel?.hidden ? worldStatusDisplay.characterPanel : null;
  if (panel) {
    if (!isPrimary) return false;
    const focused = panel.querySelector(":focus");
    if (focused && !focused.disabled) focused.click();
    else focusFirstGamepadElement(panel);
    return true;
  }
  const member = getPartyMembers().find((entry) => entry.id === characterId);
  if (state.interactionTarget) return confirmGamepadInteraction(state, member?.model);
  if (state.moveMarkersVisible && session && state.lastCoordinate) {
    const requested = requestExplorationMove(session, state.lastCoordinate);
    if (requested) {
      state.moveMarkersVisible = false;
      refreshGamepadMoveMarkers(state, session);
      if (state.tileMarker) state.tileMarker.visible = false;
    }
    return Boolean(requested);
  }
  return false;
}

function updateGamepadMenuSelectionVisual(state = gamepadInputState) {
  const buttons = [worldStatusDisplay?.characterButton, worldStatusDisplay?.inventoryButton, worldStatusDisplay?.bandoButton];
  buttons.forEach((button, index) => button?.classList.toggle("gamepad-menu-highlight",
    state.menuSelectionActive && state.menuChoice === index));
  const hint = document.getElementById("chess-rpg-gamepad-hint");
  if (!hint) return;
  if (state.menuSelectionActive) {
    const labels = ["PEÇAS", "INVENTÁRIO", "BANDO", "FECHAR PAINÉIS"];
    hint.textContent = "B: ◀ " + labels[state.menuChoice] + " ▶  •  X: SELECIONAR";
    hint.dataset.menuChoice = String(state.menuChoice);
  } else {
    hint.textContent = "B: MENU  •  L1: ZOOM −  •  R1: ZOOM +  •  L2/R2: BANDO";
    delete hint.dataset.menuChoice;
  }
}

function handleGamepadButton(index, state, characterId, session, isPrimary) {
  const game = getGameState();
  const inDialogue = Boolean(interfaceUI?.dialogs?.session);
  const panelOpen = !worldStatusDisplay?.characterPanel?.hidden
    || !worldStatusDisplay?.inventoryPanel?.hidden || !worldStatusDisplay?.bandoPanel?.hidden;
  if (index === 2) return confirmGamepadAction(state, characterId, session, isPrimary);
  if (index === 0 && game.current === GAME_STATES.EXPLORATION && !inDialogue && !panelOpen) {
    state.moveMarkersVisible = !state.moveMarkersVisible;
    refreshGamepadMoveMarkers(state, session);
    if (!state.moveMarkersVisible && state.tileMarker) state.tileMarker.visible = false;
    return true;
  }
  if (index === 3 && game.current === GAME_STATES.EXPLORATION && !inDialogue && !panelOpen) {
    const member = getPartyMembers().find((entry) => entry.id === characterId);
    return cycleGamepadInteractionTarget(state, member?.model);
  }
  if (index === 1 && isPrimary) {
    if (inDialogue) {
      state.menuSelectionActive = false;
      return moveGamepadFocus(1);
    }
    if (game.current === GAME_STATES.EXPLORATION && !game.isPaused) {
      state.menuChoice = (state.menuChoice + 1) % 4;
      state.menuSelectionActive = true;
      updateGamepadMenuSelectionVisual(state);
      return true;
    }
  }
  return false;
}

function updateGamepadControls(deltaTime) {
  const pads = getConnectedGamepads();
  syncGamepadAssignments(pads);
  const hint = document.getElementById("chess-rpg-gamepad-hint");
  if (!pads.length) {
    interfaceUI?.dialogs?.setGamepadMode?.(false);
    hideGamepadVisuals(gamepadInputState);
    for (const state of gamepadStates.values()) hideGamepadVisuals(state);
    gamepadStates.clear();
    gamepadTriggerStates.clear();
    lastGamepadCharacterSwitchAt = -Infinity;
    gamepadInputState.previousButtons = [];
    gamepadInputState.connectedIndex = null;
    gamepadInputState.menuSelectionActive = false;
    if (hint) hint.hidden = true;
    return;
  }

  const primaryIndex = pads[0].index;
  const game = getGameState();
  const visibleMenu = document.querySelector(".chess-rpg-menu:not([hidden])");
  const usedIndexes = new Set();

  for (const pad of pads) {
    const isPrimary = pad.index === primaryIndex;
    const state = getGamepadState(pad.index, isPrimary);
    usedIndexes.add(pad.index);
    let triggerState = gamepadTriggerStates.get(pad.index);
    if (!triggerState) {
      triggerState = { left: false, right: false };
      gamepadTriggerStates.set(pad.index, triggerState);
    }
    const leftTriggerDown = isGamepadButtonPressed(pad.buttons[6]);
    const rightTriggerDown = isGamepadButtonPressed(pad.buttons[7]);
    const leftTriggerJustPressed = leftTriggerDown && !triggerState.left;
    const rightTriggerJustPressed = rightTriggerDown && !triggerState.right;
    triggerState.left = leftTriggerDown;
    triggerState.right = rightTriggerDown;
    if (state.connectedIndex !== pad.index) {
      state.previousButtons = [];
      state.connectedIndex = pad.index;
    }
    const characterId = gamepadAssignments.get(pad.index);
    if (state.characterId !== characterId) {
      state.characterId = characterId ?? null;
      state.previousButtons = [];
      state.interactionTarget = null;
      state.moveMarkersVisible = false;
      refreshGamepadMoveMarkers(state, null);
    }
    if (!characterId) {
      hideGamepadVisuals(state);
      if (visibleMenu &&
          ([GAME_STATES.MAIN_MENU, GAME_STATES.GAME_OVER].includes(game.current) || game.isPaused)) {
        if (!isPrimary) continue;
        const menuButtons = getGamepadFocusableElements(visibleMenu);
        if (menuButtons.length && !visibleMenu.contains(document.activeElement)) {
          menuButtons[0].focus({ preventScroll: true });
        }
        for (const index of [2, 12, 13]) {
          if (isGamepadButtonPressed(pad.buttons[index]) && !state.previousButtons[index]) {
            if (index === 2) {
              const focused = menuButtons.includes(document.activeElement) ? document.activeElement : menuButtons[0];
              focused?.click();
            } else moveMenuGamepadFocus(index === 12 ? -1 : 1, visibleMenu);
          }
          state.previousButtons[index] = isGamepadButtonPressed(pad.buttons[index]);
        }
        const vertical = Math.abs(pad.axes[1] ?? 0) > 0.55 ? pad.axes[1] : 0;
        if (vertical && state.navigationCooldown <= 0) {
          moveMenuGamepadFocus(vertical > 0 ? 1 : -1, visibleMenu);
          state.navigationCooldown = 0.22;
        } else state.navigationCooldown = Math.max(0, state.navigationCooldown - deltaTime);
      } else if (game.current === GAME_STATES.EXPLORATION && pads.length > 1) {
        for (const index of [6, 7]) {
          const justPressed = index === 6 ? leftTriggerJustPressed : rightTriggerJustPressed;
          if (justPressed) {
            worldStatusDisplay?.setPanelOpen?.(false);
            worldStatusDisplay?.setInventoryPanelOpen?.(false);
            worldStatusDisplay?.setBandoPanelOpen?.(true);
            if (isPrimary) globalThis.requestAnimationFrame?.(() =>
              focusFirstGamepadElement(worldStatusDisplay?.bandoPanel));
          }
          state.previousButtons[index] = down;
        }
        if (isPrimary && hint) {
          hint.hidden = false;
          hint.textContent = "CONTROLE 1 • AGUARDANDO PEÇA • L2/R2: ABRIR BANDO";
        }
      } else if (isPrimary && hint) {
        hint.hidden = false;
        hint.textContent = "CONTROLE 1 • AGUARDANDO UMA PEÇA NO BANDO (" + getPartyMembers().length + " integrantes)";
      }
      continue;
    }
    const member = getPartyMembers().find((entry) => entry.id === characterId);
    if (!member?.model) continue;
    const session = ensureCharacterExplorationSession(characterId);
    ensureGamepadVisuals(state, pad.index);
    if (isPrimary) {
      interfaceUI?.dialogs?.setGamepadMode?.(true);
      if (hint) {
        hint.hidden = false;
        hint.textContent = pads.length > 1
          ? "CONTROLE 1 • " + getPartyMemberDisplayName(characterId) + "  |  " + pads.length + " JOGADORES • L2/R2: BANDO"
          : "B: MENU  •  L1: ZOOM −  •  R1: ZOOM +  •  L2/R2: TROCAR PERSONAGEM  •  X: CONFIRMAR";
      }
    }
    if (state.cursorElement) state.cursorElement.hidden = false;
    const pressed = (index) => isGamepadButtonPressed(pad.buttons[index]);

    if (visibleMenu && ([GAME_STATES.MAIN_MENU, GAME_STATES.GAME_OVER].includes(game.current) || game.isPaused)) {
      if (!isPrimary) continue;
      hideGamepadVisuals(state);
      if (hint) {
        hint.hidden = false;
        hint.textContent = "↑/↓ OU ANALÓGICO: NAVEGAR  •  X: CONFIRMAR";
      }
      const menuButtons = getGamepadFocusableElements(visibleMenu);
      if (menuButtons.length && !visibleMenu.contains(document.activeElement)) {
        menuButtons[0].focus({ preventScroll: true });
        state.menuFocusIndex = 0;
      }
      for (const index of [2, 12, 13]) {
        if (pressed(index) && !state.previousButtons[index]) {
          if (index === 2) {
            const focused = menuButtons.includes(document.activeElement) ? document.activeElement : menuButtons[0];
            focused?.click();
          } else moveMenuGamepadFocus(index === 12 ? -1 : 1, visibleMenu);
        }
        state.previousButtons[index] = pressed(index);
      }
      if (state.navigationCooldown > 0) state.navigationCooldown = Math.max(0, state.navigationCooldown - deltaTime);
      else {
        const vertical = Math.abs(pad.axes[1] ?? 0) > 0.55 ? pad.axes[1] : 0;
        if (vertical) {
          moveMenuGamepadFocus(vertical > 0 ? 1 : -1, visibleMenu);
          state.navigationCooldown = 0.22;
        }
      }
      continue;
    }

    if (game.current === GAME_STATES.BATTLE && !game.isPaused && blackPawnArenaView) {
      if (!isPrimary) continue;
      if (state.cursorElement) state.cursorElement.hidden = true;
      if (state.tileMarker) state.tileMarker.visible = false;
      if (state.interactionLabel) state.interactionLabel.hidden = true;
      if (hint) hint.textContent = (blackPawnArenaView?.isTipsOpen?.() ?? false)
        ? "X: ENTENDI  •  B: FECHAR DICAS" : "A: PEÇAS  •  Y: DESTINOS  •  X: MOVER  •  B: DICAS";
      for (const index of [0, 1, 2, 3]) {
        if (pressed(index) && !state.previousButtons[index]) {
          if (index === 0) blackPawnArenaView.gamepadCyclePiece(1);
          if (index === 1) blackPawnArenaView.gamepadToggleTips();
          if (index === 2) blackPawnArenaView.gamepadConfirmMove();
          if (index === 3) blackPawnArenaView.gamepadCycleDestination(1);
        }
        state.previousButtons[index] = pressed(index);
      }
      if (!(blackPawnArenaView?.isTipsOpen?.() ?? false)) {
        if (state.navigationCooldown > 0) state.navigationCooldown = Math.max(0, state.navigationCooldown - deltaTime);
        else {
          const horizontal = Math.abs(pad.axes[0] ?? 0) > 0.55 ? pad.axes[0] : 0;
          const vertical = Math.abs(pad.axes[1] ?? 0) > 0.55 ? pad.axes[1] : 0;
          const direction = pressed(12) || pressed(15) || horizontal > 0.55 || vertical > 0.55 ? 1
            : pressed(13) || pressed(14) || horizontal < -0.55 || vertical < -0.55 ? -1 : 0;
          if (direction) {
            const selection = blackPawnArenaView.getGamepadSelection();
            if (selection.pieceId && selection.destinations.length) blackPawnArenaView.gamepadCycleDestination(direction);
            else blackPawnArenaView.gamepadCyclePiece(direction);
            state.navigationCooldown = 0.22;
          }
        }
      }
      continue;
    }

    if (game.current !== GAME_STATES.EXPLORATION || game.isPaused) {
      hideGamepadVisuals(state);
      continue;
    }

    for (const index of [0, 1, 2, 3, 4, 5, 6, 7]) {
      const justPressed = index === 6 ? leftTriggerJustPressed
        : index === 7 ? rightTriggerJustPressed
        : pressed(index) && !state.previousButtons[index];
      if (justPressed) {
        if (index === 6 || index === 7) {
          if (pads.length > 1) {
            worldStatusDisplay?.setPanelOpen?.(false);
            worldStatusDisplay?.setInventoryPanelOpen?.(false);
            worldStatusDisplay?.setBandoPanelOpen?.(true);
            if (isPrimary) globalThis.requestAnimationFrame?.(() => focusFirstGamepadElement(worldStatusDisplay?.bandoPanel));
          } else if (isPrimary) {
            const now = globalThis.performance?.now?.() ?? Date.now();
            if (now - lastGamepadCharacterSwitchAt >= GAMEPAD_CHARACTER_SWITCH_COOLDOWN_MS) {
              if (switchControlledCharacter(index === 6 ? -1 : 1)) {
                lastGamepadCharacterSwitchAt = now;
              }
            }
          }
        } else if (index !== 4 && index !== 5) {
          handleGamepadButton(index, state, characterId, session, isPrimary);
        }
      }
      state.previousButtons[index] = pressed(index);
    }

    const dialogOpen = Boolean(interfaceUI?.dialogs?.session);
    const panelOpen = !worldStatusDisplay?.characterPanel?.hidden
      || !worldStatusDisplay?.inventoryPanel?.hidden || !worldStatusDisplay?.bandoPanel?.hidden;
    const leftX = Math.abs(pad.axes[0] ?? 0) > 0.16 ? pad.axes[0] : 0;
    const leftY = Math.abs(pad.axes[1] ?? 0) > 0.16 ? pad.axes[1] : 0;
    const rightX = Math.abs(pad.axes[2] ?? 0) > 0.16 ? pad.axes[2] : 0;
    const rightY = Math.abs(pad.axes[3] ?? 0) > 0.16 ? pad.axes[3] : 0;
    const dpadUp = pressed(12), dpadDown = pressed(13), dpadLeft = pressed(14), dpadRight = pressed(15);

    if (dialogOpen || panelOpen) {
      if (!isPrimary) continue;
      if (state.navigationCooldown > 0) state.navigationCooldown = Math.max(0, state.navigationCooldown - deltaTime);
      else {
        const navX = Math.abs(rightX) > 0.45 ? rightX : leftX;
        const navY = Math.abs(rightY) > 0.45 ? rightY : leftY;
        const virtualKeyboardActive = dialogOpen
          && interfaceUI?.dialogs?.element?.dataset.gamepadKeyboard === "true"
          && interfaceUI.dialogs.element.dataset.mode === "input";
        const horizontal = dpadRight || navX > 0.55 ? 1 : dpadLeft || navX < -0.55 ? -1 : 0;
        const vertical = dpadDown || navY > 0.55 ? 1 : dpadUp || navY < -0.55 ? -1 : 0;
        if (virtualKeyboardActive && (horizontal || vertical)) {
          moveVirtualKeyboardFocus(horizontal, vertical);
          state.navigationCooldown = 0.22;
        } else {
          const direction = dpadDown || dpadRight || navX > 0.55 || navY > 0.55 ? 1
            : dpadUp || dpadLeft || navX < -0.55 || navY < -0.55 ? -1 : 0;
          if (direction) {
            moveGamepadFocus(direction);
            state.navigationCooldown = 0.22;
          }
        }
      }
      continue;
    }

    if (isPrimary && cameraController?.controls?.target) {
      const zoomAxis = Number(pressed(5)) - Number(pressed(4));
      if (zoomAxis) {
        const controls = cameraController.controls;
        const offset = cameraController.camera.position.clone().sub(controls.target);
        const distance = THREE.MathUtils.clamp(offset.length() * Math.exp(-zoomAxis * 1.25 * deltaTime),
          controls.minDistance ?? 3, controls.maxDistance ?? 16);
        offset.setLength(distance);
        cameraController.camera.position.copy(controls.target).add(offset);
        cameraController.camera.lookAt(controls.target);
        controls.update();
      }
      if ((leftX || leftY) && cameraController?.controls?.target) {
        const controls = cameraController.controls;
        const offset = cameraController.camera.position.clone().sub(controls.target);
        const spherical = new THREE.Spherical().setFromVector3(offset);
        spherical.theta -= leftX * 2.35 * deltaTime;
        spherical.phi = THREE.MathUtils.clamp(spherical.phi + leftY * 1.9 * deltaTime, 0.12, Math.PI * 0.49);
        cameraController.camera.position.copy(controls.target).add(new THREE.Vector3().setFromSpherical(spherical));
        cameraController.camera.lookAt(controls.target);
        controls.update();
      }
    }

    if (rightX || rightY) {
      state.cursor.x = THREE.MathUtils.clamp(state.cursor.x + rightX * 1.35 * deltaTime, -0.96, 0.96);
      state.cursor.y = THREE.MathUtils.clamp(state.cursor.y - rightY * 1.35 * deltaTime, -0.92, 0.92);
    }
    const rect = renderer.domElement.getBoundingClientRect();
    state.cursorElement.style.left = (rect.left + (state.cursor.x * 0.5 + 0.5) * rect.width) + "px";
    state.cursorElement.style.top = (rect.top + (-state.cursor.y * 0.5 + 0.5) * rect.height) + "px";
    state.raycaster ??= new THREE.Raycaster();
    cameraController.camera.updateMatrixWorld(true);
    state.raycaster.setFromCamera(state.cursor, cameraController.camera);
    const coordinate = getGamepadBoardCoordinate(state.raycaster);
    state.lastCoordinate = coordinate;
    if (coordinate && state.tileMarker) {
      const position = board.getWorldPosition(coordinate);
      state.tileMarker.position.set(position.x, position.y + 0.045, position.z);
      state.tileMarker.visible = state.moveMarkersVisible;
    } else if (state.tileMarker) state.tileMarker.visible = false;

    if (state.interactionTarget?.position) {
      const target = state.interactionTarget;
      state.interactionMarker.position.set(target.position.x,
        target.position.y + Number(target.userData?.speechHeight ?? 2.2) + 0.3, target.position.z);
      const projected = state.interactionMarker.position.clone().project(cameraController.camera);
      state.interactionLabel.style.left = (rect.left + (projected.x * 0.5 + 0.5) * rect.width) + "px";
      state.interactionLabel.style.top = (rect.top + (-projected.y * 0.5 + 0.5) * rect.height) + "px";
      state.interactionLabel.hidden = projected.z < -1 || projected.z > 1;
    }
  }

  for (const [index, state] of gamepadStates) {
    if (!usedIndexes.has(index)) {
      hideGamepadVisuals(state);
      gamepadStates.delete(index);
      gamepadTriggerStates.delete(index);
    }
  }
}

function handleResize() {
  if (!renderer || !cameraController) return;

  const width = viewport.clientWidth || window.innerWidth;
  const height = viewport.clientHeight || window.innerHeight;

  renderer.setSize(width, height);
  resizeWorldCamera(cameraController, width, height);
}

function cleanup() {
  if (disposed) return;
  disposed = true;

  if (phaseIntroTimer !== null) globalThis.clearTimeout(phaseIntroTimer);
  phaseIntroElement?.remove();
  phaseIntroElement = null;
  phaseIntroTimer = null;
  window.cancelAnimationFrame(animationFrameId);
  clearWorldInput(explorationController);

  if (explorationSession) stopExploration(explorationSession);
  clearExplorationMoveMarkers();

  unsubscribeGameState?.();
  if (ambientPieceMovement) stopAmbientPieceMovement(ambientPieceMovement);
  if (stationaryPieceTaunts) destroyStationaryPieceTaunts(stationaryPieceTaunts);
  stationaryPieceTaunts = null;
  if (companionFollower) stopCompanionFollower(companionFollower);
  if (jokerFollower) stopCompanionFollower(jokerFollower);
  if (blackPawnFollower) stopCompanionFollower(blackPawnFollower);
  if (blackBishopFollower) stopCompanionFollower(blackBishopFollower);
  if (blackPawnBFollower) stopCompanionFollower(blackPawnBFollower);
  if (blackHorseAFollower) stopCompanionFollower(blackHorseAFollower);
  if (blackHorseBFollower) stopCompanionFollower(blackHorseBFollower);
  if (worldInteractions) destroyWorldInteractionSystem(worldInteractions);
  if (chestLootSystem) destroyChestLootSystem(chestLootSystem);
  dropItemDialog?.destroy();
  dropItemDialog = null;
  if (speechBubbles) destroyWorldSpeechBubbles(speechBubbles);
  if (worldStatusDisplay) destroyWorldStatusDisplay(worldStatusDisplay);
  audioEvents?.destroy();
  audioSystem?.destroyAudioSystem();
  disposeWorldCamera(cameraController);
  if (board?.status === "active") disposeKingdomMap(board);
  disposeWorld(world);
  renderer.dispose();
}

try {
  await createScene();
  const ui = createInterface();
  interfaceUI = ui;
  setupExplorationClickControls();

  unsubscribeGameState = subscribeToGameState((state) => handleGameStateChange(state, ui));

  let pendingDevelopmentAct = null;
  try {
    const storedAct = Number(globalThis.sessionStorage?.getItem("chessRPG:developmentStartAct"));
    globalThis.sessionStorage?.removeItem("chessRPG:developmentStartAct");
    if ([1, 2, 3].includes(storedAct)) pendingDevelopmentAct = storedAct;
  } catch {}
  if (pendingDevelopmentAct !== null) {
    try {
      setGameState(GAME_STATES.EXPLORATION);
      await activateActMap(pendingDevelopmentAct, { showIntro: true });
      showLootNotification(`Modo de desenvolvimento: Ato ${pendingDevelopmentAct} iniciado diretamente.`, "success");
    } catch (error) {
      setGameState(GAME_STATES.MAIN_MENU);
      showLootNotification(`Não foi possível iniciar o Ato ${pendingDevelopmentAct}: ${error.message}`, "error");
    }
  }

  window.addEventListener("keydown", (event) => handleKeyDown(event, ui));
  window.addEventListener("keyup", handleKeyUp);
  window.addEventListener("blur", () => clearWorldInput(explorationController));
  window.addEventListener("gamepadconnected", (event) => {
    gamepadInputState.connectedIndex = event.gamepad.index;
    const hint = document.getElementById("chess-rpg-gamepad-hint");
    if (hint) hint.hidden = false;
  });
  window.addEventListener("gamepaddisconnected", () => {
    gamepadInputState.connectedIndex = null;
    gamepadInputState.previousButtons = [];
    setGamepadInteractionTarget(null);
  });
  window.addEventListener("resize", handleResize);
  window.addEventListener("pagehide", cleanup, { once: true });

  animate();

  // API de desenvolvimento para conectar os próximos sistemas sem expor
  // variáveis globais individuais.
  window.chessRPG = Object.freeze({
    THREE,
    world,
    board,
    worldPieces,
    playerModel,
    companionModel,
    cameraController,
    orbitControls: cameraController.controls,
    explorationController,
    companionFollower,
    ambientPieceMovement,
    worldInteractions,
    speechBubbles,
    worldStatusDisplay,
    getWorldStatus: () => getWorldStatusSnapshot(worldStatusDisplay),
    getInventory: (characterId) => getInventorySnapshot(characterInventories, characterId),
    getInventories: () => getInventorySnapshots(characterInventories),
    getActiveInventory: () => getInventorySnapshot(characterInventories, getActiveCharacterId()),
    getInventorySlotUpgradeCost,
    upgradeInventorySlots: (characterId) => upgradeWorldPieceInventorySlots(
      worldStatusDisplay,
      characterId === "joker-pawn" ? "joker-pawn-player" : characterId,
      characterInventories
    ),
    registerItem: (definition) => {
      const item = registerItemDefinition(itemCatalog, createItemDefinition(definition));
      refreshWorldStatusCharacterPanel(worldStatusDisplay);
      return item;
    },
    getItemCatalog: () => getItemCatalogSnapshot(itemCatalog),
    getChestLoot: () => getChestLootSnapshot(chestLootSystem),
    dropInventoryItem: (characterId, itemId, quantity = 1) => {
      const result = dropInventoryItem(chestLootSystem, characterId, itemId, quantity);
      refreshWorldStatusCharacterPanel(worldStatusDisplay);
      return result;
    },
    getTotalCarriedGCC,
    getPartyCharacterIds,
    addInventoryItem: (characterId, itemId, quantity = 1) => {
      const result = addInventoryItem(characterInventories, characterId, itemCatalog, itemId, quantity);
      if (itemId === "gcc-coin") refreshGlobalGCC();
      refreshWorldStatusCharacterPanel(worldStatusDisplay);
      return result;
    },
    removeInventoryItem: (characterId, itemId, quantity = 1) => {
      const result = removeInventoryItem(characterInventories, characterId, itemCatalog, itemId, quantity);
      if (itemId === "gcc-coin") refreshGlobalGCC();
      refreshWorldStatusCharacterPanel(worldStatusDisplay);
      return result;
    },
    countInventoryItem: (characterId, itemId) => countInventoryItem(characterInventories, characterId, itemId),
    getInventoryWeight: (characterId) => getInventoryWeight(characterInventories, characterId, itemCatalog),
    getItemStackUpgradeLevel: (characterId, itemId) => getItemStackUpgradeLevel(characterInventories, characterId, itemId),
    setItemStackUpgradeLevel: (characterId, itemId, level) => setItemStackUpgradeLevel(characterInventories, characterId, itemId, level),
    getItemStackUpgradeCost,
    getInventoryItemStackLimit: (characterId, itemId) => getInventoryItemStackLimit(
      characterInventories, characterId, itemCatalog, itemId
    ),
    upgradeItemStackCapacity: (characterId, itemId) => {
      const statusId = characterId === "joker-pawn" ? "joker-pawn-player" : characterId;
      return upgradeWorldPieceItemStack(
        worldStatusDisplay, statusId, itemId, characterInventories, itemCatalog
      );
    },
    addGCC: (amount) => {
      const quantity = Math.floor(Number(amount));
      if (!Number.isFinite(quantity) || quantity < 1) {
        throw new RangeError("A quantidade de GCC precisa ser um inteiro positivo.");
      }
      const characterId = getActiveCharacterId();
      const result = addInventoryItem(characterInventories, characterId, itemCatalog, "gcc-coin", quantity);
      refreshGlobalGCC();
      refreshWorldStatusCharacterPanel(worldStatusDisplay);
      return result;
    },
    getPieceProgression: (id) => getWorldPieceStatus(worldStatusDisplay, id),
    upgradeTimeContribution: (characterId) => upgradeWorldPieceTimeContribution(
      worldStatusDisplay,
      characterId === "joker-pawn" ? "joker-pawn-player" : characterId
    ),
    getSharedTimeContribution: (characterIds) => {
      if (!Array.isArray(characterIds)) throw new TypeError("Informe as peças participantes da batalha.");
      return characterIds.reduce((total, characterId) => {
        const statusId = characterId === "joker-pawn" ? "joker-pawn-player" : characterId;
        return total + (getWorldPieceStatus(worldStatusDisplay, statusId).timeContributionSeconds ?? 0);
      }, 0);
    },
    createCommonBattle: ({ id, pieces, firstTurn, participantCharacterIds = [], castlingRights = null, metadata = {} }) => {
      if (!Array.isArray(participantCharacterIds)) {
        throw new TypeError("participantCharacterIds precisa ser uma lista.");
      }
      const timeContributionSeconds = participantCharacterIds.reduce((total, characterId) => {
        const statusId = characterId === "joker-pawn" ? "joker-pawn-player" : characterId;
        return total + (getWorldPieceStatus(worldStatusDisplay, statusId).timeContributionSeconds ?? 0);
      }, 0);
      return createBattleState({
        id,
        type: BATTLE_TYPES.COMMON,
        pieces,
        firstTurn,
        castlingRights,
        metadata: { ...metadata, participantCharacterIds, timeContributionSeconds },
      });
    },
    getBattleTimer: (battle, now) => getBattleTimerSnapshot(battle, now),
    updateBattleTimer: (battle, now) => updateBattleTimer(battle, now),
    addPieceXP: (id, amount) => {
      const progress = addWorldPieceXP(worldStatusDisplay, id, amount);
      refreshGlobalGCC();
      return progress;
    },
    rewardDefeatedPiece: (type, recipientId = (activeCharacterId === "makemake" ? "makemake" : activeCharacterId === "black-pawn-a" ? "black-pawn-a" : "joker-pawn-player")) => {
      const reward = grantWorldPieceDefeatReward(worldStatusDisplay, type, recipientId);
      const characterId = recipientId === "joker-pawn-player" || recipientId === "joker-pawn"
        ? "joker-pawn"
        : recipientId;
      const currency = addInventoryItem(
        characterInventories, characterId, itemCatalog, "gcc-coin", reward.gcc
      );
      refreshGlobalGCC();
      refreshWorldStatusCharacterPanel(worldStatusDisplay);
      return { ...reward, currency };
    },
    rewardTreasureChest: () => {
      const reward = grantWorldChestReward(worldStatusDisplay);
      const characterId = getActiveCharacterId();
      const currency = addInventoryItem(
        characterInventories, characterId, itemCatalog, "gcc-coin", reward
      );
      refreshGlobalGCC();
      refreshWorldStatusCharacterPanel(worldStatusDisplay);
      return { reward, currency };
    },
    restoreWorldStatus: (snapshot) => restoreWorldStatusSnapshot(worldStatusDisplay, snapshot),
    tileOccupancy,
    audioSystem,
    audioEvents,
    ui,
    kingdomMap: board,
    saveCampaign: () => saveCurrentCampaign(ui.notifications),
    loadCampaign: () => loadCurrentCampaign(ui.notifications),
    onBattleAudioEvent: (eventName) => audioEvents?.play(eventName),
    getBlackPawnStory: () => ({ ...blackPawnStoryState }),
    getState: getGameState,
  });
} catch (error) {
  showStartupError(error);
}
