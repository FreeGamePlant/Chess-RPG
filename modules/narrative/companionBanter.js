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

const PARTY_BANTER = Object.freeze({
  "joker-pawn": {
    lines: [
      "ALGUÉM DISSE COMIDA? (ヾ(•ω•`)o",
      "PLOC! PLOC! PLOC! O que foi esse barulho? O_O",
      "Eu acho que o universo precisa de mais pão. (❤️´艸｀❤️)",
      "Se eu correr bem rápido, será que chego antes da minha fome?",
      "TCHIBUM! Foi só um barulho imaginário, calma!",
      "Tenho uma teoria: tudo fica melhor com suco de uva.",
      "O que será que tem dentro daquela caixa? Espero que seja lanche!",
      "Hoje eu acordei com vontade de fazer uma grande... soneca!",
      "Alguém viu meu apetite? Acho que ele está maior que ontem.",
      "PÁ! POW! BUM! Pronto, contribuí com a conversa."
    ],
    replies: [
      "Eu concordo! Mas podemos conversar enquanto comemos? o((>ω< ))o",
      "Hmmm... não entendi, mas parece importante! (ノへ￣、)",
      "EU SABIA! Minha teoria estava certa! d=====(￣▽￣*)b",
      "Tá bom, tá bom... mas depois tem lanche, né?"
    ]
  },
  makemake: {
    lines: [
      "Impressionante como conseguimos transformar uma caminhada em reunião.",
      "Se alguém tiver uma ideia útil, este é um ótimo momento.",
      "Estou começando a achar que o silêncio é o membro mais sensato do grupo.",
      "Joker, por favor, não tente provar sua teoria gastronômica.",
      "A paisagem seria melhor se algumas peças parassem de reclamar.",
      "Tenho uma observação. Não, não é sobre comida.",
      "Continuem andando. A contemplação não abre caminho sozinha.",
      "Às vezes, a melhor resposta é simplesmente não responder.",
      "Se isso for mais uma discussão sobre pão, vou embora.",
      "Admito: trabalhar em equipe é menos inconveniente do que imaginei."
    ],
    replies: [
      "Uma conclusão surpreendentemente razoável.",
      "Não foi isso que eu disse, mas aceito a interpretação.",
      "Você terminou? Ótimo. Podemos seguir.",
      "Vou fingir que essa explicação fez sentido."
    ]
  },
  "black-pawn-a": {
    lines: [
      "Há algo errado com este caminho. E não, não é impressão minha.",
      "Caminhamos demais para alguém que ainda não apresentou um plano.",
      "O silêncio costuma revelar mais do que conversas inúteis.",
      "Mais uma pedra no caminho. Naturalmente.",
      "Não gosto de lugares onde tudo parece organizado demais.",
      "Observem os arredores. A distração é um péssimo hábito.",
      "Se alguém pretende reclamar, faça isso enquanto continua andando.",
      "A paciência é uma virtude. Testá-la sem necessidade, não.",
      "Já vi situações mais promissoras. Poucas, mas já vi.",
      "Não confundam minha tranquilidade com aprovação."
    ],
    replies: [
      "Pelo menos alguém está prestando atenção.",
      "Não foi uma pergunta. Foi uma constatação.",
      "Anotem isso. Talvez seja útil mais tarde.",
      "A resposta é simples: observem antes de agir."
    ]
  },
  "black-pawn-b": {
    lines: [
      "Uma nuvem parece uma cadeira.",
      "Ouvi dizer que uma porta foi vista andando sozinha.",
      "Hoje está... hoje.",
      "Tem alguém contando nossos passos. Talvez sejam meus próprios passos.",
      "Acho que vi uma peça usando dois chapéus. Não tenho certeza.",
      "O vento comentou uma coisa. Esqueci o quê.",
      "Dizem que existe um corredor que termina no começo.",
      "Aquela pedra estava ali ontem? Talvez.",
      "Um rumor: alguém perdeu uma discussão para uma parede.",
      "Hm. Interessante. Muito interessante. Enfim."
    ],
    replies: [
      "Pode ser. Ou pode não ser.",
      "Eu só ouvi dizer. Não disse que era verdade.",
      "Certo. Vou guardar essa informação em algum lugar.",
      "Não sei explicar. Só achei estranho."
    ]
  },
  "black-bishop-a": {
    lines: [
      "T Singularity conhece a geometria que sustenta todos os universos.",
      "A luz distante que observamos pode já ter mudado há eras.",
      "Segundo meus cálculos, há uma diagonal muito interessante por aqui.",
      "Que T Singularity preserve a ordem destas dimensões.",
      "Peixe, pão e suco de uva: uma combinação cosmicamente equilibrada.",
      "A gravidade mantém os corpos celestes em harmonia... em geral.",
      "Se uma estrela desaparecer, talvez seja prudente avisar o grupo.",
      "O cosmos é imenso. Meu estoque de pão, infelizmente, não.",
      "T Singularity deve saber por que o espaço é tão silencioso.",
      "Tenho uma piada sobre um buraco negro... mas ela não tem saída."
    ],
    replies: [
      "T Singularity certamente teria uma resposta mais elegante.",
      "Isso me lembra uma hipótese sobre a expansão do universo.",
      "Falando nisso, alguém gostaria de peixe ou pão?",
      "Uma observação válida. Ainda assim, prefiro consultar o cosmos."
    ]
  }
});

function buildCandidates(state, context, random = Math.random) {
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

  // Qualquer aliado pode iniciar uma conversa e qualquer outro pode responder.
  // O elenco ativo desbloqueia automaticamente as falas de cada personagem.
  const party = (context.partyMembers ?? [])
    .filter((member) => PARTY_BANTER[member.id] && member.name);
  // O pacote complementar de Joker Pawn e Makemake é desbloqueado ao entrar
  // o primeiro aliado recrutável; sem recrutas, permanecem as falas originais.
  if (party.length >= 3) for (const initiator of party) {
    const authored = PARTY_BANTER[initiator.id];
    const text = authored.lines[Math.floor(random() * authored.lines.length)];
    const responders = party.filter((member) => member.id !== initiator.id);
    if (!responders.length) continue;
    const responder = responders[Math.floor(random() * responders.length)];
    const replySet = PARTY_BANTER[responder.id].replies;
    const reply = replySet[Math.floor(random() * replySet.length)];
    addCandidate(candidates, "party-" + initiator.id + "-to-" + responder.id, 0.22,
      sequence(
        { speaker: initiator.name, text, characterId: initiator.id },
        { speaker: responder.name, text: reply, characterId: responder.id }
      ));
  }

  // O Bispo também inicia alertas quando detecta inimigos próximos.
  const bishop = party.find((member) => member.id === "black-bishop-a");
  if (bishop && context.nearbyEnemyCount > 0) {
    const listener = party.find((member) => member.id !== bishop.id);
    if (listener) addCandidate(candidates, "bishop-enemy-warning", 0.65,
      sequence(
        { speaker: bishop.name, text: "Atenção! Há peças hostis nas proximidades. T Singularity nos conceda prudência.", characterId: bishop.id },
        { speaker: listener.name, text: listener.id === "joker-pawn" ? "INIMIGOS? Eu trouxe fome, não trouxe medo! (╯▔皿▔)╯" : "Entendido. Vou observar os arredores.", characterId: listener.id }
      ));
  }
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
  const candidate = chooseCandidate(buildCandidates(state, context, random), random);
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
