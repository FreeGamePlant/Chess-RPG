/**
 * Chess RPG — Interações com peças por clique.
 * Raycaster não limita a interação pela distância do personagem: o jogador
 * pode clicar em qualquer peça visível e receber uma reação contextual.
 */

const systems = new WeakSet();
const blackRookDialogueHistory = new WeakMap();

const BLACK_ROOK_A_LINES = Object.freeze([
  "Olá, saiam daqui",
  "Hm, o seu bando não me bota medo ainda",
  "Eu não saio daqui nem que a vaca tussa",
  "Sair? não, não mesmo, esse é o meu dever, ficar aqui",
  "A única coisa que tenho medo é de cavalos, e não de um mágico e um bobo da corte",
]);

function getBlackRookAReaction(entity) {
  const history = blackRookDialogueHistory.get(entity) ?? [];
  const available = BLACK_ROOK_A_LINES.filter((line) => !history.slice(-3).includes(line));
  const choices = available.length ? available : BLACK_ROOK_A_LINES;
  const line = choices[Math.floor(Math.random() * choices.length)];
  blackRookDialogueHistory.set(entity, [...history, line].slice(-3));
  return line;
}

function assertSystem(system) {
  if (!system || !systems.has(system) || system.status !== "active") {
    throw new TypeError("Sistema de interações inválido ou encerrado.");
  }
}

function getInteractableObject(object) {
  let current = object;
  while (current) {
    // Peças recrutadas deixam de ser NPCs clicáveis. A verificação precede
    // pieceId porque ele continua existindo para raycasting e identificação.
    if (current.userData?.recruited === true ||
        current.userData?.allegiance === "player") return null;
    if (current.userData?.interactable || current.userData?.pieceId) return current;
    current = current.parent;
  }
  return null;
}

export function getInteractionContext(player, target, tileSize = 2) {
  const distance = player.position.distanceTo(target.position);
  const relative = target.position.clone().sub(player.position);
  const playerForward = new player.position.constructor(0, 0, -1);
  playerForward.applyQuaternion(player.quaternion);
  let side = "perto";
  if (distance > tileSize * 4) side = "longe";
  else if (distance > tileSize * 1.5) side = "distancia-media";

  let direction = "ao-lado";
  if (Math.abs(relative.x) > Math.abs(relative.z)) {
    direction = relative.x > 0 ? "direita" : "esquerda";
  } else {
    direction = relative.z > 0 ? "frente" : "atras";
  }
  const dot = relative.normalize().dot(playerForward.normalize());
  direction = dot > 0.45 ? "frente" : dot < -0.45 ? "atras" : direction;
  return { distance, distanceBand: side, relativeDirection: direction };
}

export function resolveWorldPieceReaction(entity, context) {
  // Aliados não são NPCs interagíveis. Retorna null para impedir falas padrão
  // de peões, bispos ou qualquer outro tipo após o recrutamento.
  if (entity.userData?.recruited === true || entity.userData?.allegiance === "player") {
    return null;
  }
  const id = String(entity.userData?.pieceId ?? entity.userData?.characterId ?? "");
  const { distanceBand, relativeDirection } = context;

  if (id.includes("makemake")) {
    if (distanceBand === "longe") {
      return "Está tentando conversar comigo daí? Chegue um pouco mais perto, embora eu esteja ouvindo.";
    }
    if (relativeDirection === "atras") {
      return "Não precisa falar pelas minhas costas. Eu sei que está aí.";
    }
    if (distanceBand === "distancia-media") {
      return "Você finalmente resolveu prestar atenção ao caminho? Continue andando.";
    }
    return "O que foi agora? Espero que seja importante. Estou acompanhando seus passos.";
  }

  if (id.includes("joker-pawn")) {
    return distanceBand === "longe"
      ? "EIIII! Você me chamou daí? Que legal!"
      : "Opa! Vamos explorar mais um pouquinho?";
  }

  const type = entity.userData?.pieceType;
  if (type === "R" && entity.userData?.color === "black" &&
      (entity.userData?.pieceId === "map-piece-~7" || entity.userData?.coordinate === "~7")) {
    return getBlackRookAReaction(entity);
  }
  if (type === "P" || id.includes("pawn")) {
    return distanceBand === "longe"
      ? "Ei! Não consigo conversar direito daqui!"
      : "Olá, viajante! Estou de guarda por aqui.";
  }
  return "A peça observa você em silêncio.";
}

export function createWorldInteractionSystem({ THREE, element, camera, player, getInteractables, onInteract, tileSize = 2 }) {
  if (!THREE?.Raycaster || !THREE?.Vector2 || !element?.addEventListener || !camera || !player?.position || typeof getInteractables !== "function" || typeof onInteract !== "function") {
    throw new TypeError("Configuração inválida do sistema de interações.");
  }
  const system = {
    THREE, element, camera, player, getInteractables, onInteract, tileSize,
    raycaster: new THREE.Raycaster(), pointer: new THREE.Vector2(),
    status: "active",
  };

  function handlePointerMove(event) {
    const rect = element.getBoundingClientRect();
    system.pointer.set(
      ((event.clientX - rect.left) / rect.width) * 2 - 1,
      -((event.clientY - rect.top) / rect.height) * 2 + 1
    );
    system.raycaster.setFromCamera(system.pointer, camera);
    const hits = system.raycaster.intersectObjects(getInteractables(), true);
    const target = hits.map((hit) => getInteractableObject(hit.object)).find(Boolean);
    element.style.cursor = target ? "pointer" : "";
  }

  function handleClick(event) {
    if (event.button !== 0) return;
    const rect = element.getBoundingClientRect();
    system.pointer.set(
      ((event.clientX - rect.left) / rect.width) * 2 - 1,
      -((event.clientY - rect.top) / rect.height) * 2 + 1
    );
    system.raycaster.setFromCamera(system.pointer, camera);
    const hits = system.raycaster.intersectObjects(getInteractables(), true);
    const target = hits.map((hit) => getInteractableObject(hit.object)).find(Boolean);
    if (!target) return;
    const actor = system.player;
    const context = getInteractionContext(actor, target, tileSize);
    onInteract({ target, context, actor, text: resolveWorldPieceReaction(target, context) });
  }

  element.addEventListener("pointermove", handlePointerMove);
  element.addEventListener("click", handleClick);
  system.dispose = () => {
    element.removeEventListener("pointermove", handlePointerMove);
    element.removeEventListener("click", handleClick);
    element.style.cursor = "";
  };
  systems.add(system);
  return system;
}

export function destroyWorldInteractionSystem(system) {
  assertSystem(system);
  system.dispose();
  system.status = "disposed";
  systems.delete(system);
  return true;
}
