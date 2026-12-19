// Diálogo da Torre Preta sentinela localizada em w3, antes do confronto final.
export function getBlackRookGuardDialogue() {
  return {
    id: "black-rook-guard-w3",
    startId: "guard-start",
    nodes: [
      {
        id: "guard-start",
        speaker: "Torre Preta Sentinela",
        text: "Alto! Vocês chegaram longe demais para simples visitantes. O que procuram por estas terras?",
        nextId: "joker-response",
        tension: 0.22,
      },
      {
        id: "joker-response",
        speaker: "Joker Pawn",
        text: "Só queremos atravessar e descobrir o que existe adiante!",
        nextId: "guard-warning",
        tension: 0.12,
      },
      {
        id: "guard-warning",
        speaker: "Torre Preta Sentinela",
        text: "Então saibam: a Torre Chefe protege o caminho. Não confundam minha conversa com uma autorização para passar.",
        tension: 0.35,
      },
    ],
  };
}
