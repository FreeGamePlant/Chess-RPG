// Conversa dos guardas brancos do baú em B6.
const node = (id, speaker, text, nextId = null, choices = undefined, settings = {}) => ({
  id, speaker, text, tension: 0.32,
  ...(nextId ? { nextId } : {}), ...(choices ? { choices } : {}), ...settings,
});
const choice = (id, label, nextId) => ({ id, label, nextId });

export function getWhitePawnSilentReaction() { return "..."; }

export function getWhitePawnChiefDialogue() {
  return {
    id: "white-pawn-gang-chest-guards",
    startId: "greeting",
    nodes: [
      node("greeting", "Peão Branco Chefe", "Olá, o que traz vocês aqui?", null, [
        choice("makemake-chest", 'Makemake: "Nada, só quero saber o que tem naquele baú ali."', "chest-refusal"),
        choice("joker-many-pawns", 'Joker Pawn: "Vocês são muitos, muitos ಠ_ಠ"', "joker-observation"),
      ]),
      node("joker-observation", "Peão Branco Chefe", "...", "joker-counting"),
      node("joker-counting", "Joker Pawn", "Eu contei pelo menos uns... muitos! (•̀ᴗ•́)و"),
      node("chest-refusal", "Peão Branco Chefe", "Hmm... nada que te interessa.", "makemake-disappointed"),
      node("makemake-disappointed", "Makemake", "Essa provavelmente não seria a resposta que eu gostaria de ouvir.", "chief-go-away"),
      node("chief-go-away", "Peão Branco Chefe", "Pois é, a vida é cruel. Agora cai fora daqui.", "joker-falls"),
      node("joker-falls", "Joker Pawn", "Que a vida é cruel e que temos que cair pra fora! ( ◡‿◡)", "makemake-correction"),
      node("makemake-correction", "Makemake", "A gente não cai fora. A gente cai dentro.", "joker-baú"),
      node("joker-baú", "Joker Pawn", "ENTÃO VAMOS CAIR DENTRO DO BAÚ! (ﾉ◕ヮ◕)ﾉ", "makemake-no"),
      node("makemake-no", "Makemake", "Não foi isso que eu quis dizer.", "chief-challenge"),
      node("chief-challenge", "Peão Branco Chefe", "Você está me chamando para um X1? Hã! Não quero me gabar, mas sou eu e mais dez peões. Vocês acham que têm alguma chance contra mim?", "makemake-eleven"),
      node("makemake-eleven", "Makemake", "Onze peões? Pura mixaria. É como fazer um massacre em vários coelhos. Só torcer o pescocinho de cada um e resolve fácil.", "joker-dislikes"),
      node("joker-dislikes", "Joker Pawn", "Joker Pawn não gostou da sua resposta, Makemake. +_+", "makemake-answer"),
      node("makemake-answer", "Makemake", "Pois foi a minha resposta.", "joker-complaint-book"),
      node("joker-complaint-book", "Joker Pawn", "Anotado no livro de reclamações imaginário! (ง •̀_•́)ง", "makemake-problem"),
      node("makemake-problem", "Makemake", "O problema é todo seu, Peão Branco.", "chief-confidence"),
      node("chief-confidence", "Peão Branco Chefe", "Hm. Ainda acho que sou suficiente.", "makemake-aura"),
      node("makemake-aura", "Makemake", "Que confiança, hein? Não quero me achar demais, mas sou mágico. Creio que tenho bastante Aura para utilizar e ameaçar vocês.", "pawn-c9"),
      node("pawn-c9", "Peão Branco C9", "Uau! Ele é mágico! Noooooossa!", "pawn-a8"),
      node("pawn-a8", "Peão Branco A8", "Não muda absolutamente nada.", "pawn-b7"),
      node("pawn-b7", "Peão Branco B7", "KKKKKKKK! Isso foi bom, cara! Ele acha que jogar duas cartinhas vai matar onze peões de uma vez!", "pawn-c7"),
      node("pawn-c7", "Peão Branco C7", "Será que ele tira coelhos da cartola também?", "pawn-a7"),
      node("pawn-a7", "Peão Branco A7", "Se tirar, manda um pra cá!", "pawn-b6"),
      node("pawn-b6", "Peão Branco A9", "Eu aposto que ele nem consegue abrir o baú!", "joker-open"),
      node("joker-open", "Joker Pawn", "Eu consigo abrir! Só preciso descobrir onde fica a parte de abrir! (ಠ_ಠ)", "makemake-finished"),
      node("makemake-finished", "Makemake", "Vocês terminaram?", "laughter-1"),
      node("laughter-1", "Peões Brancos", "...", "chief-battle-offer", undefined, { autoAdvanceMs: 5500, typingIntervalMs: 34 }),
      node("chief-battle-offer", "Peão Branco Chefe", 'Bom, vamos batalhar? Ou vai deixar pra depois? Eu aceito arrego temporário, pra você acumular "Aura" e resolver seus conflitos.', "makemake-cut"),
      node("makemake-cut", "Makemake", "Que generosidade. Está me oferecendo tempo para me preparar ou tentando convencer a si mesmo de que ainda tem alguma chance?", "joker-threat"),
      node("joker-threat", "Joker Pawn", "ELE PEDIU LICENÇA COM AMEAÇA! (ﾉ◕ヮ◕)ﾉ", "chief-decision"),
      node("chief-decision", "Peão Branco Chefe", "CHEGA! Decidam logo!", null, [
        choice("white-pawn-battle", "Ir para batalha", "battle-selected"),
        choice("white-pawn-leave", "Sair", "leave-selected"),
      ]),
      node("battle-selected", "Makemake", "Finalmente. Vamos acabar com essa conversa.", "battle-ready"),
      node("battle-ready", "Peão Branco Chefe", "Guardas! Às posições!"),
      node("leave-selected", "Joker Pawn", "Tudo bem! Mas eu ainda quero saber o que tem no baú... ( •̀ᴗ•́ )"),
    ],
  };
}
export function getWhitePawnGoldRockDialogue() {
  return {
    id: "white-pawn-gold-rock-challenge",
    startId: "gold-greeting",
    nodes: [
      node("gold-greeting", "Peão Branco Chefe", "PARE TUDO! O que é ISSO que vocês estão carregando?!", "gold-joker"),
      node("gold-joker", "Joker Pawn", "Uma pedrinha! (｡•̀ᴗ-)✧", "gold-chief"),
      node("gold-chief", "Peão Branco Chefe", "PEDRINHA?! Isso é uma ROCHA MACIÇA DE OURO! Entreguem isso imediatamente!", "gold-makemake"),
      node("gold-makemake", "Makemake", "Interessante. Então ela vale mais do que sua capacidade de manter a calma.", "gold-chief-threat"),
      node("gold-chief-threat", "Peão Branco Chefe", "Guardas! Tomem a rocha! Quem vencer fica com ela!", "gold-joker-question"),
      node("gold-joker-question", "Joker Pawn", "Mas ela é pesada... vocês vão conseguir carregar? (ಠ_ಠ)", "gold-chief-rule"),
      node("gold-chief-rule", "Peão Branco Chefe", "Não precisamos carregar nada! Basta provar que vocês conseguem dar dez xeques-mates nos meus peões! Qualquer um deles! Dez vezes!", "gold-makemake-rule"),
      node("gold-makemake-rule", "Makemake", "Dez xeques-mates? Você transformou uma disputa por ouro em uma aula prática de xadrez. Que evolução.", "gold-chief-start"),
      node("gold-chief-start", "Peão Branco Chefe", "CHEGA DE CONVERSA! Guardas, às posições! A rocha será nossa!", "gold-rock-battle-ready"),
      node("gold-rock-battle-ready", "Peão Branco Chefe", "GUARDAS, PREPAREM-SE! Ninguém vai levar essa rocha sem enfrentar nossa gangue!"),
    ],
  };
}

export function getWhitePawnGoldExchangeDialogue() {
  return {
    id: "white-pawn-gold-exchange",
    startId: "exchange-reaction",
    nodes: [
      node("exchange-reaction", "Peão Branco Chefe", "ISSO NÃO FAZ SENTIDO! Dez xeques-mates?! Vocês realmente conseguiram...", "exchange-joker"),
      node("exchange-joker", "Joker Pawn", "A gente ganhou! A gente ganhou! A rocha continua pesada? (ﾉ◕ヮ◕)ﾉ", "exchange-makemake"),
      node("exchange-makemake", "Makemake", "Continua. Aparentemente, até o ouro tem prazer em dificultar nossa vida.", "exchange-crowd"),
      node("exchange-crowd", "Peões Brancos", "UAAAAU! Eles conseguiram! Dez xeques-mates!", "exchange-chief"),
      node("exchange-chief", "Peão Branco Chefe", "CALEM A BOCA! ...Muito bem. Proponho uma troca: a Rocha Maciça de Ouro inteira pelos meus dez peões. Aceitam?", "exchange-choice", null, { typingIntervalMs: 34 }),
      node("exchange-choice", "Joker Pawn", "DEZ PEÕES?! Isso dá uma fila enoooorme! (•̀ᴗ•́)و", null, [
        choice("accept-white-pawn-army", "Aceitar a troca: entregar a Rocha Maciça de Ouro", "exchange-accepted"),
        choice("decline-white-pawn-army", "Recusar a troca e ficar com a Rocha", "exchange-declined"),
      ]),
      node("exchange-accepted", "Makemake", "Negócio fechado. Tente não se arrepender de ter colocado dez peões no mercado.", "exchange-chief-leaves"),
      node("exchange-chief-leaves", "Peão Branco Chefe", "Eu... vou embora. Não tenho mais nada a fazer aqui.", "exchange-final"),
      node("exchange-final", "Joker Pawn", "Temos dez novos amigos! Quem vai ser o primeiro da fila? (ﾉ◕ヮ◕)ﾉ"),
      node("exchange-declined", "Makemake", "Uma decisão sensata. Dez seguidores e uma rocha de dez unidades de peso seriam um problema logístico.", "exchange-chief-declined"),
      node("exchange-chief-declined", "Peão Branco Chefe", "Então fiquem com essa coisa! Mas não pensem que isso acabou!", "exchange-declined-final"),
      node("exchange-declined-final", "Joker Pawn", "A rocha continua nossa! ...Alguém sabe onde guardar? (ಠ_ಠ)"),
    ],
  };
}
