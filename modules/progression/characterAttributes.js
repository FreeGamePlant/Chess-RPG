// modules/progression/characterAttributes.js
// Atributo individual de força e seu impacto na velocidade de movimento.

import { spendCharacterMasteryPoints } from "./characterProgression.js";

export function getStrengthUpgradeCost(currentLevel) {
  if (!Number.isInteger(currentLevel) || currentLevel < 0) {
    throw new RangeError("O nível de força precisa ser um inteiro não negativo.");
  }
  return 1 + currentLevel * 2;
}

export function getCharacterStrength(strengthLevel = 0) {
  if (!Number.isInteger(strengthLevel) || strengthLevel < 0) {
    throw new RangeError("O nível de força precisa ser um inteiro não negativo.");
  }
  return 1 + strengthLevel;
}

export function upgradeCharacterStrength(character) {
  if (!character || typeof character !== "object") {
    throw new TypeError("O estado do personagem é inválido.");
  }
  const currentLevel = character.strengthLevel ?? 0;
  const cost = getStrengthUpgradeCost(currentLevel);
  const payment = spendCharacterMasteryPoints(character, cost);

  if (!payment.success) {
    return {
      success: false,
      reason: "insufficient-mastery-points",
      cost,
      availableMasteryPoints: payment.available,
      strengthLevel: currentLevel,
      strength: getCharacterStrength(currentLevel),
    };
  }

  character.strengthLevel = currentLevel + 1;
  return {
    success: true,
    previousLevel: currentLevel,
    strengthLevel: character.strengthLevel,
    strength: getCharacterStrength(character.strengthLevel),
    cost,
    remainingMasteryPoints: payment.remaining,
  };
}

// Peso zero (inventário vazio ou itens sem peso) mantém velocidade normal.
// Para pesos positivos, força/peso define o multiplicador da velocidade base.
export function getMovementSpeedMultiplier(strength, totalWeight) {
  if (!Number.isFinite(strength) || strength <= 0) {
    throw new RangeError("A força precisa ser um número positivo.");
  }
  if (!Number.isFinite(totalWeight) || totalWeight < 0) {
    throw new RangeError("O peso total precisa ser um número finito não negativo.");
  }
  if (totalWeight === 0) return 1;
  // Peso baixo nunca pode multiplicar a velocidade acima do normal.
  // A força apenas reduz a penalidade causada pela carga transportada.
  return strength / (strength + totalWeight);
}
