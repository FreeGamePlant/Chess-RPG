// Renderização e interação por clique da arena 5x5 do Peão Preto.

import { createCharacterModel } from "../characters/characters.js";

const FILES = "abcde";
const TILE_SIZE = 2;

function squareToWorld(square) {
  const file = FILES.indexOf(square[0]);
  const rank = Number(square[1]) - 1;
  return {
    x: (file - 2) * TILE_SIZE,
    z: (2 - rank) * TILE_SIZE,
  };
}

function addArenaStyles() {
  if (document.getElementById("black-pawn-arena-styles")) return;
  const style = document.createElement("style");
  style.id = "black-pawn-arena-styles";
  style.textContent = `
    .black-pawn-arena-hud{position:fixed;inset:16px 16px auto;z-index:25;display:flex;justify-content:space-between;align-items:flex-start;gap:12px;pointer-events:none;color:#fff2d2;font:10px/1.8 "Press Start 2P","Courier New",monospace;text-shadow:2px 2px #090c13}
    .black-pawn-arena-hud__panel{padding:12px 14px;border:3px solid #d9b86c;background:rgba(12,13,18,.92);box-shadow:4px 4px #090c13}
    .black-pawn-arena-hud__tips{pointer-events:auto;border:3px solid #f0d69c;background:#9b7137;color:#fff8e9;padding:12px 16px;font:inherit;cursor:pointer;box-shadow:4px 4px #090c13}
    .black-pawn-arena-hud__tips:hover{background:#b58b4c}
    .black-pawn-arena-help{position:fixed;z-index:26;inset:0;display:grid;place-items:center;padding:20px;background:rgba(0,0,0,.72)}
    .black-pawn-arena-help[hidden]{display:none}
    .black-pawn-arena-help__box{width:min(560px,100%);padding:24px;border:4px solid #d9b86c;background:#171d2a;box-shadow:0 0 0 5px #090c13;color:#f4f1e9;font:10px/2 "Press Start 2P","Courier New",monospace}
    .black-pawn-arena-help__box h2{font-size:14px;color:#f4d995}
    .black-pawn-arena-help__box button{display:block;margin:18px 0 0 auto;padding:10px 16px;border:3px solid #f0d69c;background:#9b7137;color:white;font:inherit;cursor:pointer}
    .black-pawn-arena-hud__status{margin-top:6px;color:#f4d995}
  `;
  document.head.appendChild(style);
}

function makeMaterial(THREE, color, extra = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: 0.88,
    metalness: 0,
    ...extra,
  });
}

export function createBlackPawnArenaView(THREE, {
  scene,
  camera,
  renderer,
  viewport,
  onMove,
  getBattle,
  getLegalMoves,
}) {
  if (!THREE?.Group || !scene || !camera || !renderer || !viewport) {
    throw new TypeError("A arena precisa de Three.js, cena, câmera, renderer e viewport.");
  }
  if (typeof onMove !== "function" || typeof getBattle !== "function" || typeof getLegalMoves !== "function") {
    throw new TypeError("Callbacks da arena inválidos.");
  }

  addArenaStyles();

  const group = new THREE.Group();
  group.name = "BlackPawnArena5x5";
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(200, 200),
    new THREE.MeshBasicMaterial({ color: 0x000000 })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.24;
  floor.name = "BlackPawnVoidFloor";
  group.add(floor);

  const tiles = new Map();
  const tileMaterials = new Map();
  const pieceModels = new Map();
  const baseColors = [0x3b3030, 0x171719];

  for (let rank = 5; rank >= 1; rank -= 1) {
    for (let file = 0; file < 5; file += 1) {
      const square = FILES[file] + rank;
      const { x, z } = squareToWorld(square);
      const material = makeMaterial(THREE, baseColors[(file + rank) % 2]);
      const tile = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.22, 1.96), material);
      tile.position.set(x, -0.11, z);
      tile.receiveShadow = true;
      tile.name = "BlackPawnArenaTile";
      tile.userData.arenaSquare = square;
      group.add(tile);
      tiles.set(square, tile);
      tileMaterials.set(square, material);
    }
  }

  const frame = new THREE.Mesh(
    new THREE.BoxGeometry(10.25, 0.28, 10.25),
    makeMaterial(THREE, 0x5b4328)
  );
  frame.position.y = -0.29;
  frame.name = "BlackPawnArenaFrame";
  group.add(frame);
  // As casas ficam acima da moldura para manter as bordas visíveis.
  for (const tile of tiles.values()) tile.position.y = -0.08;

  const ambient = new THREE.AmbientLight(0xffe8bf, 0.72);
  ambient.name = "BlackPawnArenaAmbient";
  group.add(ambient);
  const overhead = new THREE.PointLight(0xffd36a, 115, 55, 1.8);
  overhead.position.set(0, 12, 0);
  overhead.castShadow = true;
  overhead.shadow.mapSize.set(1024, 1024);
  overhead.shadow.bias = -0.0002;
  overhead.name = "BlackPawnArenaOverheadLight";
  group.add(overhead);

  const battleCharacters = [
    { id: "joker-pawn-battle", characterId: "joker-pawn", baseColor: 0x3f9b70 },
    { id: "makemake-battle", characterId: "makemake", baseColor: 0x8e3434 },
    { id: "black-pawn-r14", characterId: "pawn", baseColor: 0x202020, primaryColor: 0x181818, accentColor: 0x050505 },
  ];

  for (const entry of battleCharacters) {
    const model = createCharacterModel(THREE, entry.characterId, "battle", {
      baseColor: entry.baseColor,
      primaryColor: entry.primaryColor,
      accentColor: entry.accentColor,
      scale: 0.9,
    });
    model.name = entry.id;
    model.userData.battlePieceId = entry.id;
    model.traverse((child) => {
      child.castShadow = true;
      child.receiveShadow = true;
    });
    group.add(model);
    pieceModels.set(entry.id, model);
  }

  scene.add(group);

  const hud = document.createElement("section");
  hud.className = "black-pawn-arena-hud";
  hud.innerHTML = `
    <div class="black-pawn-arena-hud__panel">
      <div>CONFRONTO: PEÃO PRETO</div>
      <div class="black-pawn-arena-hud__timer" data-timer>03:00</div>
      <div class="black-pawn-arena-hud__status" data-status>Turno: Joker Pawn / Makemake</div>
    </div>
    <button class="black-pawn-arena-hud__tips" type="button">DICAS</button>
  `;
  const help = document.createElement("div");
  help.className = "black-pawn-arena-help";
  help.hidden = true;
  help.innerHTML = `
    <div class="black-pawn-arena-help__box" role="dialog" aria-modal="true" aria-label="Dicas da batalha">
      <h2>COMO VENCER</h2>
      <p>1. Elimine o Peão Preto: capture a peça dele para vencer.</p>
      <p>2. Xeque-mate: deixe o Peão Preto sem movimentos legais enquanto ele estiver sob ameaça.</p>
      <p>Você tem 3 minutos. Se o tempo acabar, a batalha termina em empate.</p>
      <button type="button">ENTENDI</button>
    </div>
  `;
  viewport.append(hud, help);
  const timerLabel = hud.querySelector("[data-timer]");
  const statusLabel = hud.querySelector("[data-status]");
  const tipsButton = hud.querySelector("button");
  const closeHelp = help.querySelector("button");
  const openTips = () => { help.hidden = false; };
  const closeTips = () => { help.hidden = true; };
  tipsButton.addEventListener("click", openTips);
  closeHelp.addEventListener("click", closeTips);

  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let selectedPieceId = null;
  let legalSquares = [];

  function paintSelection() {
    for (const [square, material] of tileMaterials) {
      const selected = square === pieceModels.get(selectedPieceId)?.userData.square;
      const legal = legalSquares.includes(square);
      material.color.setHex(selected ? 0xd5a84f : legal ? 0x6d8d58 : baseColors[(FILES.indexOf(square[0]) + Number(square[1])) % 2]);
    }
  }

  function update(battle, timerSnapshot = null) {
    if (!battle) return;
    for (const piece of battle.pieces) {
      const model = pieceModels.get(piece.id);
      if (!model) continue;
      model.visible = piece.status === "active";
      if (piece.status !== "active") continue;
      const { x, z } = squareToWorld(piece.position);
      model.position.set(x, 0, z);
      model.userData.square = piece.position;
      model.userData.pieceColor = piece.color;
    }
    timerLabel.textContent = timerSnapshot?.formatted ?? "03:00";
    statusLabel.textContent = battle.turn === "white" ? "Turno: Joker Pawn / Makemake" : "Turno: Peão Preto";
    paintSelection();
  }

  function findBattlePiece(object) {
    let current = object;
    while (current && current !== group) {
      if (current.userData?.battlePieceId) return current;
      current = current.parent;
    }
    return null;
  }

  function handlePointerDown(event) {
    if (help.hidden === false) return;
    const battle = getBattle();
    if (!battle || battle.status !== "active" || battle.turn !== "white") return;
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    const intersections = raycaster.intersectObject(group, true);
    if (!intersections.length) return;

    const hit = intersections[0].object;
    const hitPiece = findBattlePiece(hit);
    const destination = hitPiece?.userData.square ?? hit.userData.arenaSquare ?? null;

    if (selectedPieceId && destination && legalSquares.includes(destination)) {
      const movingId = selectedPieceId;
      selectedPieceId = null;
      legalSquares = [];
      paintSelection();
      onMove(movingId, destination);
      return;
    }

    if (hitPiece?.userData.pieceColor === "white") {
      selectedPieceId = hitPiece.userData.battlePieceId;
      legalSquares = getLegalMoves(battle, selectedPieceId);
      paintSelection();
      return;
    }

    selectedPieceId = null;
    legalSquares = [];
    paintSelection();
  }

  renderer.domElement.addEventListener("pointerdown", handlePointerDown);

  function destroy() {
    renderer.domElement.removeEventListener("pointerdown", handlePointerDown);
    tipsButton.removeEventListener("click", openTips);
    closeHelp.removeEventListener("click", closeTips);
    hud.remove();
    help.remove();
    scene.remove(group);
    group.traverse((object) => {
      object.geometry?.dispose?.();
      if (Array.isArray(object.material)) object.material.forEach((material) => material.dispose?.());
      else object.material?.dispose?.();
    });
  }

  return {
    group,
    update,
    destroy,
    clearSelection() {
      selectedPieceId = null;
      legalSquares = [];
      paintSelection();
    },
  };
}
