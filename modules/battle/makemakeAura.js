// modules/battle/makemakeAura.js
// Recurso exclusivo de Makemake: Aura em forma de pó/plasma flutuante.

export const MAKEMAKE_AURA = Object.freeze({
  starting: 10,
  defaultMaximum: 10,
  maximumUpgrade: 5,
  masteryUpgradeCost: 1,
  captureRewards: Object.freeze({
    pawn: 1,
    knight: 2,
    bishop: 3,
    rook: 4,
    queen: 10,
    king: 20,
    jokerPawn: 10,
    joker: 10,
    jester: 10,
    wizard: 10,
    magician: 10,
    cardinal: 10,
  }),
  abilityCosts: Object.freeze({
    tentaculada: 3,
    ilusionismo: 8,
    extensaoSombria: 6,
    truque: 5,
    aprisionamento: 7,
  }),
});

function finiteNonNegative(value, fallback = 0) {
  const number = Number(value);
  return Number.isFinite(number) ? Math.max(0, number) : fallback;
}

export function createMakemakeAuraState(options = {}) {
  const maximum = Math.max(
    MAKEMAKE_AURA.defaultMaximum,
    finiteNonNegative(options.maximum, MAKEMAKE_AURA.defaultMaximum)
  );
  return {
    aura: Math.min(maximum, finiteNonNegative(options.aura, MAKEMAKE_AURA.starting)),
    maximum,
    level: Math.max(0, Math.floor(finiteNonNegative(options.level))),
    mastery: Math.max(0, Math.floor(finiteNonNegative(options.mastery))),
  };
}

export function getMakemakeAbilityCost(abilityId) {
  return MAKEMAKE_AURA.abilityCosts[abilityId] ?? null;
}

export function canMakemakeAffordAbility(state, abilityId) {
  const cost = getMakemakeAbilityCost(abilityId);
  return cost !== null && finiteNonNegative(state?.aura) >= cost;
}

export function spendMakemakeAura(state, abilityId) {
  const cost = getMakemakeAbilityCost(abilityId);
  if (cost === null) throw new Error("Habilidade de Makemake desconhecida.");
  const current = createMakemakeAuraState(state);
  if (current.aura < cost) throw new Error("Aura insuficiente para este poder.");
  return { ...current, aura: current.aura - cost };
}

export function restoreMakemakeAuraForCapture(state, capturedPieceType) {
  const current = createMakemakeAuraState(state);
  const reward = MAKEMAKE_AURA.captureRewards[capturedPieceType] ?? 0;
  return {
    ...current,
    aura: Math.min(current.maximum, current.aura + reward),
    lastRecovery: reward,
  };
}

// Cada melhoria custa sempre 1 ponto de Maestria e concede +5 de Aura máxima.
export function upgradeMakemakeAuraMaximum(state) {
  const current = createMakemakeAuraState(state);
  if (current.mastery < MAKEMAKE_AURA.masteryUpgradeCost) {
    throw new Error("É necessário 1 ponto de Maestria para aprimorar a Aura máxima.");
  }
  return {
    ...current,
    maximum: current.maximum + MAKEMAKE_AURA.maximumUpgrade,
    mastery: current.mastery - MAKEMAKE_AURA.masteryUpgradeCost,
    level: current.level + 1,
  };
}

export function getMakemakeAuraSnapshot(state) {
  const current = createMakemakeAuraState(state);
  return {
    aura: current.aura,
    maximum: current.maximum,
    level: current.level,
    mastery: current.mastery,
    percentage: current.maximum > 0 ? current.aura / current.maximum : 0,
  };
}
