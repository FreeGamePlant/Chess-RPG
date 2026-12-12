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
      node("pawn-b6", "Peão Branco B6", "Eu aposto que ele nem consegue abrir o baú!", "joker-open"),
      node("joker-open", "Joker Pawn", "Eu consigo abrir! Só preciso descobrir onde fica a parte de abrir! (ಠ_ಠ)", "makemake-finished"),
      node("makemake-finished", "Makemake", "Vocês terminaram?", "laughter-1"),
      node("laughter-1", "Peões Brancos", "HAHAHAHAHAHA! KKKKKKK! Hihihihihi!", "laughter-2", undefined, { autoAdvanceMs: 2000, typingIntervalMs: 18, animationDurationMs: 1000 }),
      node("laughter-2", "Peões Brancos", "AHAHAHAHAHA! HÁ! HÁ! HÁ! KKKKKKK!", "laughter-3", undefined, { autoAdvanceMs: 2000, typingIntervalMs: 18, animationDurationMs: 1000 }),
      node("laughter-3", "Peões Brancos", "Hahahahahahah! Hihihihihihi! AHAHAHAHA!", "laughter-4", undefined, { autoAdvanceMs: 2000, typingIntervalMs: 18, animationDurationMs: 1000 }),
      node("laughter-4", "Peões Brancos", "KKKKKKKKKK! HAHAHAHAHA! HUEHUEHUE!", "laughter-5", undefined, { autoAdvanceMs: 2000, typingIntervalMs: 18, animationDurationMs: 1000 }),
      node("laughter-5", "Peões Brancos", "HAHAHAHAHAHAHAHA! KKKKKKKKK!", "chief-battle-offer", undefined, { autoAdvanceMs: 2000, typingIntervalMs: 18, animationDurationMs: 1000 }),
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
