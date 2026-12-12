// Recompensas da batalha especial do Peão Preto.

export const BLACK_PAWN_STORED_XP = 150;
export const BLACK_PAWN_GCC_REWARD = 25;

export function calculateBlackPawnEliminationXP(eliminatorId, alliedCharacterIds) {
  if (typeof eliminatorId !== "string" || !eliminatorId.trim()) {
    throw new TypeError("Informe o personagem que eliminou o Peão Preto.");
  }
  if (!Array.isArray(alliedCharacterIds) || alliedCharacterIds.length === 0) {
    throw new TypeError("Informe os aliados participantes da batalha.");
  }
  const allies = [...new Set(alliedCharacterIds.map(String))];
  if (!allies.includes(eliminatorId)) {
    throw new Error("O eliminador precisa fazer parte dos aliados participantes.");
  }

  const eliminatorXP = BLACK_PAWN_STORED_XP * 0.67;
  const sharedXP = BLACK_PAWN_STORED_XP * 0.33;
  const recipients = allies.filter((id) => id !== eliminatorId);
  const sharedPerAlly = recipients.length > 0 ? sharedXP / recipients.length : 0;

  return {
    totalStoredXP: BLACK_PAWN_STORED_XP,
    eliminatorId,
    allocations: allies.map((id) => ({
      characterId: id,
      xp: id === eliminatorId ? soloEliminatorXP : sharedPerAlly,
      role: id === eliminatorId ? "eliminator" : "ally-share",
    })),
    gcc: BLACK_PAWN_GCC_REWARD,
  };
}

export function calculateBlackPawnCheckmateXP(contributingCharacterIds) {
  if (!Array.isArray(contributingCharacterIds)) {
    throw new TypeError("A lista de personagens contribuintes precisa ser um array.");
  }
  const contributors = [...new Set(contributingCharacterIds.map(String))];
  const xpPerContributor = BLACK_PAWN_STORED_XP * 0.1;
  return {
    totalStoredXP: BLACK_PAWN_STORED_XP,
    xpPerContributor,
    allocations: contributors.map((characterId) => ({
      characterId,
      xp: xpPerContributor,
      role: "checkmate-contributor",
    })),
    gcc: 0,
  };
}


export function calculateEliminationXP(eliminatorId, alliedCharacterIds, storedXP, storedGCC = 0) {
  if (typeof eliminatorId !== "string" || !eliminatorId.trim()) throw new TypeError("Informe quem realizou a eliminação.");
  if (!Array.isArray(alliedCharacterIds) || alliedCharacterIds.length === 0) throw new TypeError("Informe o bando.");
  if (!Number.isFinite(storedXP) || storedXP < 0 || !Number.isFinite(storedGCC) || storedGCC < 0) throw new RangeError("Recompensa inválida.");
  const allies = [...new Set(alliedCharacterIds.map(String))];
  if (!allies.includes(eliminatorId)) throw new Error("O eliminador precisa fazer parte do bando.");
  const round = (value) => Math.round((value + Number.EPSILON) * 100) / 100;
  const eliminatorXP = round(storedXP * 0.67);
  const sharedXP = round(storedXP - eliminatorXP);
  const recipients = allies.filter((id) => id !== eliminatorId);
  const sharedPerAlly = recipients.length ? round(sharedXP / recipients.length) : 0;
  const soloEliminatorXP = recipients.length ? eliminatorXP : round(storedXP);
  return {
    totalStoredXP: round(storedXP), eliminatorId,
    allocations: allies.map((id) => ({
      characterId: id,
      xp: id === eliminatorId ? eliminatorXP : sharedPerAlly,
      role: id === eliminatorId ? "eliminator" : "ally-share",
    })),
    gcc: Math.floor(storedGCC),
  };
}
