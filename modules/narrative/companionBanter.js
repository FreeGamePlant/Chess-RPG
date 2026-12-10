// Falas espontâneas da equipe durante a exploração.
// Cada sequência é serializada: nunca há dois personagens falando ao mesmo tempo.

const LETTER_MS = 150;
const GAP_MS = 520;

const lines = {
  makemake: {
    warning: { speaker: "Makemake", text: "Joker Pawn, preste atenção por onde anda" },
    crowded: { speaker: "Makemake", text: "Namoral, isso tá muito estranho" },
    isolated: { speaker: "Makemake", text: "Sozinho né? que pena" },
    pawnCare: (name) => ({ speaker: "Makemake", text: `${name}! tome cuidado com os inimigos!` }),
    pawnFinal: { speaker: "Makemake", text: "Um Peão sempre é bom ter um pro final" },
    jokerCare: { speaker: "Makemake", text: "Ei Joker Pawn, não precisa disso cara." },
    walking: { speaker: "Makemake", text: "Você finalmente resolveu prestar atenção ao caminho? continue andando" },
    idle: { speaker: "Makemake", text: "O que foi agora? espero que seja importante. Estou acompanhando seus passos" },
    food: { speaker: "Makemake", text: "Só quer saber de comer né?" },
    nobleReply: { speaker: "Makemake", text: "É que ainda não aprenderam a lutar de pés" },
  },
  pawn: {
    hmm: (name) => ({ speaker: name, text: "Hmm, talvez" }),
    knights: { speaker: null, text: "Odeio Cavaleiros Nobres que se acham por ter um cavalo e uma espada boa..." },
    pie: { speaker: null, text: "Joker Pawn, eu sei fazer tortas de uva" },
    what: { speaker: null, text: "O quê?" },
    sleep: { speaker: null, text: "Zzzzzz" },
  },
  joker: {
    walking: { speaker: "Joker Pawn", text: "Eu sei por onde eu ando" },
    hungry: { speaker: "Joker Pawn", text: "Eu preciso sim, tou com fome" },
    food: { speaker: "Joker Pawn", text: "Euu aasmo comer comidass o((>ω< ))o" },
    snack: { speaker: "Joker Pawn", text: "Snak Snak!" },
    callPawn: { speaker: "Joker Pawn", text: "Ei peão peãozinho ヾ(•ω•`)o" },
    nothing: { speaker: "Joker Pawn", text: "Nada" },
  },
};

function durationOf(text) {
  const count = [...text].filter((character) => character.trim().length > 0).length;
  return Math.max(650, count * LETTER_MS);
}

function sequence(...entries) {
  return entries.filter(Boolean);
}

export function createCompanionBanterState() {
  return {
    elapsed: 0,
    idleSeconds: 0,
    pawnIdleSeconds: 0,
    nextCheck: 2.5,
    cooldown: 0,
    queue: [],
    lineRemainingMs: 0,
    gapRemainingMs: 0,
    triggered: new Set(),
    lastEventId: null,
  };
}

function addCandidate(candidates, id, chance, entries, condition = true) {
  if (condition) candidates.push({ id, chance, entries });
}

function buildCandidates(state, context) {
  const candidates = [];
  const recruited = Boolean(context.blackPawnAlive);
  const pawnName = context.blackPawnName || "Peão Preto A";
  const pawnHmm = recruited ? lines.pawn.hmm(pawnName) : null;

  addCandidate(candidates, "makemake-warning", 0.72,
    sequence(lines.makemake.warning, pawnHmm),
    !state.triggered.has("makemake-warning") && state.elapsed >= 2.5);

  addCandidate(candidates, "makemake-crowded", 0.36,
    sequence(lines.makemake.crowded, pawnHmm),
    context.nearbyEnemyCount > 3);
  addCandidate(candidates, "makemake-isolated", 0.26,
    sequence(lines.makemake.isolated, pawnHmm),
    context.nearbyIsolatedPiece);
  addCandidate(candidates, "makemake-pawn-care", 0.18,
    sequence(lines.makemake.pawnCare(pawnName)),
    recruited && !state.triggered.has("makemake-pawn-care"));
  addCandidate(candidates, "makemake-pawn-final", 0.12,
    sequence(lines.makemake.pawnFinal, pawnHmm),
    recruited && !state.triggered.has("makemake-pawn-final"));
  addCandidate(candidates, "makemake-joker-care", 0.14,
    sequence(lines.makemake.jokerCare, pawnHmm, lines.joker.hungry));
  addCandidate(candidates, "makemake-walking", 0.15,
    sequence(lines.makemake.walking, pawnHmm, lines.joker.walking),
    context.playerMoving);
  addCandidate(candidates, "makemake-idle", 0.12,
    sequence(lines.makemake.idle, lines.joker.walking),
    state.idleSeconds >= 9);
  addCandidate(candidates, "makemake-food", 0.13,
    sequence(lines.makemake.food, lines.joker.food));

  addCandidate(candidates, "pawn-noble-knights", 0.32,
    sequence({ ...lines.pawn.knights, speaker: pawnName }, lines.makemake.nobleReply),
    recruited && context.nearbyNobleKnight);
  addCandidate(candidates, "pawn-grape-pie", 0.08,
    sequence({ ...lines.pawn.pie, speaker: pawnName }));
  addCandidate(candidates, "pawn-sleep", 0.34,
    sequence({ ...lines.pawn.sleep, speaker: pawnName }),
    recruited && state.pawnIdleSeconds >= 60);

  addCandidate(candidates, "joker-snack", 0.16, sequence(lines.joker.snack));
  addCandidate(candidates, "joker-call-pawn", 0.10,
    sequence(lines.joker.callPawn,
      recruited ? { ...lines.pawn.what, speaker: pawnName } : null,
      recruited ? lines.joker.nothing : null),
    recruited);
  return candidates;
}

function chooseCandidate(candidates, random) {
  // A aleatoriedade escolhe somente quem inicia a conversa.
  // Todas as respostas posteriores já estão ordenadas em candidate.entries.
  const totalWeight = candidates.reduce((total, candidate) => total + candidate.chance, 0);
  if (totalWeight <= 0) return null;
  let roll = random() * totalWeight;
  for (const candidate of candidates) {
    roll -= candidate.chance;
    if (roll < 0) return candidate;
  }
  return candidates[candidates.length - 1] ?? null;
}

/**
 * Devolve no máximo uma fala por chamada. O chamador mostra o balão e deixa
 * este agendador controlar a pausa antes da próxima resposta.
 */
export function updateCompanionBanter(state, context, deltaTime, random = Math.random) {
  if (!state || !context) return null;
  const dt = Math.max(0, Math.min(0.1, Number(deltaTime) || 0));
  if (context.dialogueActive || context.battleActive) {
    state.queue = [];
    state.lineRemainingMs = 0;
    state.gapRemainingMs = 0;
    state.cooldown = Math.max(state.cooldown, 4);
    return null;
  }
  if (context.paused) return null;

  state.elapsed += dt;
  state.idleSeconds = context.playerMoving ? 0 : state.idleSeconds + dt;
  state.pawnIdleSeconds = !context.blackPawnAlive || context.blackPawnMoving
    ? 0
    : state.pawnIdleSeconds + dt;

  if (state.lineRemainingMs > 0) {
    state.lineRemainingMs = Math.max(0, state.lineRemainingMs - dt * 1000);
    if (state.lineRemainingMs === 0) {
      state.gapRemainingMs = GAP_MS;
      return { type: "hide" };
    }
    return null;
  }

  // O balão some ao terminar a animação. A pausa acontece sem balão
  // antes de o próximo personagem iniciar sua resposta.
  if (state.gapRemainingMs > 0) {
    state.gapRemainingMs = Math.max(0, state.gapRemainingMs - dt * 1000);
    return null;
  }

  if (state.queue.length) {
    const next = state.queue.shift();
    const speaker = next.speaker ?? context.blackPawnName ?? "Peão Preto A";
    state.lineRemainingMs = durationOf(next.text);
    if (next.onceId) state.triggered.add(next.onceId);
    return { ...next, speaker, durationMs: state.lineRemainingMs };
  }

  if (state.cooldown > 0) {
    state.cooldown = Math.max(0, state.cooldown - dt);
    return null;
  }
  if (state.elapsed < state.nextCheck) return null;

  state.nextCheck = state.elapsed + 2.4 + random() * 3.6;
  const candidate = chooseCandidate(buildCandidates(state, context), random);
  if (!candidate) return null;

  state.lastEventId = candidate.id;
  if (candidate.id === "pawn-sleep") state.pawnIdleSeconds = 0;
  state.queue = candidate.entries.map((entry, index) => ({
    ...entry,
    onceId: index === 0 && ["makemake-warning", "makemake-pawn-care", "makemake-pawn-final"].includes(candidate.id)
      ? candidate.id
      : null,
  }));
  state.cooldown = 5 + random() * 5;

  const first = state.queue.shift();
  state.lineRemainingMs = durationOf(first.text);
  if (first.onceId) state.triggered.add(first.onceId);
  return {
    ...first,
    speaker: first.speaker ?? context.blackPawnName ?? "Peão Preto A",
    durationMs: state.lineRemainingMs,
  };
}
