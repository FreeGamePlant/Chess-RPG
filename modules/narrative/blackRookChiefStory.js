// Confronto final do Ato 1 contra a Torre Preta Chefe em y3.
export function createBlackRookChiefStoryState(saved = {}) {
  return {
    battleCompleted: Boolean(saved.battleCompleted),
    defeated: Boolean(saved.defeated),
    lastNodeId: null,
  };
}

export function getBlackRookChiefDialogue(state) {
  if (state?.battleCompleted || state?.defeated) {
    return {
      id: "black-rook-chief-resolved",
      startId: "resolved",
      nodes: [{
        id: "resolved",
        speaker: "Torre Preta Chefe",
        text: state.defeated ? "..." : "Vocês conseguiram passar... esta região está livre.",
      }],
    };
  }
  return {
    id: "black-rook-chief-confrontation",
    startId: "chief-start",
    nodes: [
      {
        id: "chief-start",
        speaker: "Torre Preta Chefe",
        text: "EI! O como vocês chegaram aqui?",
        nextId: "makemake-response",
        tension: 0.35,
      },
      {
        id: "makemake-response",
        speaker: "Makemake",
        text: "Não importa, não é do seu interesse",
        nextId: "chief-threat",
        tension: 0.4,
      },
      {
        id: "chief-threat",
        speaker: "Torre Preta Chefe",
        text: "COMO? é sim, vocês não deveriam estar aquiiii! vocês não devem escapar do ato 1 desta região! vamos impedir isto!",
        nextId: "battle-ready",
        tension: 0.9,
      },
      {
        id: "battle-ready",
        speaker: "Torre Preta Chefe",
        text: "GUARDAS, PREPAREM-SE!",
      },
    ],
  };
}
