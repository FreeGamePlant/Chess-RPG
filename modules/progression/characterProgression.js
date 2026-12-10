// modules/progression/characterProgression.js
// Progressão individual de XP, níveis e Pontos de Maestria para cada personagem.

export const PROGRESSION_CONFIG = Object.freeze({
  startingLevel: 1,
  startingXP: 0,
  startingXPToNext: 100,
  startingMasteryPoints: 0,
  xpGrowthRate: 1.25,
});

function validateProgression(progression) {
  if (!progression || typeof progression !== "object") {
    throw new TypeError("Estado de progressão inválido.");
  }
  if (!Number.isInteger(progression.level) || progression.level < 1) {
    throw new RangeError("O nível precisa ser um inteiro maior ou igual a 1.");
  }
  if (!Number.isFinite(progression.xp) || progression.xp < 0) {
    throw new RangeError("O XP atual precisa ser um número finito não negativo.");
  }
  if (!Number.isFinite(progression.xpToNext) || progression.xpToNext < 1) {
    throw new RangeError("O XP necessário para o próximo nível precisa ser positivo.");
  }
  if (!Number.isInteger(progression.masteryPoints) || progression.masteryPoints < 0) {
    throw new RangeError("Os Pontos de Maestria precisam ser um inteiro não negativo.");
  }
  if (!Number.isInteger(progression.timeContributionLevel) || progression.timeContributionLevel < 0) {
    throw new RangeError("O nível de Tempo Compartilhado precisa ser um inteiro não negativo.");
  }
}

export function createCharacterProgression(values = {}) {
  const progression = {
    level: values.level ?? PROGRESSION_CONFIG.startingLevel,
    xp: values.xp ?? PROGRESSION_CONFIG.startingXP,
    xpToNext: values.xpToNext ?? PROGRESSION_CONFIG.startingXPToNext,
    masteryPoints: values.masteryPoints ?? values.upPoints ?? PROGRESSION_CONFIG.startingMasteryPoints,
    timeContributionLevel: values.timeContributionLevel ?? 0,
  };
  validateProgression(progression);
  return progression;
}

// Adiciona XP ao personagem e processa todos os níveis conquistados.
// A sobra de XP é preservada, mesmo quando uma recompensa concede vários níveis.
export function addCharacterExperience(progression, amount) {
  validateProgression(progression);

  const value = Number(amount);
  if (!Number.isFinite(value) || value < 0) {
    throw new RangeError("A quantidade de XP precisa ser finita e não negativa.");
  }

  progression.xp += value;
  let levelsGained = 0;

  while (progression.xp >= progression.xpToNext) {
    progression.xp -= progression.xpToNext;
    progression.level += 1;
    progression.xpToNext = Math.ceil(
      progression.xpToNext * PROGRESSION_CONFIG.xpGrowthRate
    );
    progression.masteryPoints += 1;
    levelsGained += 1;
  }

  return {
    ...getCharacterProgressionSnapshot(progression),
    levelsGained,
    xpAdded: value,
  };
}

export function getCharacterProgressionSnapshot(progression) {
  validateProgression(progression);
  return {
    level: progression.level,
    xp: progression.xp,
    xpToNext: progression.xpToNext,
    masteryPoints: progression.masteryPoints,
    timeContributionLevel: progression.timeContributionLevel,
    timeContributionSeconds: progression.timeContributionLevel * 5,
  };
}

export function restoreCharacterProgression(progression, savedValues = {}) {
  const restored = createCharacterProgression(savedValues);
  progression.level = restored.level;
  progression.xp = restored.xp;
  progression.xpToNext = restored.xpToNext;
  progression.masteryPoints = restored.masteryPoints;
  progression.timeContributionLevel = restored.timeContributionLevel;
  return getCharacterProgressionSnapshot(progression);
}


// Deduz Pontos de Maestria somente quando o personagem possui saldo suficiente.
export function spendCharacterMasteryPoints(progression, amount) {
  validateProgression(progression);
  if (!Number.isInteger(amount) || amount < 1) {
    throw new RangeError("O custo em Pontos de Maestria precisa ser um inteiro positivo.");
  }
  if (progression.masteryPoints < amount) {
    return {
      success: false,
      required: amount,
      available: progression.masteryPoints,
      remaining: progression.masteryPoints,
    };
  }
  progression.masteryPoints -= amount;
  return {
    success: true,
    spent: amount,
    remaining: progression.masteryPoints,
  };
}


// Cada nível de Tempo Compartilhado custa sempre 1 Ponto de Maestria e concede +5 segundos.
export function upgradeCharacterTimeContribution(progression) {
  validateProgression(progression);
  const cost = 1;
  const payment = spendCharacterMasteryPoints(progression, cost);
  if (!payment.success) {
    return {
      success: false,
      reason: "insufficient-mastery-points",
      cost,
      level: progression.timeContributionLevel,
      contributionSeconds: progression.timeContributionLevel * 5,
      availableMasteryPoints: payment.available,
    };
  }

  progression.timeContributionLevel += 1;
  return {
    success: true,
    previousLevel: progression.timeContributionLevel - 1,
    level: progression.timeContributionLevel,
    cost,
    contributionSeconds: progression.timeContributionLevel * 5,
    addedSeconds: 5,
    remainingMasteryPoints: payment.remaining,
  };
}
