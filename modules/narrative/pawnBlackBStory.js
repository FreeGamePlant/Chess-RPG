// modules/narrative/pawnBlackBStory.js
// Interação curta e progressiva do Peão Preto B, guardião próximo ao Bispo Preto A.

export function createBlackPawnBStoryState(snapshot = {}) {
  return {
    interactionCount: Math.max(0, Math.min(3, Number(snapshot.interactionCount) || 0)),
    defeated: Boolean(snapshot.defeated),
    recruited: Boolean(snapshot.recruited),
    checkmated: Boolean(snapshot.checkmated),
    displayName: String(snapshot.displayName ?? "Peão Preto B"),
    pendingName: "",
  };
}

export function getBlackPawnBInteraction(state, distanceBand) {
  if (state.defeated || state.recruited) return { type: "inactive" };
  if (distanceBand !== "perto") return { type: "silent", text: "..." };
  state.interactionCount = Math.min(3, state.interactionCount + 1);
  const lines = [
    "O que foi? Não quero perder tempo conversando com vocês, deixa eu fazer as minhas coisas, fale com o meu superior aí, o Bispo.",
    "Já falei, conversem com ele e não comigo.",
    "...",
  ];
  const text = lines[Math.min(state.interactionCount - 1, 2)];
  return {
    type: "dialogue",
    interactionCount: state.interactionCount,
    dialogue: {
      id: "black-pawn-b-interaction",
      startId: "pawn-b-line",
      nodes: [{ id: "pawn-b-line", speaker: "Peão Preto B", text }],
    },
  };
}

export function setBlackPawnBPendingName(state, value) {
  state.pendingName = String(value ?? "").trim().replace(/\s+/g, " ").slice(0, 24);
  return state.pendingName;
}
