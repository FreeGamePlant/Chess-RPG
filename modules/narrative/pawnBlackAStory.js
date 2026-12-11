// modules/narrative/pawnBlackAStory.js — história do primeiro peão preto (PeãoPretoA).
// Lore e progressão de conversa do Peão Preto localizado em r14.

export const BLACK_PAWN_COORDINATE = "r14";

function normalizeBlackPawnDisplayName(value, fallback = "Peão Preto") {
  const name = String(value ?? "").trim().replace(/\s+/g, " ");
  return name && name.length <= 24 ? name : fallback;
}

export function createBlackPawnStoryState(snapshot = {}) {
  return {
    displayName: normalizeBlackPawnDisplayName(snapshot.displayName),
    pendingName: null,
    firstTopicCompleted: Boolean(snapshot.firstTopicCompleted),
    secondTopicCompleted: Boolean(snapshot.secondTopicCompleted),
    timedOut: Boolean(snapshot.timedOut),
    defeated: Boolean(snapshot.defeated),
    checkmated: Boolean(snapshot.checkmated),
    recruited: Boolean(snapshot.recruited),
    recruitmentTrainingXPGranted: Boolean(snapshot.recruitmentTrainingXPGranted),
    gccGranted: Boolean(snapshot.gccGranted),
    gccGrantedAmount: Number.isInteger(snapshot.gccGrantedAmount)
      ? Math.max(0, Math.min(25, snapshot.gccGrantedAmount))
      : snapshot.gccGranted ? 25 : 0,
    recruitmentDeclined: Boolean(snapshot.recruitmentDeclined),
    recruitmentAcceptedPending: Boolean(snapshot.recruitmentAcceptedPending),
    battlePending: false,
    lastNodeId: null,
  };
}

function node(id, speaker, text, nextId = null, choices = undefined) {
  return { id, speaker, text, ...(nextId ? { nextId } : {}), ...(choices ? { choices } : {}) };
}

function choice(id, label, nextId, options = {}) {
  return { id, label, nextId, ...options };
}

function firstGreeting() {
  return {
    id: "black-pawn-first-greeting",
    startId: "greeting",
    nodes: [
      node("greeting", "Peão Preto", "Olá, sou um simples Peão preto, o que vocês querem, viajantes?", null, [
        choice("sunny-day", 'Joker Pawn: "Oi! Bom, que belo dia né?"', "sunny"),
        choice("just-passing", 'Joker Pawn: "Olá, só tou dando uma passada aqui.."', "passing"),
      ]),
      node("sunny", "Peão Preto", "Dia? faz tanto tempo que NÃO VEJO UM SOL NESSE CÉU... vazio... cai fora antes que eu te mate.", "sunny-joker"),
      node("sunny-joker", "Joker Pawn", "Eita, isso soou como ameaça, e não como algo de comer..", "sunny-pawn"),
      node("sunny-pawn", "Peão Preto", "...", "sunny-makemake-pause"),
      node("sunny-makemake-pause", "Makemake", "...", "sunny-makemake"),
      node("sunny-makemake", "Makemake", "Eu ia dizer outra coisa, mas você sempre tem que falar de comer, né?"),
      node("passing", "Peão Preto", "Uma passada? há! aqui é o peão preto, imponente, pode passar sim, capivarada!", "passing-makemake"),
      node("passing-makemake", "Makemake", "Não quero saber se você é um peão preto, essa informação não me ajuda em nada", "passing-pawn"),
      node("passing-pawn", "Peão Preto", "Não te ajuda? eu tenho algo que ajude vocês", null, [
        choice("what", 'Joker Pawn: "O quê?"', "gang"),
      ]),
      node("gang", "Peão Preto", "Sabe, tem uma gangue de peões brancos lá pro lado, eles guardam um baú com moedas..", "gang-makemake"),
      node("gang-makemake", "Makemake", "hm..", "gang-pawn"),
      node("gang-pawn", "Peão Preto", "Pois então, vão incomodar eles, e não eu, diferente deles eu não tenho nada pra oferecer pra vocês, caiam fora daqui.", "arrogant-claim"),
      node("arrogant-claim", "Makemake", "Você tem algo sim.", null, [
        choice("stay-silent", "Ficar Calado", "silent-what", { action: true, speech: "..." }),
        choice("interrupt", "Agir antes", "leave-pawn-what", {
          action: true,
          speech: "Makemake, vamos sair daqui.",
        }),
      ]),
      node("silent-what", "Peão Preto", "O quê?", "silent-makemake"),
      node("silent-makemake", "Makemake", "Você é arrogante.", "silent-insult"),
      node("silent-insult", "Peão Preto", "ARROGANTE? VOCÊ, VOCÊ, SEU, SEU DESGRAÇADO, VOU TE BATER!!!", "silent-makemake-2"),
      node("silent-makemake-2", "Makemake", "Pff, você? um simples peão? bom, não quero me gabar, mas, eu sou um mágico, você é só um Peãozinho mequetrefe.", "silent-threat"),
      node("silent-threat", "Peão Preto", "EU VOU DESTRUIR VOCÊS DOIS!"),
      node("leave-what", "Joker Pawn", "Makemake, vamos sair daqui.", "leave-pawn-what"),
      node("leave-pawn-what", "Peão Preto", "O quê?", "leave-makemake"),
      node("leave-makemake", "Makemake", "Você é arrogante, peão preto.", "leave-joker"),
      node("leave-joker", "Joker Pawn", "Makemake, pare, isso vai ficar ruim.", "leave-pawn-laugh"),
      node("leave-pawn-laugh", "Peão Preto", "ARROGANTE? EU? O SEU AMIGO DO TEU LADO TÁ LITERALMENTE TENTANDO TE TIRAR DAQUI, HAHAHAHA!!!", "leave-joker-brother"),
      node("leave-joker-brother", "Joker Pawn", "Ele é o meu irmão, e não amigo", "leave-makemake-end"),
      node("leave-makemake-end", "Makemake", "Vamos sair daqui, não quero perder sanidade com maluquices dessas."),
    ],
  };
}

function afterSunnyGreeting() {
  return {
    id: "black-pawn-after-sunny",
    startId: "rude",
    nodes: [
      node("rude", "Peão Preto", "Cai fora maluco", null, [
        choice("makemake-problem", 'Makemake: "Qual é o seu problema?"', "problem"),
        choice("pass-again", 'Joker Pawn: "Olá, só tou dando uma passada aqui.."', "passing"),
      ]),
      node("problem", "Peão Preto", "O problema tá em vocês", "makemake-pause"),
      node("makemake-pause", "Makemake", "...", "makemake-warning"),
      node("makemake-warning", "Makemake", "Você vai ver o que é problema"),
      node("passing", "Peão Preto", "Uma passada? há! aqui é o peão preto, imponente, pode passar sim, capivarada!", "passing-makemake"),
      node("passing-makemake", "Makemake", "Não quero saber se você é um peão preto, essa informação não me ajuda em nada", "passing-pawn"),
      node("passing-pawn", "Peão Preto", "Não te ajuda? eu tenho algo que ajude vocês", null, [
        choice("what", 'Joker Pawn: "O quê?"', "gang"),
      ]),
      node("gang", "Peão Preto", "Sabe, tem uma gangue de peões brancos lá pro lado, eles guardam um baú com moedas..", "gang-makemake"),
      node("gang-makemake", "Makemake", "hm..", "gang-pawn"),
      node("gang-pawn", "Peão Preto", "Pois então, vão incomodar eles, e não eu, diferente deles eu não tenho nada pra oferecer pra vocês, caiam fora daqui.", "arrogant-claim"),
      node("arrogant-claim", "Makemake", "Você tem algo sim.", null, [
        choice("stay-silent", "Ficar Calado", "silent-what", { action: true, speech: "..." }),
        choice("interrupt", "Agir antes", "leave-pawn-what", {
          action: true,
          speech: "Makemake, vamos sair daqui.",
        }),
      ]),
      node("silent-what", "Peão Preto", "O quê?", "silent-makemake"),
      node("silent-makemake", "Makemake", "Você é arrogante.", "silent-insult"),
      node("silent-insult", "Peão Preto", "ARROGANTE? VOCÊ, VOCÊ, SEU, SEU DESGRAÇADO, VOU TE BATER!!!", "silent-makemake-2"),
      node("silent-makemake-2", "Makemake", "Pff, você? um simples peão? bom, não quero me gabar, mas, eu sou um mágico, você é só um Peãozinho mequetrefe.", "silent-threat"),
      node("silent-threat", "Peão Preto", "EU VOU DESTRUIR VOCÊS DOIS!"),
      node("leave-what", "Joker Pawn", "Makemake, vamos sair daqui.", "leave-pawn-what"),
      node("leave-pawn-what", "Peão Preto", "O quê?", "leave-makemake"),
      node("leave-makemake", "Makemake", "Você é arrogante, peão preto.", "leave-joker"),
      node("leave-joker", "Joker Pawn", "Makemake, pare, isso vai ficar ruim.", "leave-pawn-laugh"),
      node("leave-pawn-laugh", "Peão Preto", "ARROGANTE? EU? O SEU AMIGO DO TEU LADO TÁ LITERALMENTE TENTANDO TE TIRAR DAQUI, HAHAHAHA!!!", "leave-joker-brother"),
      node("leave-joker-brother", "Joker Pawn", "Ele é o meu irmão, e não amigo", "leave-makemake-end"),
      node("leave-makemake-end", "Makemake", "Vamos sair daqui, não quero perder sanidade com maluquices dessas."),
    ],
  };
}

function finalConfrontation() {
  return {
    id: "black-pawn-final-confrontation",
    startId: "no-talk",
    nodes: [
      node("no-talk", "Peão Preto", "Não falem comigo", "makemake-threat"),
      node("makemake-threat", "Makemake", "Então eu arranco a sua lingua", "joker-reaction"),
      node("joker-reaction", "Joker Pawn", "Credo Makemake, não é pra tanto", "pawn-insult"),
      node("pawn-insult", "Peão Preto", "Fica quieto, seu indeciso, não sabe se é preto ou branco", "makemake-defense"),
      node("makemake-defense", "Makemake", "Ele nasceu assim, como também você nasceu assim, aceite isso, seu descriminante", "pawn-regret"),
      node("pawn-regret", "Peão Preto", "... não queria sair tão sujo assim nessa conversa, creio que fui ridículo dessa vez, mas isso não importa, caiam fora daqui!!", "joker-friend"),
      node("joker-friend", "Joker Pawn", "Mas, Joker Pawn quer ser amigo seu!", "pawn-shout"),
      node("pawn-shout", "Peão Preto", "CAIAM FOOORAA", "makemake-joke"),
      node("makemake-joke", "Makemake", "Eu sou conhecido por não cair fora, eu caio dentro", "pawn-threat"),
      node("pawn-threat", "Peão Preto", "Eu sou conhecido por meter surra em quem quer se achar o engraçadinho", "makemake-olives"),
      node("makemake-olives", "Makemake", "Eu sou conhecido por encher de azeitona na cara de quem se prevalece grosseiro", "joker-food"),
      node("joker-food", "Joker Pawn", "Eu sou conhecido por... por... COMER COISAS! EU AMO COMER COISAS!", "pawn-angry"),
      node("pawn-angry", "Peão Preto", "GROSSEIRO? GRRRR, SEU GROSSEIRO, VOCÊ QUE É!", "makemake-end"),
      node("makemake-end", "Makemake", "Vamos ver quem é grosseiro"),
    ],
  };
}

function recruitmentOffer() {
  return {
    id: "black-pawn-recruitment-offer",
    startId: "makemake-greeting",
    nodes: [
      node("makemake-greeting", "Makemake", "Então amigão?", "pawn-offer"),
      node("pawn-offer", "Peão Preto", "Certo, vocês provaram o poder de vocês, me curvo de ante á vocês, posso ser aliado de vocês?", null, [
        choice("accept", 'Joker Pawn: "SIM!"', "recruit-accept"),
        choice("decline", 'Joker Pawn: "agora não"', "recruit-decline"),
      ]),
      node("recruit-accept", "Joker Pawn", "SIM!", "rename-entry"),
      {
        id: "rename-entry",
        speaker: "Joker Pawn",
        text: "Antes de entrar para o grupo, como devemos te chamar?",
        input: {
          id: "blackPawnName",
          label: "Novo nome do Peão Preto",
          placeholder: "Peão Preto A",
          defaultValue: "Peão Preto A",
          maxLength: 24,
          submitLabel: "Continuar",
          nextId: "rename-confirm",
        },
      },
      node("rename-confirm", "Makemake", 'Então será "{{blackPawnName}}". Confirmar esse nome?', null, [
        choice("confirm-name", 'Confirmar "{{blackPawnName}}"', "recruit-accept-end"),
        choice("edit-name", "Escolher outro nome", "rename-entry"),
      ]),
      node("recruit-accept-end", "Peão Preto", "Fechado! Podem me chamar assim."),
      node("recruit-decline", "Joker Pawn", "agora não", "recruit-decline-end"),
      node("recruit-decline-end", "Peão Preto", "Tudo bem. Continuarei por aqui."),
    ],
  };
}

export function getBlackPawnRecruitmentDialogue() {
  return recruitmentOffer();
}

export function setBlackPawnPendingName(state, value) {
  if (!state || typeof state !== "object") {
    throw new TypeError("O estado da história do Peão Preto é inválido.");
  }
  state.pendingName = normalizeBlackPawnDisplayName(value, "");
  return state.pendingName;
}

export function noteBlackPawnDialogueNode(state, node, dialogueId) {
  if (dialogueId?.startsWith("black-pawn-") && dialogueId !== "black-pawn-b-interaction" && node?.id) state.lastNodeId = node.id;
}

export function getBlackPawnInteraction(state, distanceBand) {
  if (state.defeated || state.recruited || state.recruitmentAcceptedPending) return { type: "inactive" };
  if (state.timedOut || state.battlePending) return { type: "battle" };
  if (distanceBand !== "perto") return { type: "silent", text: "..." };
  if (state.checkmated) return { type: "dialogue", dialogue: recruitmentOffer() };
  if (state.secondTopicCompleted) return { type: "dialogue", dialogue: finalConfrontation() };
  if (state.firstTopicCompleted) return { type: "dialogue", dialogue: afterSunnyGreeting() };
  return { type: "dialogue", dialogue: firstGreeting() };
}

// Registra o empate por tempo e prepara uma revanche imediata na próxima interação.
export function markBlackPawnTimeout(state) {
  if (!state || typeof state !== "object") {
    throw new TypeError("O estado da história do Peão Preto é inválido.");
  }
  state.timedOut = true;
  state.battlePending = false;
  return state;
}

export function completeBlackPawnDialogue(state, dialogueId, result) {
  if (result !== "completed") return { startBattle: false, state };

  const lastNodeId = state.lastNodeId;
  state.lastNodeId = null;

  if (dialogueId === "black-pawn-first-greeting") {
    state.firstTopicCompleted = true;
    if (lastNodeId === "silent-threat") {
      state.battlePending = true;
      return { startBattle: true, state };
    }
    if (lastNodeId === "leave-makemake-end") {
      state.secondTopicCompleted = true;
    }
    return { startBattle: false, state };
  }

  if (dialogueId === "black-pawn-after-sunny") {
    // A opção "Qual é o seu problema?" termina em makemake-warning;
    // a outra rota de confronto termina em silent-threat.
    if (lastNodeId === "makemake-warning" || lastNodeId === "silent-threat") {
      state.battlePending = true;
      return { startBattle: true, state };
    }
    if (lastNodeId === "leave-makemake-end") {
      state.secondTopicCompleted = true;
    }
    return { startBattle: false, state };
  }

  if (dialogueId === "black-pawn-final-confrontation") {
    state.battlePending = true;
    return { startBattle: true, state };
  }

  return { startBattle: false, state };
}

