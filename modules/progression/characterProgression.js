// modules/progression/characterProgression.js
// Progressão individual de XP, níveis e Pontos de Maestria para cada personagem.

export const PROGRESSION_CONFIG = Object.freeze({
  startingLevel: 1,
  startingXP: 0,
  startingXPToNext: 100,
  startingMasteryPoints: 0,
  xpGrowthRate: 1.1,
});

export function roundCharacterExperience(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) throw new RangeError("O XP precisa ser um número finito.");
  return Math.round((number + Number.EPSILON) * 100) / 100;
}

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

export function getCharacterXPRequirement(level) {
  if (!Number.isInteger(level) || level < 1) {
    throw new RangeError("O nível precisa ser um inteiro maior ou igual a 1.");
  }
  let requirement = PROGRESSION_CONFIG.startingXPToNext;
  for (let currentLevel = 1; currentLevel < level; currentLevel += 1) {
    requirement = roundCharacterExperience(requirement * PROGRESSION_CONFIG.xpGrowthRate);
  }
  return requirement;
}

export function createCharacterProgression(values = {}) {
  const level = values.level ?? PROGRESSION_CONFIG.startingLevel;
  const progression = {
    level,
    xp: roundCharacterExperience(values.xp ?? PROGRESSION_CONFIG.startingXP),
    xpToNext: roundCharacterExperience(values.xpToNext ?? getCharacterXPRequirement(level)),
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

  const roundedValue = roundCharacterExperience(value);
  progression.xp = roundCharacterExperience(progression.xp + roundedValue);
  let levelsGained = 0;

  while (progression.xp + 1e-9 >= progression.xpToNext) {
    progression.xp = roundCharacterExperience(progression.xp - progression.xpToNext);
    progression.level += 1;
    progression.xpToNext = roundCharacterExperience(
      progression.xpToNext * PROGRESSION_CONFIG.xpGrowthRate
    );
    progression.masteryPoints += 1;
    levelsGained += 1;
  }

  return {
    ...getCharacterProgressionSnapshot(progression),
    levelsGained,
    xpAdded: roundedValue,
  };
}

// Converte XP total acumulado em nível, XP restante e maestria inicial.
export function createCharacterProgressionFromTotalXP(totalXP) {
  let remainingXP = roundCharacterExperience(totalXP);
  if (remainingXP < 0) throw new RangeError("O XP total não pode ser negativo.");
  let level = PROGRESSION_CONFIG.startingLevel;
  let xpToNext = PROGRESSION_CONFIG.startingXPToNext;
  let masteryPoints = PROGRESSION_CONFIG.startingMasteryPoints;

  while (remainingXP + 1e-9 >= xpToNext) {
    remainingXP = roundCharacterExperience(remainingXP - xpToNext);
    level += 1;
    masteryPoints += 1;
    xpToNext = roundCharacterExperience(xpToNext * PROGRESSION_CONFIG.xpGrowthRate);
  }

  return createCharacterProgression({ level, xp: remainingXP, xpToNext, masteryPoints });
}

// Reconstrói o XP total, incluindo os requisitos de todos os níveis anteriores.
export function getTotalCharacterExperience(progression) {
  validateProgression(progression);
  let totalXP = progression.xp;
  let requirement = PROGRESSION_CONFIG.startingXPToNext;
  for (let currentLevel = PROGRESSION_CONFIG.startingLevel; currentLevel < progression.level; currentLevel += 1) {
    totalXP += requirement;
    requirement = roundCharacterExperience(requirement * PROGRESSION_CONFIG.xpGrowthRate);
  }
  return roundCharacterExperience(totalXP);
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
  const restored = createCharacterProgression({
    ...savedValues,
    // Migra salvamentos antigos para a nova curva de crescimento de 10%.
    xpToNext: getCharacterXPRequirement(savedValues.level ?? PROGRESSION_CONFIG.startingLevel),
  });
  addCharacterExperience(restored, 0);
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
