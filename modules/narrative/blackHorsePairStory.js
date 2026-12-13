// Narrativa dos dois Cavalos Pretos do Centro do Reino.
const node = (id, speaker, text, nextId = null, choices = undefined) => ({
  id, speaker, text, tension: 0.18,
  ...(nextId ? { nextId } : {}),
  ...(choices ? { choices } : {}),
});
const choice = (id, label, nextId, extra = {}) => ({ id, label, nextId, ...extra });

export const BLACK_HORSE_CONFIG = Object.freeze({
  "black-horse-a": Object.freeze({
    coordinate: "f20", displayName: "Cavalo Preto A", foodId: "fish", foodName: "Peixes", foodQuantity: 2,
    xp: 371, mastery: 3, gcc: 15, battleMateTarget: 1,
  }),
  "black-horse-b": Object.freeze({
    coordinate: "i23", displayName: "Cavalo Preto B", foodId: "bread", foodName: "Pão", foodQuantity: 1,
    xp: 371, mastery: 3, gcc: 15, battleMateTarget: 1,
  }),
});

export function createBlackHorseStoryState(saved = {}) {
  return {
    "black-horse-a": {
      recruited: Boolean(saved["black-horse-a"]?.recruited),
      defeated: Boolean(saved["black-horse-a"]?.defeated),
      challengeDeclined: Boolean(saved["black-horse-a"]?.challengeDeclined),
      gccGranted: Boolean(saved["black-horse-a"]?.gccGranted),
      displayName: String(saved["black-horse-a"]?.displayName ?? "Cavalo Preto A"),
    },
    "black-horse-b": {
      recruited: Boolean(saved["black-horse-b"]?.recruited),
      defeated: Boolean(saved["black-horse-b"]?.defeated),
      challengeDeclined: Boolean(saved["black-horse-b"]?.challengeDeclined),
      gccGranted: Boolean(saved["black-horse-b"]?.gccGranted),
      displayName: String(saved["black-horse-b"]?.displayName ?? "Cavalo Preto B"),
    },
    pairBattleCompleted: Boolean(saved.pairBattleCompleted),
    pairBattleStarted: Boolean(saved.pairBattleStarted),
    towerReleased: Boolean(saved.towerReleased),
    towerOutcome: saved.towerOutcome === "recruited" || saved.towerOutcome === "defeated"
      ? saved.towerOutcome : null,
    towerLastNodeId: null,
  };
}

export function getBlackRookDepartureDialogue(outcome) {
  const defeated = outcome === "defeated";
  return {
    id: "black-rook-a-departure",
    startId: "departure",
    nodes: [{
      id: "departure",
      speaker: "Torre Preta A",
      text: defeated
        ? "Eita, vocês mataram os dois Cavaleiros do Centro? Tô fora, eu bato as minhas botas!"
        : "Uau, os dois cavaleiros estão do seu lado! Bem, me retiro daqui...",
      tension: 0.12,
    }],
  };
}

export function getBlackHorseDialogue(characterId, state, foodQuantity = 0) {
  const config = BLACK_HORSE_CONFIG[characterId];
  const horseState = state?.[characterId];
  if (!config || !horseState) throw new TypeError("Cavalo Preto inválido.");
  if (horseState.recruited || horseState.defeated) {
    return {
      id: `${characterId}-already-resolved`, startId: "resolved",
      nodes: [node("resolved", horseState.displayName || config.displayName, "...")],
    };
  }

  const requiredFoodQuantity = config.foodQuantity;
  const hasFood = foodQuantity >= requiredFoodQuantity;
  const horseName = horseState.displayName || config.displayName;
  const nodes = [
    node("greeting", horseName, "Prrrrrrrrrrrrfffff", null, [
      choice("joker-greeting", 'Joker Pawn: "OII! você quer algo? OwO"', "food-offer"),
      choice("makemake-greeting", 'Makemake: "Olá, tem algo a ofender também?"',
        state?.[characterId === "black-horse-a" ? "black-horse-b" : "black-horse-a"]?.recruited
          ? "food-offer" : "challenge-offer"),
    ]),
    node("food-offer", horseName, "Com certeza!!! prfffff", "food-question"),
    node("food-question", horseName, `Você tem ${requiredFoodQuantity} ${config.foodName.toLocaleLowerCase("pt-BR")}${requiredFoodQuantity > 1 ? "?" : "?"}`, null, hasFood
      ? [
          choice("give-food", `Entregar ${requiredFoodQuantity} ${config.foodName.toLocaleLowerCase("pt-BR")}`, "food-recruited", {
            action: true, horseRecruit: characterId, speaker: "Joker Pawn",
            speech: "Aqui estão! (づ｡◕‿‿◕｡)づ",
          }),
          choice("refuse-food", "Não entregar o alimento", "food-declined", {
            action: true, speaker: "Joker Pawn",
            speech: "Hmm... pensando melhor, vou guardar esses alimentos.",
          }),
        ]
      : [choice("no-food", "Não temos alimentos...", "no-food-end", {
          action: true, speaker: "Joker Pawn", speech: `Não temos ${config.foodName.toLocaleLowerCase("pt-BR")}${requiredFoodQuantity > 1 ? " suficientes" : ""}...`,
        })]),
    node("no-food-end", horseName, "..."),
    node("food-recruited", horseName, "Prrrr! Negócio fechado! Agora somos parceiros!"),
    node("food-declined", horseName, "Tudo bem! Se mudar de ideia, estarei por aqui."),
    node("challenge-offer", horseName,
      "Sim! Uma batalha de eu e meu amigo ali contra vocês! Vocês terão que dar um xeque-mate em mim e outro no meu amigo para ganhar. Eu darei como recompensa de treino 10 moedas GCCs.",
      null, [
        choice("accept-challenge", "Aceitar o desafio", "battle-ready"),
        choice("reject-challenge", "Rejeitar", "challenge-declined"),
      ]),
    node("battle-ready", "Makemake", "Um em cada um? Muito bem. Vamos acabar logo com isso."),
    node("challenge-declined", horseName, "Prrrr... quando mudarem de ideia, estaremos por aqui."),
  ];
  return { id: `${characterId}-dialogue`, startId: "greeting", nodes };
}

export function markBlackHorseRecruited(state, characterId) {
  if (!BLACK_HORSE_CONFIG[characterId] || !state?.[characterId]) return false;
  state[characterId].recruited = true;
  return true;
}

export function markBlackHorseDefeated(state, characterId) {
  if (!BLACK_HORSE_CONFIG[characterId] || !state?.[characterId]) return false;
  state[characterId].defeated = true;
  return true;
}

export function areBothBlackHorsesResolved(state) {
  return ["black-horse-a", "black-horse-b"].every((id) =>
    Boolean(state?.[id]?.recruited || state?.[id]?.defeated)
  );
}

export function areBothBlackHorsesRecruited(state) {
  return ["black-horse-a", "black-horse-b"].every((id) => Boolean(state?.[id]?.recruited));
}

export function areBothBlackHorsesDefeated(state) {
  return ["black-horse-a", "black-horse-b"].every((id) => Boolean(state?.[id]?.defeated));
}
