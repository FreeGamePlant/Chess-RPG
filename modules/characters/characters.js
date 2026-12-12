// modules/characters/characters.js
// Registro central: conecta definições e modelos visuais dos personagens.
// Novos personagens podem ser adicionados aqui sem alterar os sistemas de jogo.

import {
  createJokerPawnWorldModel,
  createJokerPawnBattleModel,
  getJokerPawnDefinition,
} from "./jokerPawn.js?v=battleScale02";
import {
  createMakemakeWorldModel,
  createMakemakeBattleModel,
  getMakemakeDefinition,
} from "./makemake.js?v=battleScale02";
import {
  createPawnWorldModel,
  createPawnBattleModel,
  getPawnDefinition,
} from "./pawn.js?v=battleScale02";
import {
  createHorseWorldModel,
  createHorseBattleModel,
  getHorseDefinition,
} from "./horse.js?v=battleScale02";
import {
  createBishopWorldModel,
  createBishopBattleModel,
  getBishopDefinition,
} from "./bishop.js?v=battleScale02";
import {
  createRookWorldModel,
  createRookBattleModel,
  getRookDefinition,
} from "./rook.js?v=battleScale02";
import {
  createCardinalWorldModel,
  createCardinalBattleModel,
  getCardinalDefinition,
} from "./cardinal.js?v=battleScale02";
import {
  createQueenWorldModel,
  createQueenBattleModel,
  getQueenDefinition,
} from "./queen.js?v=battleScale02";
import {
  createKingWorldModel,
  createKingBattleModel,
  getKingDefinition,
} from "./king.js?v=battleScale02";
import {
  createJokerWorldModel,
  createJokerBattleModel,
  getJokerDefinition,
} from "./joker.js?v=battleScale02";
import {
  createJesterWorldModel,
  createJesterBattleModel,
  getJesterDefinition,
} from "./jester.js?v=battleScale02";
import {
  createWizardWorldModel,
  createWizardBattleModel,
  getWizardDefinition,
} from "./wizard.js?v=battleScale02";
import {
  createMagicianWorldModel,
  createMagicianBattleModel,
  getMagicianDefinition,
} from "./magician.js?v=battleScale02";

const CHARACTER_MODULES = Object.freeze({
  "joker-pawn": {
    getDefinition: getJokerPawnDefinition,
    world: createJokerPawnWorldModel,
    battle: createJokerPawnBattleModel,
  },
  makemake: {
    getDefinition: getMakemakeDefinition,
    world: createMakemakeWorldModel,
    battle: createMakemakeBattleModel,
  },
  pawn: {
    getDefinition: getPawnDefinition,
    world: createPawnWorldModel,
    battle: createPawnBattleModel,
  },
  horse: {
    getDefinition: getHorseDefinition,
    world: createHorseWorldModel,
    battle: createHorseBattleModel,
  },
  bishop: {
    getDefinition: getBishopDefinition,
    world: createBishopWorldModel,
    battle: createBishopBattleModel,
  },
  rook: {
    getDefinition: getRookDefinition,
    world: createRookWorldModel,
    battle: createRookBattleModel,
  },
  cardinal: {
    getDefinition: getCardinalDefinition,
    world: createCardinalWorldModel,
    battle: createCardinalBattleModel,
  },
  queen: {
    getDefinition: getQueenDefinition,
    world: createQueenWorldModel,
    battle: createQueenBattleModel,
  },
  king: {
    getDefinition: getKingDefinition,
    world: createKingWorldModel,
    battle: createKingBattleModel,
  },
  joker: {
    getDefinition: getJokerDefinition,
    world: createJokerWorldModel,
    battle: createJokerBattleModel,
  },
  jester: {
    getDefinition: getJesterDefinition,
    world: createJesterWorldModel,
    battle: createJesterBattleModel,
  },
  wizard: {
    getDefinition: getWizardDefinition,
    world: createWizardWorldModel,
    battle: createWizardBattleModel,
  },
  magician: {
    getDefinition: getMagicianDefinition,
    world: createMagicianWorldModel,
    battle: createMagicianBattleModel,
  },
});

export const CHARACTER_IDS = Object.freeze(Object.keys(CHARACTER_MODULES));

// Retorna a definição de um personagem sem expor o registro interno.
export function getCharacterDefinition(characterId) {
  const characterModule = CHARACTER_MODULES[characterId];

  if (!characterModule) {
    throw new Error(`Personagem não registrado: ${characterId}`);
  }

  return characterModule.getDefinition();
}

export function getAllCharacterDefinitions() {
  return CHARACTER_IDS.map((characterId) =>
    getCharacterDefinition(characterId)
  );
}

// Cria o modelo apropriado: "world" para exploração ou "battle" para combate.
export function createCharacterModel(
  THREE,
  characterId,
  renderMode = "world",
  options = {}
) {
  const characterModule = CHARACTER_MODULES[characterId];

  if (!characterModule) {
    throw new Error(`Personagem não registrado: ${characterId}`);
  }

  const factory = characterModule[renderMode];

  if (!factory) {
    throw new Error(`Modo de renderização inválido: ${renderMode}`);
  }

  return factory(THREE, options);
}

export function hasCharacter(characterId) {
  return Object.hasOwn(CHARACTER_MODULES, characterId);
}
