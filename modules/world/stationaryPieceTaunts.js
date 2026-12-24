import { showWorldSpeechBubble, hideWorldSpeechBubble } from "./worldSpeechBubbles.js?v=worldBanterVoiceMobile01";

const FILES = "abcdefghijklmnopqrstuvwxyz{|}~[]";
const TAUNTS = Object.freeze({
  f21: { speaker: "Torre Branca A", text: "Vai mesmo tentar passar por aqui? Que coragem... ou falta de juízo." },
  h21: { speaker: "Torre Branca B", text: "Já vi peões mais ameaçadores que você. E olha que eram de madeira." },
  f23: { speaker: "Torre Branca C", text: "Dê meia-volta. Este corredor não foi feito para visitantes." },
  h23: { speaker: "Torre Branca D", text: "Está procurando uma saída? Continue procurando. Kkkk." },
  f16: { speaker: "Bispo Branco A", text: "Seu caminho parece complicado. Talvez seja melhor desistir." },
  h16: { speaker: "Bispo Branco B", text: "Um passo em falso e você volta para o começo. Pense nisso." },
  o5: { speaker: "Peão Preto A — Pátio", text: "Olha só! O explorador resolveu aparecer." },
  p5: { speaker: "Peão Preto B — Pátio", text: "Você veio sozinho ou perdeu o resto do juízo pelo caminho?" },
  q5: { speaker: "Peão Preto C — Pátio", text: "Não se anime. Ainda estamos só observando." },
  o6: { speaker: "Peão Preto D — Pátio", text: "Cuidado com a névoa. Ela esconde coisas bem desagradáveis." },
  p6: { speaker: "Peão Preto E — Pátio", text: "Hahaha! Aposto que você nem sabe onde está pisando." },
  l16: { speaker: "Bispo Branco", text: "Não confunda minha quietude com fraqueza, viajante." },
  v8: { speaker: "Torre Preta", text: "Mais um curioso. Minha paciência está acabando." },
  v9: { speaker: "Peão Preto A — Torre", text: "Ei! Você aí! Está encarando o quê?" },
  v10: { speaker: "Peão Preto B — Torre", text: "Dê mais um passo... e talvez eu continue sem sair do lugar." },
  y18: { speaker: "Cavalo Branco", text: "Um salto meu e você vai perder meu rastro. Não pisque!" },
  "|8": { speaker: "Bispo Branco Recrutável", text: "As diagonais deste tabuleiro são meu território. Venha testar." },
  y2: { speaker: "Torre Branca Recrutável", text: "Minha coluna está protegida. Não pense em passar tão facilmente." },
});

const systems = new WeakSet();

function getPlayerSquare(system) {
  const player = system.getPlayerModel?.();
  const board = system.board;
  if (!player?.position || typeof player.getWorldPosition !== "function" ||
      !board?.group || !board?.THREE?.Vector3 || !Number.isFinite(board.tileSize) ||
      !Number.isInteger(board.columns) || !Number.isInteger(board.rows)) return null;

  // model.position pode ser relativo ao pai do personagem. A posição precisa
  // ser convertida para mundo antes de transformar para o espaço local do mapa.
  player.updateWorldMatrix(true, false);
  board.group.updateWorldMatrix(true, false);
  const playerWorldPosition = player.getWorldPosition(new board.THREE.Vector3());
  const local = board.group.worldToLocal(playerWorldPosition);
  const column = Math.round(local.x / board.tileSize + (board.columns - 1) / 2);
  const row = Math.round(local.z / board.tileSize + (board.rows - 1) / 2);
  if (column < 0 || column >= board.columns || row < 0 || row >= board.rows) return null;
  return { column, row };
}

function getPieceSquare(piece, board) {
  const model = piece?.model;
  if (model?.parent && typeof model.getWorldPosition === "function" &&
      board?.group && board?.THREE?.Vector3) {
    model.updateWorldMatrix(true, false);
    board.group.updateWorldMatrix(true, false);
    const world = model.getWorldPosition(new board.THREE.Vector3());
    const local = board.group.worldToLocal(world);
    const column = Math.round(local.x / board.tileSize + (board.columns - 1) / 2);
    const row = Math.round(local.z / board.tileSize + (board.rows - 1) / 2);
    if (column >= 0 && column < board.columns && row >= 0 && row < board.rows) {
      return { column, row };
    }
  }

  const coordinate = piece?.coordinate ?? model?.userData?.coordinate;
  const file = FILES.indexOf(String(coordinate ?? "")[0]);
  const rank = Number(String(coordinate ?? "").slice(1));
  if (file < 0 || !Number.isInteger(rank)) return null;
  const row = board.rows - rank;
  return row >= 0 && row < board.rows ? { column: file, row } : null;
}

export function createStationaryPieceTaunts({ board, getPlayerModel, speechBubbles, random = Math.random, playVoice = null } = {}) {
  if (board?.mapData?.mapId !== "the-gloomy-fog-act-2" || !Array.isArray(board.pieces) ||
      typeof getPlayerModel !== "function" || !speechBubbles) {
    throw new TypeError("O sistema de provocações exige o mapa do Ato 2, o jogador e os balões de fala.");
  }
  const system = {
    board, getPlayerModel, speechBubbles, random,
    playVoice: typeof playVoice === "function" ? playVoice : null,
    elapsed: new Map(), hideTimers: new Map(), active: new Set(), status: "active",
  };
  for (const coordinate of Object.keys(TAUNTS)) system.elapsed.set(coordinate, 0);
  systems.add(system);
  return system;
}

export function updateStationaryPieceTaunts(system, deltaTime, { paused = false } = {}) {
  if (!system || !systems.has(system) || system.status !== "active" || paused) return 0;
  if (!Number.isFinite(deltaTime) || deltaTime < 0) throw new RangeError("deltaTime precisa ser positivo ou zero.");
  const playerSquare = getPlayerSquare(system);
  if (!playerSquare) return 0;
  let shown = 0;
  for (const [coordinate, data] of Object.entries(TAUNTS)) {
    const piece = system.board.pieces.find((entry) => entry.coordinate === coordinate);
    const model = piece?.model;
    if (!model?.parent || model.visible === false || model.userData?.recruited ||
        model.userData?.defeated || model.userData?.checkmated) continue;
    const pieceSquare = getPieceSquare(piece, system.board);
    if (!pieceSquare) continue;
    const distance = Math.max(
      Math.abs(playerSquare.column - pieceSquare.column),
      Math.abs(playerSquare.row - pieceSquare.row)
    );
    // As provocações só podem acontecer quando o jogador está a até duas casas.
    if (distance > 2) continue;
    const elapsed = (system.elapsed.get(coordinate) ?? 0) + deltaTime;
    if (elapsed < 3) {
      system.elapsed.set(coordinate, elapsed);
      continue;
    }
    system.elapsed.set(coordinate, elapsed % 3);
    if (system.active.has(coordinate) || system.random() >= 0.1) continue;
    const id = `act-two-taunt-${coordinate}`;
    system.active.add(coordinate);
    showWorldSpeechBubble(system.speechBubbles, {
      id, speaker: data.speaker, text: data.text, object: model,
      animationDurationMs: 1700, typingIntervalMs: 24, dismissible: false,
      onCharacter: (character) => system.playVoice?.(character, data.speaker),
    });
    const timer = globalThis.setTimeout(() => {
      system.hideTimers.delete(coordinate);
      if (system.status !== "active") return;
      hideWorldSpeechBubble(system.speechBubbles, id);
      system.active.delete(coordinate);
    }, 3900);
    system.hideTimers.set(coordinate, timer);
    shown += 1;
  }
  return shown;
}

export function destroyStationaryPieceTaunts(system) {
  if (!system || !systems.has(system) || system.status !== "active") return false;
  system.status = "disposed";
  for (const [coordinate, timer] of system.hideTimers) {
    globalThis.clearTimeout(timer);
    hideWorldSpeechBubble(system.speechBubbles, `act-two-taunt-${coordinate}`);
  }
  system.hideTimers.clear();
  system.active.clear();
  systems.delete(system);
  return true;
}
