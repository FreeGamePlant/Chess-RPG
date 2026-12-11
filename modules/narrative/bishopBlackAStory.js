// modules/narrative/bishopBlackAStory.js
// História, comércio e progressão do Bispo Preto A (posição inicial x9).

export const BLACK_BISHOP_COORDINATE = "x9";

const node = (id, speaker, text, nextId = null, choices = undefined) => ({
  id, speaker, text, ...(nextId ? { nextId } : {}), ...(choices ? { choices } : {}),
});
const choice = (id, label, nextId, extra = {}) => ({ id, label, nextId, ...extra });

export function createBlackBishopStoryState(snapshot = {}) {
  return {
    salesOpened: Boolean(snapshot.salesOpened),
    fishPurchased: Boolean(snapshot.fishPurchased),
    breadPurchased: Boolean(snapshot.breadPurchased),
    stockCleared: Boolean(snapshot.stockCleared),
    released: Boolean(snapshot.released),
    defeated: Boolean(snapshot.defeated),
    checkmated: Boolean(snapshot.checkmated),
    recruited: Boolean(snapshot.recruited),
    bishopTrainingXPGranted: Boolean(snapshot.bishopTrainingXPGranted),
    pawnBTrainingXPGranted: Boolean(snapshot.pawnBTrainingXPGranted),
    rewardsGranted: Boolean(snapshot.rewardsGranted),
    pawnBRecruited: Boolean(snapshot.pawnBRecruited),
    displayName: String(snapshot.displayName ?? "Bispo Preto A"),
    pendingName: "",
    pawnBName: String(snapshot.pawnBName ?? "Peão Preto B"),
    pendingPawnBName: "",
    battlePending: false,
    lastNodeId: null,
  };
}

function greeting(state, options = {}) {
  const choices = [
    choice("bishop-food-topic", 'Joker Pawn: "Não sei, o quê me trás aqui é se tem comida, Eu amar comida (⁠・⁠∀⁠・⁠)"', "food-answer"),
    choice("bishop-brutal-topic", 'Makemake: "Queria saber sobre o acontecimento brutal"', "brutal-answer"),
  ];
  if (state.salesOpened) choices.push(choice("bishop-open-sales", 'Makemake: "Ver vendas"', "trade-intro"));
  return {
    id: "black-bishop-a-greeting",
    startId: "greeting",
    nodes: [
      node("greeting", "Bispo Preto", "Olá... Uma boa noite a vós... O que traz vocês aqui ao meu santuário?", null, choices),
      node("food-answer", "Bispo Preto", "Ah, eu tenho Pão, Peixe e Suco de Uva 100% Natural, o que mais você vai querer??", "food-joker"),
      node("food-joker", "Joker Pawn", "Uau, me dá todos eles?", "food-reply"),
      node("food-reply", "Bispo Preto", "Tais maluco, eles são usados em santuários, achas que vou lhe dar tudo o que eu tenho? Isso é gula, vá se tratar antes de conversar comigo.", "food-makemake"),
      node("food-makemake", "Makemake", "Primeira vez que concordo com alguma peça por aqui", "food-joker-end"),
      node("food-joker-end", "Joker Pawn", "/_ \\"),
      node("brutal-answer", "Bispo Preto", "O Acontecimento Brutal? Ah, finalmente alguém que converse comigo sobre isso, então... eu sei mais ou menos sobre isso.", "brutal-makemake"),
      node("brutal-makemake", "Makemake", "Hm, interessante, me conte sobre o que você sabe", "brutal-darkness"),
      node("brutal-darkness", "Bispo Preto", "Pois sim, alguma coisa tirou a nossa estrela iluminante... estamos nas trevas, quem vós poderais ajudar para resolver isso?", "brutal-joker"),
      node("brutal-joker", "Joker Pawn", "EU! Eu, eu posso comer quem fez isso UwU", "brutal-makemake-2"),
      node("brutal-makemake-2", "Makemake", "Provavelmente você nem sabe quem fez isso, e já quer comer?", "brutal-sadness"),
      node("brutal-sadness", "Bispo Preto", "Estou cansado de ver todas as noites e dias sendo noites, estamos na pura escuridão eterna, sempre estarei aqui, observando este céu estrelado de universos, e desfilando sobre a diagonal...", "brutal-cardinal"),
      node("brutal-cardinal", "Bispo Preto", "Queria ser promovido a Cardeal, por um Papa, e depois virar um Papa...", "brutal-movement"),
      node("brutal-movement", "Bispo Preto", "Pelo menos teria mais liberdade de movimentação, em vez de só poder andar em uma única casa de cor...", null, [
        choice("bishop-response-1", 'Joker Pawn: "Legal"', "silence-joker"),
        choice("bishop-response-2", 'Makemake: "Bom, você fala de querer se movimentar mais e de que se move, mas..."', "door-makemake"),
        choice("bishop-response-3", 'Makemake: "Você faz alguma coisa?"', "trade-question"),
      ]),
      node("silence-joker", "Joker Pawn", "Mas olha aquela estrela ali em cima", "silence-bishop"),
      node("silence-bishop", "Bispo Preto", "............", "silence-makemake"),
      node("silence-makemake", "Makemake", "............"),
      node("door-makemake", "Makemake", "Nem sequer você se move daí, fica parado na frente dessa porta...", "door-bishop"),
      node("door-bishop", "Bispo Preto", "Eu? Na frente dessa porta? Aqui, eu guardo algo sagrado", "door-joker"),
      node("door-joker", "Joker Pawn", "Joker Pawn quer saber! O.O", "door-bishop-warning"),
      node("door-bishop-warning", "Bispo Preto", "Fica quieto, garoto, você não deve saber de tanta coisa que T Singularity faz", "door-joker-curious"),
      node("door-joker-curious", "Joker Pawn", "EU QUERER SABER o(≧口≦)o JOKER PAWN CURIOSO", "door-makemake-pause"),
      node("door-makemake-pause", "Makemake", "...", "door-joker-friend"),
      node("door-joker-friend", "Joker Pawn", "Joker Pawn ser amigo de T Singularity", "door-bishop-doubt"),
      node("door-bishop-doubt", "Bispo Preto", "Eu duvido que ele tenha tido contato com o Supremo Deus deste multiverso", "door-makemake-reveal"),
      node("door-makemake-reveal", "Makemake", "Esse é o meu irmão, prazer.", "door-bishop-refuse"),
      node("door-bishop-refuse", "Bispo Preto", "Mas não irei deixar vocês verem o que há atrás de mim...", "door-makemake-ask"),
      node("door-makemake-ask", "Makemake", "O que você esconde?", "door-bishop-deny"),
      node("door-bishop-deny", "Bispo Preto", "Nada que seja da vossa conta", "door-joker-growl"),
      node("door-joker-growl", "Joker Pawn", "grrrrrrrrrrrrrrrrrrrrrrrrrrr (╬▔皿▔)╯", "door-bishop-threat"),
      node("door-bishop-threat", "Bispo Preto", "Me manterei aqui, vocês não poderão fazer nada, e se quiserem passar por aqui, terão que passar por cima de mim", options.blackPawnRecruited ? "door-allied-pawn" : "door-makemake-threat"),
      ...(options.blackPawnRecruited
        ? [node("door-allied-pawn", "Peão Preto A", "Vou é assistir isso tudo de camarote", "door-makemake-threat")]
        : []),
      node("door-makemake-threat", "Makemake", "HA! Conheço esse tipo de ameaça, HÁ ANOS.", "door-makemake-taunt"),
      node("door-makemake-taunt", "Makemake", "Você acha que isso me dá medo? Passar por cima?", "door-makemake-under"),
      node("door-makemake-under", "Makemake", "Se eu quiser eu passo por baixo, meu amigão, você não manda em ninguém", "door-bishop-outrage"),
      node("door-bishop-outrage", "Bispo Preto", "Que almas impuras! Saiam daqui!", "door-joker-taunt"),
      node("door-joker-taunt", "Joker Pawn", "Você não manda em mim, hohohohoh (￣y▽,￣)╭", "door-bishop-god"),
      node("door-bishop-god", "Bispo Preto", "EU? Verdade, mas quem manda em vocês é o T Singularity! Ele mandará em vocês desde quando vocês não existiam!", "door-makemake-question"),
      node("door-makemake-question", "Makemake", "Você acha que vamos sair daqui?", "door-bishop-yes"),
      node("door-bishop-yes", "Bispo Preto", "Sim!", "door-makemake-no"),
      node("door-makemake-no", "Makemake", "Pois você está errado, eu não vou passar por cima e nem por baixo de ti", "door-bishop-side"),
      node("door-bishop-side", "Bispo Preto", "Ireis passar pelo lado?", "door-makemake-side"),
      node("door-makemake-side", "Makemake", "Hm, é o que um bispo imaginaria", "door-makemake-crush"),
      node("door-makemake-crush", "Makemake", "Eu vou te atropelar, isso sim", "door-bishop-insult"),
      node("door-bishop-insult", "Bispo Preto", "Como ousa fazer isso, seu iiiiiinsolente! Eu vou acabar com vocês se continuarem aqui! Não sei se vocês sabem, mas aqui é pequeno para nós.", "door-joker-food"),
      node("door-joker-food", "Joker Pawn", "Eu querer comer comida que está atrás de você! o(≧口≦)o", "door-makemake-food"),
      node("door-makemake-food", "Makemake", "Você só pensa nisso, né?? Estamos em conflito e você me mete no assunto sobre comida? Meu T Singularity...", "door-bishop-demons"),
      node("door-bishop-demons", "Bispo Preto", "SAIAM DAQUI, SEUS DEMÔNIOS!", "door-makemake-paper"),
      node("door-makemake-paper", "Makemake", "Agora essa sua frase me bolou, bispo bispinho irrelevante, vou amassar você que nem folha de papel higiênico", "door-bishop-growl"),
      node("door-bishop-growl", "Bispo Preto", "grrrrrrrr", "door-makemake-fire"),
      node("door-makemake-fire", "Makemake", "E depois... BOTAR FOGOOO", "door-bishop-battle"),
      node("door-bishop-battle", "Bispo Preto", "Vocês pediram, então terei que executar isto"),
      node("trade-intro", "Bispo Preto", "Voltaram para ver as mercadorias? Pois bem, vejamos...", "trade-stock"),
      node("trade-question", "Bispo Preto", "Sim! Eu posso vender pão e peixe!", "trade-joker"),
      node("trade-joker", "Joker Pawn", "Faltou aquele suco de uva", "trade-bishop-juice"),
      node("trade-bishop-juice", "Bispo Preto", "Isso é pra quem é batizado", "trade-joker-boring"),
      node("trade-joker-boring", "Joker Pawn", "Seu sem graça", "trade-bishop-boring"),
      node("trade-bishop-boring", "Bispo Preto", "Sou mesmo", "trade-makemake"),
      node("trade-makemake", "Makemake", "O que você troca pelo seu pão e peixe?", "trade-currency"),
      node("trade-currency", "Bispo Preto", "Moedas", "trade-how-many"),
      node("trade-how-many", "Makemake", "Quantas por cada?", "trade-stock"),
      node("trade-stock", "Bispo Preto", "Eu tenho à venda aqui, 2 peixes e 1 pão", "trade-menu"),
      node("trade-menu", "Bispo Preto", "O que desejam comprar?", null, saleChoices(state)),
    ],
  };
}

function saleChoices(state) {
  const choices = [];
  if (!state.fishPurchased) choices.push(choice("bishop-price-fish", 'Makemake: "Quanto custa os 2 peixes?"', "fish-price"));
  if (!state.breadPurchased) choices.push(choice("bishop-price-bread", 'Makemake: "Quanto custa o pão?"', "bread-price"));
  if (!state.fishPurchased && !state.breadPurchased) {
    choices.push(choice("bishop-price-bundle", 'Makemake: "Quanto custa no total?"', "bundle-price"));
  }
  choices.push(choice("bishop-sale-exit", "Sair daqui", "sale-exit", { action: true, speaker: "Makemake", speech: "Vamos indo." }));
  return choices;
}

function priceNode(id, amount, itemText, buyId, purchasedNode) {
  return node(id, "Bispo Preto", amount + " GCCs", null, [
    choice(buyId, "Comprar?", purchasedNode, { action: true, purchase: true }),
    choice("bishop-sale-back", "Voltar ao menu de vendas", "trade-menu"),
    choice("bishop-sale-leave", "Sair daqui", "sale-exit", { action: true, speech: "Vamos indo." }),
  ]);
}

export function getBlackBishopDialogue(state, options = {}) {
  const dialogue = greeting(state, options);
  const extraNodes = [
    priceNode("fish-price", "3", "2 peixes", "buy-bishop-fish", "fish-purchased"),
    node("fish-purchased", "Bispo Preto", "Aqui estão os dois peixes.", "trade-menu-after-fish"),
    node("trade-menu-after-fish", "Bispo Preto", "O que mais desejam?", null, [
      ...(!state.breadPurchased ? [choice("bishop-price-bread", 'Makemake: "Quanto custa o pão?"', "bread-price")] : []),
      ...(!state.fishPurchased && !state.breadPurchased
        ? [choice("bishop-price-bundle", 'Makemake: "Quanto custa no total?"', "bundle-price")]
        : []),
      choice("bishop-sale-exit", "Sair daqui", "sale-exit", { action: true, speaker: "Makemake", speech: "Vamos indo." }),
    ]),
    priceNode("bread-price", "2", "1 pão", "buy-bishop-bread", "bread-purchased"),
    node("bread-purchased", "Bispo Preto", "Aqui está o pão.", "trade-menu-after-bread"),
    node("trade-menu-after-bread", "Bispo Preto", "O que mais desejam?", null, [
      ...(!state.fishPurchased ? [choice("bishop-price-fish", 'Makemake: "Quanto custa os 2 peixes?"', "fish-price")] : []),
      ...(!state.fishPurchased && !state.breadPurchased
        ? [choice("bishop-price-bundle", 'Makemake: "Quanto custa no total?"', "bundle-price")]
        : []),
      choice("bishop-sale-exit", "Sair daqui", "sale-exit", { action: true, speaker: "Makemake", speech: "Vamos indo." }),
    ]),
    priceNode("bundle-price", "5", "2 peixes e 1 pão", "buy-bishop-bundle", "bundle-purchased"),
    node("bundle-purchased", "Bispo Preto", "Aqui estão os dois peixes e o pão.", "bishop-hidden-release"),
    node("sale-exit", "Makemake", "Vamos sair daqui."),
    node("purchase-error", "Bispo Preto", "Não posso concluir essa venda. Verifiquem as moedas e o espaço no inventário.", null, [
      choice("bishop-error-back", "Voltar ao menu de vendas", "trade-menu"),
      choice("bishop-error-exit", "Sair daqui", "sale-exit", { action: true, speaker: "Makemake", speech: "Vamos indo." }),
    ]),
    node("bishop-hidden-release", "Bispo Preto", "Finalmente me livrei do peso que colocaram em mim...", "release-makemake"),
    node("release-makemake", "Makemake", "Como assim?", "release-bishop"),
    node("release-bishop", "Bispo Preto", "Agora posso me movimentar pelo tabuleiro livremente sem carregar coisas, obrigado por ajudarem!", "release-joker"),
    node("release-joker", "Joker Pawn", "Di nada ヾ(≧▽≦*)o"),
  ];
  dialogue.nodes.push(...extraNodes);
  return dialogue;
}

export function noteBlackBishopDialogueNode(state, currentNode) {
  if (currentNode?.id) state.lastNodeId = currentNode.id;
}

export function getBlackBishopInteraction(state, distanceBand, options = {}) {
  if (state.defeated || state.recruited || state.released) return { type: "inactive" };
  if (state.battlePending) return { type: "battle" };
  if (distanceBand !== "perto") return { type: "silent", text: "..." };
  if (state.checkmated) return { type: "recruitment", dialogue: getBlackBishopRecruitmentDialogue(options) };
  return { type: "dialogue", dialogue: getBlackBishopDialogue(state, options) };
}

export function completeBlackBishopDialogue(state, dialogueId, result) {
  if (result !== "completed" || dialogueId !== "black-bishop-a-greeting") {
    return { state, startBattle: false, released: false };
  }
  const last = state.lastNodeId;
  state.lastNodeId = null;
  if (last === "door-bishop-battle") {
    state.battlePending = true;
    return { state, startBattle: true, released: false };
  }
  if (last === "sale-exit") state.salesOpened = true;
  if (last === "release-joker") {
    state.released = true;
    return { state, startBattle: false, released: true };
  }
  return { state, startBattle: false, released: false };
}

export function markBlackBishopPurchase(state, purchaseId) {
  if (!state || typeof state !== "object") throw new TypeError("Estado do Bispo Preto inválido.");
  if (purchaseId === "buy-bishop-fish" && !state.fishPurchased) state.fishPurchased = true;
  else if (purchaseId === "buy-bishop-bread" && !state.breadPurchased) state.breadPurchased = true;
  else if (purchaseId === "buy-bishop-bundle" && !state.stockCleared) {
    state.fishPurchased = true;
    state.breadPurchased = true;
    state.stockCleared = true;
  }
  if (state.fishPurchased && state.breadPurchased) state.stockCleared = true;
  return state.stockCleared;
}

export function getBlackBishopRecruitmentDialogue({ includePawnB = true } = {}) {
  const nodes = [
    node("bishop-recruit-offer", "Bispo Preto", "Ok, eu e ele nos rendemos, se quiser, posso acompanhar vocês, achei bem interessante a forma com que vocês trabalham!", null, [
      choice("bishop-recruit-accept", "Aceitar", "bishop-recruit-warning"),
      choice("bishop-recruit-decline", "Não aceitar", "bishop-recruit-declined"),
    ]),
    node("bishop-recruit-warning", "Makemake", includePawnB
      ? "Aviso: ao aceitar, o Bispo Preto e o Peão Preto B entrarão juntos no grupo. Os dois precisarão de um nome."
      : "Aviso: ao aceitar, o Bispo Preto entrará no grupo e precisará de um nome.", "bishop-name-entry"),
    {
      id: "bishop-name-entry", speaker: "Joker Pawn",
      text: "Como devemos chamar o Bispo?",
      input: { id: "blackBishopName", label: "Nome do Bispo", placeholder: "Bispo Preto A", defaultValue: "Bispo Preto A",
        maxLength: 24, submitLabel: "Continuar", nextId: "bishop-name-confirm" },
    },
    node("bishop-name-confirm", "Makemake", 'Então será "{{blackBishopName}}". Confirmar?', null, [
      choice("bishop-name-confirm-yes", "Confirmar", "bishop-name-accepted"),
      choice("bishop-name-edit", "Escolher outro nome", "bishop-name-entry"),
    ]),
    node("bishop-name-accepted", "Bispo Preto", "Obrigado por me receberem!", includePawnB ? "pawn-b-joins" : "bishop-recruitment-end"),
    ...(includePawnB ? [
      node("pawn-b-joins", "Peão Preto B", "Sim, eu também vou junto nessa!", "pawn-b-name-entry"),
      {
        id: "pawn-b-name-entry", speaker: "Joker Pawn",
        text: "E como devemos chamar o Peão Preto B?",
        input: { id: "blackPawnBName", label: "Nome do Peão Preto B", placeholder: "Peão Preto B", defaultValue: "Peão Preto B",
          maxLength: 24, submitLabel: "Continuar", nextId: "pawn-b-name-confirm" },
      },
      node("pawn-b-name-confirm", "Makemake", 'Então será "{{blackPawnBName}}". Confirmar?', null, [
        choice("pawn-b-name-confirm-yes", "Confirmar", "bishop-recruitment-end"),
        choice("pawn-b-name-edit", "Escolher outro nome", "pawn-b-name-entry"),
      ]),
    ] : []),
    node("bishop-recruitment-end", "Joker Pawn", "Eba! Mais dois amigos para o grupo!"),
    node("bishop-recruit-declined", "Bispo Preto", "Compreendo. Continuaremos por aqui."),
  ];
  return { id: "black-bishop-recruitment", startId: "bishop-recruit-offer", nodes };
}

export function setBlackBishopPendingName(state, value) {
  state.pendingName = String(value ?? "").trim().replace(/\s+/g, " ").slice(0, 24);
  return state.pendingName;
}

export function setBlackPawnBPendingNameForBishop(state, value) {
  state.pendingPawnBName = String(value ?? "").trim().replace(/\s+/g, " ").slice(0, 24);
  return state.pendingPawnBName;
}
