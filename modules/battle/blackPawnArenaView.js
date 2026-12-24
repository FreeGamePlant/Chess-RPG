// Renderização e interação por clique das arenas de batalha configuráveis.

import { createCharacterModel } from "../characters/characters.js?v=battleScale02";
import { createStandardChessPieceModel } from "../characters/standardChessPiece.js?v=rookCrownPlacement01";


const FILES = "abcde";
const TILE_SIZE = 2;

function squareToWorld(square, files = FILES, ranks = "12345") {
  const file = files.indexOf(square[0]);
  const rank = ranks.indexOf(String(square).slice(1));
  return {
    x: (file - (files.length - 1) / 2) * TILE_SIZE,
    z: ((ranks.length - 1) / 2 - rank) * TILE_SIZE,
  };
}

// Gera uma casa intermediária por vez para peças que se deslocam saltando.
// Cavalo e torre recebem tratamento próprio no controlador da animação.
function getSquareBySquareWaypoints(THREE, fromSquare, toSquare, files, ranks) {
  const fromFile = files.indexOf(String(fromSquare).charAt(0));
  const toFile = files.indexOf(String(toSquare).charAt(0));
  const fromRank = ranks.indexOf(String(fromSquare).slice(1));
  const toRank = ranks.indexOf(String(toSquare).slice(1));
  if ([fromFile, toFile, fromRank, toRank].some((value) => value < 0)) {
    const destination = squareToWorld(toSquare, files, ranks);
    return [new THREE.Vector3(destination.x, 0, destination.z)];
  }

  const deltaFile = toFile - fromFile;
  const deltaRank = toRank - fromRank;
  const steps = Math.max(Math.abs(deltaFile), Math.abs(deltaRank));
  if (steps <= 1) {
    const destination = squareToWorld(toSquare, files, ranks);
    return [new THREE.Vector3(destination.x, 0, destination.z)];
  }

  const stepFile = Math.sign(deltaFile);
  const stepRank = Math.sign(deltaRank);
  const waypoints = [];
  for (let step = 1; step <= steps; step += 1) {
    const file = files[fromFile + stepFile * step];
    const rank = ranks[fromRank + stepRank * step];
    if (file === undefined || rank === undefined) {
      const destination = squareToWorld(toSquare, files, ranks);
      return [new THREE.Vector3(destination.x, 0, destination.z)];
    }
    const position = squareToWorld(file + rank, files, ranks);
    waypoints.push(new THREE.Vector3(position.x, 0, position.z));
  }
  return waypoints;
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
    .black-pawn-arena-progress{width:min(340px,48vw);margin-top:10px}
    .black-pawn-arena-progress__label{display:flex;justify-content:space-between;gap:12px;margin-bottom:5px;color:#f4d995;font-size:8px}
    .black-pawn-arena-progress__track{height:13px;padding:2px;border:2px solid #d9b86c;background:#090c13;box-shadow:2px 2px #000}
    .black-pawn-arena-progress__fill{height:100%;width:0;background:linear-gradient(90deg,#8b4dce,#e7c46f);transition:width .28s ease}
    .battle-piece-warning-layer{position:fixed;inset:0;z-index:28;pointer-events:none;overflow:hidden}
    .makemake-ability-bar[hidden],.makemake-ability-status[hidden]{display:none!important}
    .makemake-ability-bar{position:fixed;right:18px;bottom:18px;z-index:29;width:214px;height:270px;pointer-events:auto;perspective:1000px}
    .makemake-deck{position:relative;width:100%;height:100%;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;gap:8px}
    .makemake-deck__stack{position:relative;width:158px;height:205px;perspective:900px;transform-style:preserve-3d}
    .makemake-deck__card{position:absolute;inset:0;width:100%;height:100%;display:flex;flex-direction:column;align-items:center;justify-content:space-between;padding:13px 10px 12px;border:3px solid #d8bd83;border-radius:12px;background:linear-gradient(145deg,#302044 0%,#171321 58%,#100e18 100%);color:#fff2d2;box-shadow:0 9px 18px #000b, inset 0 0 0 2px #6d4c89;font:8px/1.5 "Press Start 2P","Courier New",monospace;cursor:pointer;transform-style:preserve-3d;backface-visibility:hidden;transition:transform .22s ease,filter .22s ease,box-shadow .22s ease}
    .makemake-deck__card::before{content:"";position:absolute;inset:7px;border:1px solid #bda0df;border-radius:7px;pointer-events:none;opacity:.75}
    .makemake-deck__card[aria-pressed=true]{border-color:#f7dc8d;box-shadow:0 0 22px #b58bff,0 9px 18px #000b,inset 0 0 0 2px #f4d995}
    .makemake-deck__card:disabled{filter:grayscale(.7) brightness(.62);cursor:not-allowed}
    .makemake-deck__card-art{display:grid;place-items:center;flex:1;width:100%;font:64px/1.1 sans-serif;text-shadow:0 4px 0 #0008,0 0 18px #b88cff}
    .makemake-deck__card-label{position:relative;z-index:1;width:100%;padding-top:9px;border-top:1px solid #bda0df;text-align:center;color:#fff0c9;font-size:8px;line-height:1.6}
    .makemake-deck__card-cost{color:#d6baff;font:8px/1.4 "Press Start 2P","Courier New",monospace}
    .makemake-deck__controls{display:flex;align-items:center;justify-content:center;gap:16px;width:100%}
    .makemake-deck__arrow{width:34px;height:28px;border:2px solid #c8a7ef;border-radius:6px;background:#21182f;color:#fff1d2;font:18px/1 sans-serif;cursor:pointer;box-shadow:0 3px 0 #090710}
    .makemake-deck__arrow:hover{background:#523a70}
    .makemake-deck__counter{min-width:42px;text-align:center;color:#e5d5ff;font:8px/1.4 "Press Start 2P","Courier New",monospace}
    .makemake-ability-status{position:fixed;right:22px;bottom:294px;z-index:29;width:205px;padding:7px 9px;background:rgba(12,13,18,.92);border:1px solid #9b75e8;color:#e5d5ff;font:8px/1.5 "Press Start 2P","Courier New",monospace;pointer-events:none;text-align:center}
    @media(max-width:600px){.makemake-ability-bar{right:7px;bottom:8px;transform:scale(.82);transform-origin:bottom right}.makemake-ability-status{right:10px;bottom:238px;width:175px}}

    .black-pawn-victory-banner{position:fixed;left:50%;top:14%;transform:translateX(-50%);z-index:40;width:min(900px,92vw);padding:18px 24px;border:4px solid #f0d69c;background:rgba(12,13,18,.96);box-shadow:0 0 0 5px #090c13,0 10px 32px #000b;color:#fff2d2;text-align:center;white-space:pre-line;font:clamp(10px,1.5vw,16px)/1.8 "Press Start 2P","Courier New",monospace;text-shadow:2px 2px #090c13;pointer-events:none;animation:victory-banner-in .35s ease-out both}\n    @keyframes victory-banner-in{from{opacity:0;translate:0 -14px}to{opacity:1;translate:0 0}}\n    .black-pawn-defeat-overlay{position:fixed;inset:0;z-index:60;display:grid;place-items:center;padding:20px;background:radial-gradient(ellipse at center,rgba(30,8,12,.78),rgba(0,0,0,.94));animation:defeat-overlay-in .55s ease-out both}
    .black-pawn-defeat-overlay__panel{width:min(760px,94vw);padding:clamp(20px,4vw,38px);border:5px ridge #b98b56;background:linear-gradient(145deg,#261b1a,#100e12 72%);box-shadow:0 0 0 5px #09070a,0 18px 55px #000;color:#f4e6d0;text-align:center;font:clamp(10px,1.45vw,15px)/1.9 Georgia,serif;animation:defeat-panel-in .7s cubic-bezier(.16,.8,.2,1) both}
    .black-pawn-defeat-overlay__title{margin:0 0 18px;color:#d9a18e;font:bold clamp(20px,4vw,34px)/1.2 Georgia,serif;letter-spacing:.08em;text-shadow:0 3px 0 #3a1717,0 0 20px #a22}
    .black-pawn-defeat-overlay__actions{display:flex;justify-content:center;flex-wrap:wrap;gap:12px;margin-top:24px}
    .black-pawn-defeat-overlay__actions button{min-width:190px;min-height:48px;padding:10px 16px;border:3px ridge #c39a65;background:linear-gradient(#75502f,#382416);color:#fff0d2;font:bold 13px Georgia,serif;cursor:pointer;box-shadow:0 4px 0 #09070a}
    .black-pawn-defeat-overlay__actions button:hover{filter:brightness(1.2);transform:translateY(-1px)}
    .black-pawn-timeout-overlay{position:fixed;inset:0;z-index:60;display:grid;place-items:center;padding:20px;background:radial-gradient(ellipse at center,rgba(66,43,10,.78),rgba(5,7,12,.96));animation:defeat-overlay-in .55s ease-out both}
    .black-pawn-timeout-overlay__panel{width:min(760px,94vw);padding:clamp(20px,4vw,38px);border:5px ridge #d8b45e;background:linear-gradient(145deg,#302719,#11131a 72%);box-shadow:0 0 0 5px #09070a,0 18px 55px #000;color:#fff0cc;text-align:center;font:clamp(10px,1.45vw,15px)/1.9 Georgia,serif;animation:defeat-panel-in .7s cubic-bezier(.16,.8,.2,1) both}
    .black-pawn-timeout-overlay__title{margin:0 0 18px;color:#f2ca72;font:bold clamp(20px,4vw,34px)/1.2 Georgia,serif;letter-spacing:.08em;text-shadow:0 3px 0 #493414,0 0 20px #b8862e}
    .black-pawn-timeout-overlay__actions{display:flex;justify-content:center;flex-wrap:wrap;gap:12px;margin-top:24px}
    .black-pawn-timeout-overlay__actions button{min-width:190px;min-height:48px;padding:10px 16px;border:3px ridge #dfc17a;background:linear-gradient(#85602e,#463016);color:#fff4d6;font:bold 13px Georgia,serif;cursor:pointer;box-shadow:0 4px 0 #09070a}
    .black-pawn-timeout-overlay__actions button:hover{filter:brightness(1.2);transform:translateY(-1px)}
    @keyframes defeat-overlay-in{from{opacity:0}to{opacity:1}}
    @keyframes defeat-panel-in{from{opacity:0;transform:translateY(36px) scale(.92)}to{opacity:1;transform:translateY(0) scale(1)}}
    .black-pawn-round-banner{position:fixed;inset:0;z-index:55;display:grid;place-items:center;padding:20px;background:rgba(0,0,0,.72);animation:defeat-overlay-in .3s ease-out both}
    .black-pawn-round-banner__panel{width:min(760px,94vw);padding:26px;border:4px ridge #d9b86c;background:linear-gradient(145deg,#252018,#100f12);box-shadow:0 0 0 5px #090c13,0 14px 42px #000b;color:#fff2d2;text-align:center;font:clamp(12px,1.8vw,18px)/1.8 Georgia,serif;animation:defeat-panel-in .45s ease-out both}
    .black-pawn-round-banner__count{display:block;margin-top:16px;color:#f2cc78;font:bold clamp(34px,7vw,58px)/1 Georgia,serif;text-shadow:0 3px 0 #4a2d13}
    .black-pawn-victory-banner{position:fixed;left:50%;top:14%;transform:translateX(-50%);z-index:40;width:min(900px,92vw);padding:18px 24px;border:4px solid #f0d69c;background:rgba(12,13,18,.96);box-shadow:0 0 0 5px #090c13,0 10px 32px #000b;color:#fff2d2;text-align:center;font:clamp(10px,1.5vw,16px)/1.8 "Press Start 2P","Courier New",monospace;text-shadow:2px 2px #090c13;pointer-events:none;animation:victory-banner-in .35s ease-out both}
    @keyframes victory-banner-in{from{opacity:0;translate:0 -14px}to{opacity:1;translate:0 0}}
    .battle-piece-warning{position:absolute;transform:translate(-50%,-100%);font:30px/1 sans-serif;filter:drop-shadow(2px 3px 2px #08090d);animation:battle-warning-float 0.42s ease-out both,battle-warning-sway 0.78s ease-in-out 0.42s infinite alternate;white-space:nowrap}
    @keyframes battle-warning-float{from{opacity:0;translate:0 12px;scale:.7}to{opacity:1;translate:0 0;scale:1}}
    @keyframes battle-warning-sway{from{margin-left:-4px}to{margin-left:4px}}

    @media (max-width:600px), (pointer:coarse) {
      .black-pawn-arena-hud {
        inset: max(6px, env(safe-area-inset-top)) max(6px, env(safe-area-inset-right)) auto max(6px, env(safe-area-inset-left));
        flex-wrap: wrap;
        align-items: flex-start;
        justify-content: space-between;
        gap: 6px;
        font-size: clamp(6px, 1.65vw, 8px);
        line-height: 1.55;
      }
      .black-pawn-arena-hud__panel {
        max-width: calc(50vw - 12px);
        padding: 6px 8px;
        overflow-wrap: anywhere;
      }
      .black-pawn-arena-hud__tips {
        min-height: 42px;
        padding: 7px 9px;
        font-size: inherit;
        line-height: 1.5;
      }
      .black-pawn-arena-help {
        padding: max(8px, env(safe-area-inset-top)) max(8px, env(safe-area-inset-right))
          max(8px, env(safe-area-inset-bottom)) max(8px, env(safe-area-inset-left));
        overflow-y: auto;
        overscroll-behavior: contain;
      }
      .black-pawn-arena-help__box {
        width: 100%;
        max-height: 92dvh;
        overflow-y: auto;
        padding: 14px;
        font-size: clamp(7px, 1.9vw, 9px);
        line-height: 1.75;
      }
      .black-pawn-arena-help__box h2 {
        font-size: clamp(10px, 2.5vw, 13px);
        line-height: 1.6;
      }
      .black-pawn-arena-help__box button {
        min-height: 44px;
        max-width: 100%;
        padding: 10px 12px;
        font-size: inherit;
      }
      .makemake-ability-bar {
        right: max(5px, env(safe-area-inset-right));
        bottom: max(6px, env(safe-area-inset-bottom));
        transform: scale(.68);
        transform-origin: bottom right;
      }
      .makemake-ability-status {
        right: max(7px, env(safe-area-inset-right));
        bottom: max(190px, calc(env(safe-area-inset-bottom) + 185px));
        width: min(175px, 42vw);
        font-size: 7px;
        line-height: 1.5;
      }
      .black-pawn-victory-banner {
        top: max(62px, env(safe-area-inset-top));
        width: calc(100vw - 18px);
        max-height: 28dvh;
        overflow-y: auto;
        padding: 9px 11px;
        font-size: clamp(7px, 1.9vw, 10px);
        line-height: 1.7;
      }
      .black-pawn-round-banner,
      .black-pawn-defeat-overlay,
      .black-pawn-timeout-overlay {
        padding: max(8px, env(safe-area-inset-top)) max(8px, env(safe-area-inset-right))
          max(8px, env(safe-area-inset-bottom)) max(8px, env(safe-area-inset-left));
        overflow-y: auto;
        overscroll-behavior: contain;
      }
      .black-pawn-round-banner__panel,
      .black-pawn-defeat-overlay__panel,
      .black-pawn-timeout-overlay__panel {
        width: 100%;
        max-height: 92dvh;
        overflow-y: auto;
        padding: 14px;
        font-size: clamp(9px, 2.3vw, 13px);
        line-height: 1.65;
      }
      .black-pawn-round-banner__count {
        margin-top: 8px;
        font-size: clamp(28px, 8vw, 46px);
      }
      .black-pawn-defeat-overlay__actions,
      .black-pawn-timeout-overlay__actions {
        gap: 8px;
        margin-top: 14px;
      }
      .black-pawn-defeat-overlay__actions button,
      .black-pawn-timeout-overlay__actions button {
        width: 100%;
        min-width: 0;
        min-height: 46px;
        font-size: 12px;
      }
    }

    @media (orientation:landscape) and (max-height:520px) and (pointer:coarse) {
      .black-pawn-arena-hud { gap: 4px; }
      .black-pawn-arena-hud__panel { max-width: 43vw; padding: 5px 7px; }
      .makemake-ability-bar { transform: scale(.54); }
      .makemake-ability-status { bottom: 158px; }
      .black-pawn-victory-banner { max-height: 24dvh; top: 54px; }
      .black-pawn-arena-help__box { max-height: 86dvh; }
    }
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

function createBattleChessPieceModel(THREE, type, options = {}) {
  // Todas as seis peças tradicionais reutilizam o mesmo modelo Staunton
  // criado para o World de exploração. A batalha não possui modelos próprios.
  const characterId = type === "knight" ? "horse" : type;
  const standardTypes = new Set(["pawn", "horse", "bishop", "rook", "queen", "king"]);
  if (standardTypes.has(characterId)) {
    return createStandardChessPieceModel(THREE, characterId, options);
  }

  // Apenas personagens especiais usam seu modelo canônico do World.
  return createCharacterModel(THREE, characterId, "world", options);
}

export function createBlackPawnArenaView(THREE, {
  scene,
  camera,
  renderer,
  viewport,
  onMove,
  onAudioEvent = () => {},
  onAbility = null,
  getBattle,
  getLegalMoves,
  onTipsDismiss = () => {},
  battleCharacters: configuredBattleCharacters = null,
  title = "CONFRONTO: PEÃO PRETO",
  enemyTurnLabel = "Peão Preto",
  tipsLines = null,
}) {
  if (!THREE?.Group || !scene || !camera || !renderer || !viewport) {
    throw new TypeError("A arena precisa de Three.js, cena, câmera, renderer e viewport.");
  }
  if (typeof onMove !== "function" || typeof getBattle !== "function" || typeof getLegalMoves !== "function") {
    throw new TypeError("Callbacks da arena inválidos.");
  }

  addArenaStyles();

  const initialBattle = getBattle();
  const arenaFiles = initialBattle?.board?.files ?? FILES;
  const arenaRanks = initialBattle?.board?.ranks ?? "12345";
  const boardWidth = arenaFiles.length * TILE_SIZE;
  const boardDepth = arenaRanks.length * TILE_SIZE;
  const group = new THREE.Group();
  group.name = `ChessBattleArena-${arenaFiles.length}x${arenaRanks.length}`;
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
  const illusionModels = new Map();
  const illusionMarkers = new Map();
  const barrierModels = new Map();
  const darkTentacleModels = new Map();
  let prisonMarker = null;
  const moveAnimations = new Map();
  const animationCallbacks = [];
  let pendingRoundPresentationCallback = null;
  let lastRenderedBattleRound = initialBattle?.metadata?.battleRound ?? 1;
  const baseColors = [0xf2f2ee, 0x17191d];
  const activeSquares = Array.isArray(initialBattle?.board?.activeSquares)
    ? new Set(initialBattle.board.activeSquares) : null;

  for (let rankIndex = arenaRanks.length - 1; rankIndex >= 0; rankIndex -= 1) {
    const rank = arenaRanks[rankIndex];
    for (let file = 0; file < arenaFiles.length; file += 1) {
      const square = arenaFiles[file] + rank;
      if (activeSquares && !activeSquares.has(square)) continue;
      const { x, z } = squareToWorld(square, arenaFiles, arenaRanks);
      const material = makeMaterial(THREE, baseColors[(file + rankIndex) % 2]);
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

  const blockedSquares = new Set((initialBattle?.board?.obstacles ?? [])
    .filter((obstacle) => obstacle.blocking !== false).map((obstacle) => obstacle.square));
  for (const obstacle of initialBattle?.board?.obstacles ?? []) {
    const tile = tiles.get(obstacle.square);
    if (tile) {
      tile.userData.blocked = obstacle.blocking !== false;
      tile.userData.mapCoordinate = obstacle.mapCoordinate;
      if (obstacle.blocking !== false) {
        tileMaterials.get(obstacle.square)?.color.setHex(obstacle.type === "lake" ? 0x174d68 : 0x6a4932);
      }
    }
    const position = squareToWorld(obstacle.square, arenaFiles, arenaRanks);
    const decoration = new THREE.Group();
    decoration.name = `ArenaObstacle-${obstacle.mapCoordinate}`;
    decoration.position.set(position.x, 0, position.z);
    decoration.userData = { blocked: obstacle.blocking !== false, arenaSquare: obstacle.square, mapCoordinate: obstacle.mapCoordinate, decorType: obstacle.type };
    if (obstacle.type === "house") {
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(1.34, 1.12, 1.24),
        makeMaterial(THREE, 0xb66a42)
      );
      body.position.y = 0.62;
      const roof = new THREE.Mesh(
        new THREE.ConeGeometry(1.0, 0.82, 4),
        makeMaterial(THREE, 0x633b32)
      );
      roof.rotation.y = Math.PI / 4;
      roof.position.y = 1.58;
      const door = new THREE.Mesh(
        new THREE.BoxGeometry(0.28, 0.58, 0.045),
        makeMaterial(THREE, 0x38251f)
      );
      door.position.set(0, 0.31, 0.64);
      decoration.add(body, roof, door);
    } else if (obstacle.type === "lake") {
      const water = new THREE.Mesh(
        new THREE.BoxGeometry(1.82, 0.09, 1.82),
        new THREE.MeshStandardMaterial({ color: 0x277da1, emissive: 0x0c3449, emissiveIntensity: 0.5, roughness: 0.28, metalness: 0.12 })
      );
      water.position.y = 0.03;
      const ripple = new THREE.Mesh(
        new THREE.TorusGeometry(0.48, 0.035, 6, 28),
        new THREE.MeshBasicMaterial({ color: 0x9adcf1, transparent: true, opacity: 0.7 })
      );
      ripple.rotation.x = Math.PI / 2;
      ripple.position.y = 0.1;
      decoration.add(water, ripple);
    } else if (obstacle.type === "lever") {
      const base = new THREE.Mesh(
        new THREE.CylinderGeometry(0.28, 0.34, 0.13, 8),
        makeMaterial(THREE, 0x74604a)
      );
      base.position.y = 0.07;
      const post = new THREE.Mesh(
        new THREE.CylinderGeometry(0.07, 0.09, 0.55, 7),
        makeMaterial(THREE, 0x4b4f55, { metalness: 0.65, roughness: 0.38 })
      );
      post.position.y = 0.38;
      const handle = new THREE.Mesh(
        new THREE.BoxGeometry(0.58, 0.09, 0.1),
        makeMaterial(THREE, 0xb58b4c, { metalness: 0.55 })
      );
      handle.position.set(0.2, 0.67, 0);
      decoration.add(base, post, handle);
    } else if (obstacle.type === "gate" || obstacle.type === "gateOpen") {
      const iron = makeMaterial(THREE, 0x51545b, { metalness: 0.72, roughness: 0.32 });
      for (const x of [-0.72, 0.72]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.13, 1.75, 0.13), iron);
        post.position.set(x, 0.88, 0);
        decoration.add(post);
      }
      const bar = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.12, 0.12), iron);
      bar.position.y = obstacle.type === "gateOpen" ? 1.55 : 1.25;
      bar.rotation.z = obstacle.type === "gateOpen" ? -0.8 : 0;
      decoration.add(bar);
      if (obstacle.type !== "gateOpen") {
        for (const x of [-0.38, 0, 0.38]) {
          const vertical = new THREE.Mesh(new THREE.BoxGeometry(0.07, 1.05, 0.08), iron);
          vertical.position.set(x, 0.62, 0);
          decoration.add(vertical);
        }
      }
    } else if (obstacle.type === "lamp") {
      const pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.07, 0.11, 1.45, 7),
        makeMaterial(THREE, 0x51483b, { metalness: 0.45 })
      );
      pole.position.y = 0.72;
      const glow = new THREE.Mesh(
        new THREE.SphereGeometry(0.2, 10, 8),
        new THREE.MeshBasicMaterial({ color: 0xffd47a })
      );
      glow.position.y = 1.48;
      decoration.add(pole, glow);
    } else if (obstacle.type === "fog") {
      const fogMaterial = new THREE.MeshStandardMaterial({ color: 0xb9c6c7, transparent: true, opacity: 0.32, roughness: 1 });
      for (const [x, y, z, scale] of [[-0.35,0.35,0,0.48],[0.12,0.48,0.1,0.58],[0.42,0.3,-0.12,0.4]]) {
        const cloud = new THREE.Mesh(new THREE.SphereGeometry(scale, 9, 7), fogMaterial);
        cloud.position.set(x, y, z);
        decoration.add(cloud);
      }
    } else {
      const mountain = new THREE.Mesh(
        new THREE.ConeGeometry(0.86, 1.35, 5),
        makeMaterial(THREE, 0x78966f)
      );
      mountain.position.y = 0.66;
      const snow = new THREE.Mesh(
        new THREE.ConeGeometry(0.32, 0.48, 5),
        makeMaterial(THREE, 0xe8eadb)
      );
      snow.position.y = 1.13;
      decoration.add(mountain, snow);
    }
    decoration.traverse((child) => { child.castShadow = true; child.receiveShadow = true; });
    group.add(decoration);
  }

  const frame = new THREE.Mesh(
    new THREE.BoxGeometry(boardWidth + 0.25, 0.28, boardDepth + 0.25),
    makeMaterial(THREE, 0x303238)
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

  const battleCharacters = [...(configuredBattleCharacters ?? [
    { id: "joker-pawn-battle", characterId: "joker-pawn" },
    { id: "makemake-battle", characterId: "makemake" },
    { id: "black-pawn-r14", characterId: "pawn", primaryColor: 0x181818, accentColor: 0x050505 },
  ])];
  const configuredIds = new Set(battleCharacters.map((entry) => entry.id));
  for (const piece of initialBattle?.pieces ?? []) {
    if (configuredIds.has(piece.id) || !piece.attributes?.characterId) continue;
    battleCharacters.push({
      id: piece.id,
      characterId: piece.attributes.characterModelId ?? piece.attributes.characterId,
      useCharacterModel: true,
      primaryColor: piece.attributes.primaryColor,
      accentColor: piece.attributes.accentColor,
    });
    configuredIds.add(piece.id);
  }

  for (const entry of battleCharacters) {
    // As seis peças tradicionais sempre usam o modelo Staunton do World,
    // mesmo quando o registro lógico marca que possui um modelo de personagem.
    const isStandardChessPiece = [
      "pawn", "horse", "knight", "bishop", "rook", "queen", "king",
    ].includes(entry.characterId);
    // Personagens especiais/recrutados continuam usando seu modelo original do World.
    const isSpecialCharacter = !isStandardChessPiece && (
      entry.useCharacterModel === true ||
      ["joker-pawn", "makemake"].includes(entry.characterId)
    );
    const model = isSpecialCharacter
      ? createCharacterModel(THREE, entry.characterId, "world", {
          primaryColor: entry.primaryColor,
          accentColor: entry.accentColor,
        })
      : createBattleChessPieceModel(THREE, entry.characterId, {
          primaryColor: entry.primaryColor ?? 0xe8e1d1,
          accentColor: entry.accentColor ?? entry.primaryColor ?? 0xe8e1d1,
          scale: 1,
        });
    model.name = entry.id;
    model.userData.battlePieceId = entry.id;
    // Área invisível maior que o mesh visual para facilitar o clique/toque,
    // especialmente nos modelos especiais de Joker Pawn e Makemake.
    const hitArea = new THREE.Mesh(
      new THREE.CylinderGeometry(0.76, 0.76, 2.15, 12),
      new THREE.MeshBasicMaterial({
        transparent: true,
        opacity: 0,
        depthWrite: false,
        colorWrite: false,
        side: THREE.DoubleSide,
      })
    );
    hitArea.name = `BattlePieceHitArea-${entry.id}`;
    hitArea.position.y = 1.075;
    hitArea.userData.isBattlePieceHitArea = true;
    model.add(hitArea);
    model.traverse((child) => {
      if (child.userData?.isBattlePieceHitArea) {
        child.castShadow = false;
        child.receiveShadow = false;
        return;
      }
      child.castShadow = true;
      child.receiveShadow = true;
    });
    group.add(model);
    pieceModels.set(entry.id, model);
  }

  // Aura aparece como partículas/plasma lilás que flutuam ao redor de Makemake.
  const auraCloud = new THREE.Group();
  auraCloud.name = "MakemakeAuraParticles";
  const auraParticles = [];
  for (let index = 0; index < 9; index += 1) {
    const particle = new THREE.Mesh(
      new THREE.SphereGeometry(0.055 + (index % 3) * 0.018, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xb99aff, transparent: true, opacity: 0.82 })
    );
    auraCloud.add(particle);
    auraParticles.push(particle);
  }
  group.add(auraCloud);
  let auraElapsed = 0;

  scene.add(group);

  const hud = document.createElement("section");
  hud.className = "black-pawn-arena-hud";
  hud.innerHTML = `
    <div class="black-pawn-arena-hud__panel">
      <div>${title}</div>
      <div class="black-pawn-arena-hud__timer" data-timer>03:00</div>
      <div class="black-pawn-arena-hud__status" data-status>Turno: Joker Pawn / Makemake</div>
      <div class="black-pawn-arena-hud__status" data-aura>Aura de Makemake: 10/10</div>
      <div class="black-pawn-arena-progress" data-checkmate-progress>
        <div class="black-pawn-arena-progress__label"><span data-progress-title>XEQUES-MATES</span><span data-progress-label>0/2</span></div>
        <div class="black-pawn-arena-progress__track"><div class="black-pawn-arena-progress__fill" data-progress-fill></div></div>
      </div>
    </div>
    <button class="black-pawn-arena-hud__tips" type="button">DICAS</button>
  `;
  const help = document.createElement("div");
  help.className = "black-pawn-arena-help";
  help.hidden = false;
  const helpContent = (tipsLines ?? [
    `1. A arena possui ${arenaFiles.length}×${arenaRanks.length} casas.`,
    "2. Elimine todos os inimigos para vencer.",
    "3. Não existe xeque-mate nem recrutamento nesta batalha.",
    "Você tem 4 minutos. Se o tempo acabar, o confronto termina em empate.",
  ]).map((line) => `<p>${line}</p>`).join("");
  help.innerHTML = `
    <div class="black-pawn-arena-help__box" role="dialog" aria-modal="true" aria-label="Dicas da batalha">
      <h2>ANTES DE COMEÇAR: COMO VENCER</h2>
      ${helpContent}
      <button type="button">ENTENDI</button>
    </div>
  `;
  viewport.append(hud, help);
  const abilityBar = document.createElement("div");
  abilityBar.className = "makemake-ability-bar";
  abilityBar.hidden = true;
  const abilityCards = [
    { id: "tentaculada", name: "Tentaculada", cost: 3, art: "🐙" },
    { id: "ilusionismo", name: "Ilusionismo", cost: 8, art: "🎭" },
    { id: "extensaoSombria", name: "Extensão Sombria", cost: 6, art: "🕸️" },
    { id: "truque", name: "Truque", cost: 5, art: "✨" },
    { id: "aprisionamento", name: "Aprisionamento", cost: 7, art: "⛓️" },
  ];
  let abilityDeck = [...abilityCards];
  abilityBar.innerHTML = `
    <div class="makemake-deck" aria-label="Baralho de poderes de Makemake">
      <div class="makemake-deck__stack" data-deck-stack></div>
      <div class="makemake-deck__controls">
        <button class="makemake-deck__arrow" data-deck-direction="left" type="button" aria-label="Enviar a carta de cima para baixo">←</button>
        <span class="makemake-deck__counter" data-deck-counter>1/5</span>
        <button class="makemake-deck__arrow" data-deck-direction="right" type="button" aria-label="Trazer a última carta para cima">→</button>
      </div>
    </div>
  `;
  const abilityStatus = document.createElement("div");
  abilityStatus.className = "makemake-ability-status";
  abilityStatus.hidden = true;
  viewport.append(abilityBar, abilityStatus);
  const warningLayer = document.createElement("div");
  warningLayer.className = "battle-piece-warning-layer";
  viewport.append(warningLayer);
  const activeWarnings = [];
  let lastRenderedEvaluation = null;

  function showMoveWarnings(evaluation) {
    if (!evaluation) return;
    const evaluationToken = `${evaluation.analyzedAt ?? ""}:${evaluation.movedPieceId ?? ""}`;
    if (evaluationToken === lastRenderedEvaluation) return;
    lastRenderedEvaluation = evaluationToken;
    for (const warning of evaluation.indicators ?? []) {
      for (const pieceId of warning.pieceIds ?? []) {
        const model = pieceModels.get(pieceId);
        if (!model) continue;
        const element = document.createElement("span");
        element.className = "battle-piece-warning";
        element.textContent = warning.symbol;
        element.title = warning.label ?? "";
        warningLayer.append(element);
        activeWarnings.push({ element, model, expiresAt: performance.now() + (warning.duration ?? 2600) });
      }
    }
  }

  function updateMoveWarnings() {
    const now = performance.now();
    const bounds = viewport.getBoundingClientRect();
    for (let index = activeWarnings.length - 1; index >= 0; index -= 1) {
      const warning = activeWarnings[index];
      if (now >= warning.expiresAt || !warning.model.visible) {
        warning.element.remove();
        activeWarnings.splice(index, 1);
        continue;
      }
      const projected = warning.model.position.clone();
      projected.y += 2.35;
      projected.project(camera);
      warning.element.style.left = `${bounds.left + (projected.x * 0.5 + 0.5) * bounds.width}px`;
      warning.element.style.top = `${bounds.top + (-projected.y * 0.5 + 0.5) * bounds.height}px`;
    }
  }
  const timerLabel = hud.querySelector("[data-timer]");
  const statusLabel = hud.querySelector("[data-status]");
  const auraLabel = hud.querySelector("[data-aura]");
  const progressTitle = hud.querySelector("[data-progress-title]");
  const progressLabel = hud.querySelector("[data-progress-label]");
  const progressFill = hud.querySelector("[data-progress-fill]");
  const tipsButton = hud.querySelector("button");
  const closeHelp = help.querySelector("button");
  const openTips = () => { help.hidden = false; };
  let tipsAcknowledged = false;
  const closeTips = () => {
    help.hidden = true;
    if (!tipsAcknowledged) {
      tipsAcknowledged = true;
      onTipsDismiss();
    }
  };
  tipsButton.addEventListener("click", openTips);
  closeHelp.addEventListener("click", closeTips);

  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let selectedPieceId = null;
  let pendingPlayerSelectionId = null;
  let legalSquares = [];
  let selectedDestinationIndex = -1;
  let selectedAbilityId = null;
  let inputFrozen = false;
  let victoryBanner = null;
  let victoryCountdownTimer = null;
  let defeatOverlay = null;
  let roundPresentationActive = false;
  let pendingRoundBattle = null;
  let pendingRoundTimer = null;
  let abilityPieceId = null;
  let abilityDestinations = [];
  const abilityTargetSquares = new Set();
  let illusionsRevealed = false;
  let lastAbilityVisualTimestamp = null;
  const abilityVisuals = [];

  const deckStack = abilityBar.querySelector("[data-deck-stack]");
  const deckCounter = abilityBar.querySelector("[data-deck-counter]");

  function renderAbilityDeck() {
    deckStack.replaceChildren();
    for (let depth = abilityDeck.length - 1; depth >= 0; depth -= 1) {
      const card = abilityDeck[depth];
      const button = document.createElement("button");
      button.className = "makemake-deck__card";
      button.type = "button";
      button.dataset.ability = card.id;
      button.style.zIndex = String(abilityDeck.length - depth);
      button.style.transform = `translate3d(${depth * 5}px, ${depth * -5}px, ${depth * -7}px) rotate(${depth * 1.15}deg) rotateY(-5deg)`;
      button.innerHTML = `
        <span class="makemake-deck__card-cost">PODER · ${card.cost} AURA</span>
        <span class="makemake-deck__card-art" aria-hidden="true">${card.art}</span>
        <span class="makemake-deck__card-label">${card.name}</span>
      `;
      deckStack.append(button);
    }
    const originalIndex = abilityCards.findIndex((card) => card.id === abilityDeck[0]?.id);
    deckCounter.textContent = `${originalIndex + 1}/${abilityCards.length}`;
  }

  function updateAbilityButtons(battle) {
    const makemakeSelected = selectedPieceId === "makemake-battle";
    abilityBar.hidden = !makemakeSelected;
    if (!makemakeSelected) {
      abilityStatus.hidden = true;
      selectedAbilityId = null;
      abilityPieceId = null;
      abilityDestinations = [];
      abilityTargetSquares.clear();
    }
    const aura = battle?.metadata?.makemakeAura?.aura ?? 0;
    for (const button of abilityBar.querySelectorAll("[data-ability]")) {
      const card = abilityCards.find((entry) => entry.id === button.dataset.ability);
      button.disabled = battle?.turn !== "white" || aura < (card?.cost ?? Infinity) || battle?.status !== "active";
      button.setAttribute("aria-pressed", String(button.dataset.ability === selectedAbilityId));
    }
  }

  renderAbilityDeck();
  function setAbilityStatus(message) {
    abilityStatus.textContent = message;
    abilityStatus.hidden = !message;
  }
  abilityBar.addEventListener("click", (event) => {
    const directionButton = event.target.closest("[data-deck-direction]");
    if (directionButton) {
      if (directionButton.dataset.deckDirection === "left") {
        abilityDeck.push(abilityDeck.shift());
      } else {
        abilityDeck.unshift(abilityDeck.pop());
      }
      renderAbilityDeck();
      updateAbilityButtons(getBattle());
      return;
    }
    const button = event.target.closest("[data-ability]");
    if (!button || button.disabled) return;
    selectedAbilityId = selectedAbilityId === button.dataset.ability ? null : button.dataset.ability;
    abilityPieceId = null;
    abilityDestinations = [];
    abilityTargetSquares.clear();
    legalSquares = [];
    if (selectedAbilityId === "truque" || selectedAbilityId === "extensaoSombria") {
      const currentBattle = getBattle();
      const occupied = new Set((currentBattle?.pieces ?? []).filter(piece => piece.status === "active").map(piece => piece.position));
      const forbidden = new Set([...blockedSquares, ...(currentBattle?.metadata?.darkBarriers ?? [])]);
      const from = pieceModels.get("makemake-battle")?.userData.square;
      for (const square of tiles.keys()) {
        if (occupied.has(square) || forbidden.has(square)) continue;
        if (selectedAbilityId === "truque") abilityTargetSquares.add(square);
        else if (from) {
          const df = Math.abs(arenaFiles.indexOf(square[0]) - arenaFiles.indexOf(from[0]));
          const dr = Math.abs(arenaRanks.indexOf(String(square).slice(1)) - arenaRanks.indexOf(String(from).slice(1)));
          if (df === 0 || dr === 0 || df === dr) abilityTargetSquares.add(square);
        }
      }
    }
    illusionsRevealed = false;
    for (const marker of illusionMarkers.values()) marker.visible = false;
    const messages = {
      tentaculada: "Escolha a peça que será agarrada pelo tentáculo.",
      ilusionismo: "Escolha uma peça e duas casas vazias para criar ilusões.",
      extensaoSombria: "Escolha uma casa vazia alinhada para estender o tentáculo.",
      truque: "Escolha qualquer casa vazia para teleportar Makemake.",
      aprisionamento: "Escolha uma peça inimiga a até 3 casas.",
    };
    setAbilityStatus(selectedAbilityId ? messages[selectedAbilityId] : "");
    updateAbilityButtons(getBattle());
    paintSelection();
  });

  function paintSelection() {
    for (const [square, material] of tileMaterials) {
      const selected = square === pieceModels.get(selectedPieceId)?.userData.square;
      const destinationIndex = legalSquares.indexOf(square);
      const legal = destinationIndex >= 0;
      const abilityTarget = abilityTargetSquares.has(square);
      const focusedDestination = legal && destinationIndex === selectedDestinationIndex;
      material.color.setHex(
        selected ? 0xd5a84f
          : focusedDestination ? 0xe7c75b
            : abilityTarget ? 0x72a85b
              : legal ? 0x6d8d58
              : blockedSquares.has(square) ? (initialBattle.board.obstacles.find((entry) => entry.square === square)?.type === "lake" ? 0x174d68 : 0x6a4932)
          : baseColors[(arenaFiles.indexOf(square[0]) + arenaRanks.indexOf(String(square).slice(1))) % 2]
      );
    }
  }

  function schedulePieceMovement(piece, model, targetSquare) {
    const destination = squareToWorld(targetSquare, arenaFiles, arenaRanks);
    const destinationVector = new THREE.Vector3(destination.x, 0, destination.z);
    const isKnight = piece.type === "knight";
    const isRook = piece.type === "rook";
    const waypoints = isKnight || isRook
      ? [destinationVector]
      : getSquareBySquareWaypoints(THREE, model.userData.square, targetSquare, arenaFiles, arenaRanks);
    const segments = [];
    let segmentStart = model.position.clone();
    for (const waypoint of waypoints) {
      segments.push({ from: segmentStart, to: waypoint });
      segmentStart = waypoint;
    }
    if (!segments.length) segments.push({ from: model.position.clone(), to: destinationVector });
    const distance = model.position.distanceTo(destinationVector);
    const duration = isKnight
      ? 0.34
      : isRook
        ? Math.max(0.18, distance * 0.11)
        : Math.max(0.16, segments.length * 0.16);
    moveAnimations.set(piece.id, {
      segments,
      segmentIndex: 0,
      elapsed: 0,
      segmentDuration: duration / segments.length,
      jumpHeight: isKnight ? 1.15 : isRook ? 0 : 0.42,
    });
    model.userData.square = targetSquare;
  }

  function beginRoundPresentation(battle, timerSnapshot) {
    const horseA = battle.metadata?.checkmateProgress?.["black-horse-a-battle"];
    const horseB = battle.metadata?.checkmateProgress?.["black-horse-b-battle"];
    const gold = battle.metadata?.goldRockCheckmateProgress;
    const progress = horseA && horseB
      ? { count: (horseA.count ?? 0) + (horseB.count ?? 0), required: (horseA.required ?? 1) + (horseB.required ?? 1) }
      : gold ?? battle.metadata?.checkmateProgress ?? { count: 0, required: 1 };
    roundPresentationActive = true;
    inputFrozen = true;
    pendingRoundBattle = battle;
    pendingRoundTimer = timerSnapshot;
    abilityBar.style.pointerEvents = "none";
    tipsButton.disabled = true;
    const banner = document.createElement("div");
    banner.className = "black-pawn-round-banner";
    const panel = document.createElement("div");
    panel.className = "black-pawn-round-banner__panel";
    const label = document.createElement("div");
    label.textContent = "VOCÊ GANHOU " + (progress.count ?? 0) + "/" + (progress.required ?? 1) + " VEZES! CONTINUE ASSIM!";
    const countdown = document.createElement("strong");
    countdown.className = "black-pawn-round-banner__count";
    panel.append(label, countdown);
    banner.append(panel);
    viewport.append(banner);
    let remaining = 5;
    const renderRoundCountdown = () => {
      countdown.textContent = remaining > 0 ? "PRÓXIMA RODADA EM " + remaining + "..." : "PREPARANDO TABULEIRO...";
    };
    renderRoundCountdown();
    if (victoryCountdownTimer !== null) globalThis.clearInterval(victoryCountdownTimer);
    victoryCountdownTimer = globalThis.setInterval(() => {
      remaining -= 1;
      renderRoundCountdown();
      if (remaining <= 0) {
        globalThis.clearInterval(victoryCountdownTimer);
        victoryCountdownTimer = null;
        banner.remove();
        roundPresentationActive = false;
        inputFrozen = false;
        abilityBar.style.pointerEvents = "";
        tipsButton.disabled = false;
        const latestBattle = pendingRoundBattle;
        const latestTimer = pendingRoundTimer;
        pendingRoundBattle = null;
        pendingRoundTimer = null;
        if (latestBattle) {
          // A nova formação só aparece depois da animação e da contagem.
          for (const piece of latestBattle.pieces) {
            const model = pieceModels.get(piece.id);
            if (!model) continue;
            model.visible = piece.status === "active";
            if (piece.status === "active") {
              const position = squareToWorld(piece.position, arenaFiles, arenaRanks);
              model.position.set(position.x, 0, position.z);
              model.userData.square = piece.position;
            }
            moveAnimations.delete(piece.id);
          }
          update(latestBattle, latestTimer);
        }
      }
    }, 1000);
  }

  function update(battle, timerSnapshot = null) {
    if (!battle) return;
    const currentBattleRound = battle.metadata?.battleRound ?? 1;
    const latestAbility = battle.lastAbility;
    const newAbilityVisual = Boolean(latestAbility && latestAbility.timestamp !== lastAbilityVisualTimestamp);
    if (newAbilityVisual) lastAbilityVisualTimestamp = latestAbility.timestamp;
    const roundWasReset = currentBattleRound !== lastRenderedBattleRound;
    if (roundPresentationActive || pendingRoundPresentationCallback) {
      pendingRoundBattle = battle;
      pendingRoundTimer = timerSnapshot;
      return;
    }
    if (roundWasReset && battle.status === "active") {
      inputFrozen = true;
      abilityBar.style.pointerEvents = "none";
      tipsButton.disabled = true;
      const transitionPositions = battle.metadata?.roundTransitionFromPositions ?? {};
      for (const piece of battle.pieces) {
        const model = pieceModels.get(piece.id);
        if (!model) continue;
        model.visible = piece.status === "active";
        if (piece.status !== "active") {
          moveAnimations.delete(piece.id);
          continue;
        }
        const transitionSquare = transitionPositions[piece.id];
        if (transitionSquare && model.userData.square !== transitionSquare) {
          schedulePieceMovement(piece, model, transitionSquare);
        }
        model.userData.pieceColor = piece.color;
      }
      lastRenderedBattleRound = currentBattleRound;
      pendingRoundBattle = battle;
      pendingRoundTimer = timerSnapshot;
      pendingRoundPresentationCallback = () => {
        pendingRoundPresentationCallback = null;
        const latestBattle = pendingRoundBattle ?? battle;
        const latestTimer = pendingRoundTimer ?? timerSnapshot;
        beginRoundPresentation(latestBattle, latestTimer);
      };
      if (moveAnimations.size === 0) {
        const callback = pendingRoundPresentationCallback;
        pendingRoundPresentationCallback = null;
        callback?.();
      }
      return;
    }
    if (roundWasReset) {
      moveAnimations.clear();
      lastRenderedBattleRound = currentBattleRound;
    }
    for (const piece of battle.pieces) {
      const model = pieceModels.get(piece.id);
      if (!model) continue;
      model.visible = piece.status === "active";
      if (piece.status !== "active") {
        moveAnimations.delete(piece.id);
        continue;
      }
      const destination = squareToWorld(piece.position, arenaFiles, arenaRanks);
      if (roundWasReset || !model.userData.square) {
        model.position.set(destination.x, 0, destination.z);
        moveAnimations.delete(piece.id);
        model.userData.square = piece.position;
      } else if (model.userData.square !== piece.position) {
        if (newAbilityVisual && latestAbility.abilityId === "truque" && piece.id === "makemake-battle") {
          model.userData.square = piece.position;
          startTrickVisual(model, latestAbility);
        } else if (newAbilityVisual && latestAbility.abilityId === "tentaculada" && piece.id === latestAbility.pieceId) {
          model.userData.square = piece.position;
          startTentaculadaVisual(model, latestAbility);
        } else schedulePieceMovement(piece, model, piece.position);
      }
      model.userData.pieceColor = piece.color;
    }
    timerLabel.textContent = timerSnapshot?.formatted ?? "03:00";
    statusLabel.textContent = battle.turn === "white" ? "Turno: Joker Pawn / Makemake" : `Turno: ${enemyTurnLabel}`;
    const aura = battle.metadata?.makemakeAura;
    auraLabel.textContent = `Aura de Makemake: ${aura?.aura ?? 0}/${aura?.maximum ?? 10}`;
    const elimination = battle.metadata?.eliminationProgress;
    const goldRockProgress = battle.metadata?.goldRockCheckmateProgress;
    const horseProgress = battle.metadata?.checkmateProgress?.["black-horse-a-battle"];
    const secondHorseProgress = battle.metadata?.checkmateProgress?.["black-horse-b-battle"];
    if (goldRockProgress) {
      if (progressTitle) progressTitle.textContent = "XEQUES-MATES NOS PEÕES BRANCOS";
      progressLabel.textContent = `${goldRockProgress.count ?? 0}/${goldRockProgress.required ?? 10}`;
      progressFill.style.width = `${Math.min(100, ((goldRockProgress.count ?? 0) / Math.max(1, goldRockProgress.required ?? 10)) * 100)}%`;
    } else if (horseProgress && secondHorseProgress) {
      const a = horseProgress.count ?? 0;
      const b = secondHorseProgress.count ?? 0;
      const requiredA = horseProgress.required ?? 1;
      const requiredB = secondHorseProgress.required ?? 1;
      if (progressTitle) progressTitle.textContent = "XEQUES-MATES POR CAVALO";
      progressLabel.textContent = `Cavalo A ${a}/${requiredA}  •  Cavalo B ${b}/${requiredB}`;
      progressFill.style.width = `${Math.min(100, ((a + b) / Math.max(1, requiredA + requiredB)) * 100)}%`;
    } else if (battle.metadata?.objective === "checkmate-to-recruit") {
      if (progressTitle) progressTitle.textContent = "OBJETIVO";
      progressLabel.textContent = battle.result === "checkmate" ? "XEQUE-MATE CONCLUÍDO"
        : battle.result === "elimination" ? "CAPTURADO — SEM RECRUTAMENTO"
          : "XEQUE-MATE NO ADVERSÁRIO";
      progressFill.style.width = ["checkmate", "elimination"].includes(battle.result) ? "100%" : "0%";
    } else if (battle.metadata?.objective === "eliminate-all-enemies") {
      const enemyIds = battle.metadata.enemyPieceIds ?? [];
      const eliminated = enemyIds.filter((id) => battle.pieces.find((piece) => piece.id === id)?.status === "captured").length;
      if (progressTitle) progressTitle.textContent = "ADVERSÁRIOS ELIMINADOS";
      progressLabel.textContent = `${eliminated}/${enemyIds.length}`;
      progressFill.style.width = `${Math.min(100, (eliminated / Math.max(1, enemyIds.length)) * 100)}%`;
    } else {
      const progress = elimination ?? battle.metadata?.checkmateProgress ?? { count: 0, required: 2 };
      if (progressTitle) progressTitle.textContent = elimination ? "PEÕES ELIMINADOS" : "XEQUES-MATES";
      progressLabel.textContent = `${progress.count ?? 0}/${progress.required ?? 2}`;
      progressFill.style.width = `${Math.min(100, ((progress.count ?? 0) / Math.max(1, progress.required ?? 2)) * 100)}%`;
    }
    if (battle.metadata?.preVictoryNotice) {
      progressLabel.textContent = `${progressLabel.textContent} • ${battle.metadata.preVictoryNotice}`;
    }
    const makemakeModel = pieceModels.get("makemake-battle");
    if (makemakeModel) makemakeModel.userData.aura = Math.max(0, Number(aura?.aura ?? 10));
    auraCloud.visible = Boolean(makemakeModel?.visible && (aura?.aura ?? 0) > 0);
    if (makemakeModel) auraCloud.position.set(makemakeModel.position.x, 0, makemakeModel.position.z);
    updateAbilityButtons(battle);
    const liveIllusions = new Set((battle.metadata?.illusions ?? []).map((illusion) => illusion.id));
    for (const illusion of battle.metadata?.illusions ?? []) {
      let model = illusionModels.get(illusion.id);
      if (!model) {
        const source = battle.pieces.find((piece) => piece.id === illusion.sourcePieceId);
        const characterId = source?.attributes?.characterId ?? illusion.type;
        const primaryColor = illusion.color === "white" ? 0xdedede : 0x252525;
        const accentColor = illusion.color === "white" ? 0xaaa49a : 0x080808;
        model = ["joker-pawn", "makemake"].includes(characterId)
          ? createCharacterModel(THREE, characterId, "world", { primaryColor, accentColor })
          : createBattleChessPieceModel(THREE, characterId, { primaryColor, accentColor });
        model.name = illusion.id;
        model.userData.isIllusion = true;
        group.add(model);
        illusionModels.set(illusion.id, model);
        const marker = new THREE.Mesh(
          new THREE.TorusGeometry(0.62, 0.045, 8, 28),
          new THREE.MeshBasicMaterial({ color: 0x42a5ff, transparent: true, opacity: 0.95 })
        );
        marker.rotation.x = Math.PI / 2;
        marker.visible = false;
        group.add(marker);
        illusionMarkers.set(illusion.id, marker);
      }
      const position = squareToWorld(illusion.position, arenaFiles, arenaRanks);
      model.position.set(position.x, 0, position.z);
      model.visible = illusionsRevealed;
      const marker = illusionMarkers.get(illusion.id);
      if (marker) {
        marker.position.set(position.x, 0.13, position.z);
        marker.visible = illusionsRevealed && selectedPieceId === "makemake-battle";
      }
    }
    for (const [id, model] of illusionModels) {
      if (!liveIllusions.has(id)) {
        model.visible = false;
        const marker = illusionMarkers.get(id);
        if (marker) marker.visible = false;
      }
    }
    const barrierSquares = new Set(battle.metadata?.darkBarriers ?? []);
    for (const square of barrierSquares) {
      let barrier = barrierModels.get(square);
      if (!barrier) {
        barrier = new THREE.Group();
        const material = new THREE.MeshStandardMaterial({
          color: 0xff8a24, emissive: 0xc94f08, emissiveIntensity: 1.25,
          transparent: true, opacity: 0.9, roughness: 0.4,
        });
        const coil = new THREE.Mesh(new THREE.TorusGeometry(0.78, 0.12, 8, 24), material);
        coil.rotation.x = Math.PI / 2;
        barrier.add(coil);
        const spike = new THREE.Mesh(new THREE.ConeGeometry(0.16, 1.35, 7), material);
        spike.position.y = 0.7;
        barrier.add(spike);
        group.add(barrier);
        barrierModels.set(square, barrier);
      }
      const position = squareToWorld(square, arenaFiles, arenaRanks);
      barrier.position.set(position.x, 0.08, position.z);
      barrier.visible = true;
    }
    for (const [square, barrier] of barrierModels) {
      if (!barrierSquares.has(square)) barrier.visible = false;
    }
    const liveDarkTentacles = new Set((battle.metadata?.darkTentacles ?? []).map((entry) => entry.id));
    for (const entry of battle.metadata?.darkTentacles ?? []) {
      let tentacle = darkTentacleModels.get(entry.id);
      if (!tentacle) {
        const from = squareToWorld(entry.from, arenaFiles, arenaRanks);
        const to = squareToWorld(entry.to, arenaFiles, arenaRanks);
        const curve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(from.x, 0.45, from.z),
          new THREE.Vector3((from.x + to.x) / 2, 1.05, (from.z + to.z) / 2),
          new THREE.Vector3(to.x, 0.45, to.z),
        ]);
        tentacle = new THREE.Mesh(
          new THREE.TubeGeometry(curve, Math.max(12, entry.squares.length * 6), 0.11, 8, false),
          new THREE.MeshStandardMaterial({ color: 0xff8a24, emissive: 0xc94f08, emissiveIntensity: 1.35, roughness: 0.38 })
        );
        group.add(tentacle);
        darkTentacleModels.set(entry.id, tentacle);
      }
      tentacle.visible = true;
    }
    for (const [id, tentacle] of darkTentacleModels) {
      if (!liveDarkTentacles.has(id)) tentacle.visible = false;
    }
    const trappedPiece = battle.pieces.find((piece) =>
      piece.id === battle.metadata?.trappedPieceId && piece.status === "active"
    );
    if (trappedPiece) {
      if (!prisonMarker) {
        prisonMarker = new THREE.Group();
        for (let i = 0; i < 4; i += 1) {
          const coil = new THREE.Mesh(new THREE.TorusGeometry(0.48 + i * 0.07, 0.075, 8, 24),
            new THREE.MeshStandardMaterial({ color: 0xff8a24, emissive: 0xc94f08, emissiveIntensity: 1.3, transparent: true, opacity: 0.95 }));
          coil.rotation.x = Math.PI / 2;
          coil.rotation.z = i * Math.PI / 4;
          coil.position.y = 0.18 + i * 0.18;
          prisonMarker.add(coil);
        }
        group.add(prisonMarker);
        prisonMarker.scale.y = 0.05;
        prisonMarker.userData.revealAt = performance.now();
        prisonMarker.userData.pieceId = trappedPiece.id;
      }
      if (prisonMarker.userData.pieceId !== trappedPiece.id) {
        prisonMarker.userData.pieceId = trappedPiece.id;
        prisonMarker.userData.revealAt = performance.now();
        prisonMarker.scale.y = 0.05;
      }
      const position = squareToWorld(trappedPiece.position, arenaFiles, arenaRanks);
      prisonMarker.position.set(position.x, 0.02, position.z);
      prisonMarker.visible = true;
    } else if (prisonMarker) {
      prisonMarker.visible = false;
    }

    // Após a resposta inimiga, mantém o foco na peça aliada que acabou de
    // jogar; se ela foi capturada ou ficou sem lances, seleciona outra jogável.
    if (battle.status === "active" && battle.turn === "white" && pendingPlayerSelectionId) {
      const preferred = battle.pieces.find((piece) =>
        piece.id === pendingPlayerSelectionId && piece.color === "white" && piece.status === "active"
      );
      const candidates = [
        ...(preferred ? [preferred] : []),
        ...battle.pieces.filter((piece) =>
          piece.color === "white" && piece.status === "active" && piece.id !== preferred?.id
        ),
      ];
      const next = candidates.find((piece) => getLegalMoves(battle, piece.id).length > 0) ?? null;
      selectedPieceId = next?.id ?? null;
      legalSquares = next ? getLegalMoves(battle, next.id) : [];
      selectedDestinationIndex = legalSquares.length ? 0 : -1;
      pendingPlayerSelectionId = null;
      updateAbilityButtons(battle);
    } else if (battle.status !== "active") {
      pendingPlayerSelectionId = null;
    }
    showMoveWarnings(battle.lastEvaluation);
    paintSelection();
  }

  function createAbilitySmoke(position) {
    const smoke = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 8),
      new THREE.MeshBasicMaterial({ color: 0x914de8, transparent: true, opacity: 0.8, depthWrite: false }));
    smoke.position.copy(position);
    group.add(smoke);
    return smoke;
  }
  function startTrickVisual(model, ability) {
    const point = squareToWorld(ability.destination, arenaFiles, arenaRanks);
    abilityVisuals.push({ kind: "trick", model, smoke: createAbilitySmoke(model.position.clone()),
      from: model.position.clone(), to: new THREE.Vector3(point.x, 0, point.z),
      scale: model.scale.clone(), elapsed: 0, duration: 0.82 });
  }
  function startTentaculadaVisual(model, ability) {
    const origin = squareToWorld(ability.from, arenaFiles, arenaRanks);
    const source = squareToWorld(ability.makemakePosition, arenaFiles, arenaRanks);
    const destination = squareToWorld(ability.destination, arenaFiles, arenaRanks);
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(source.x, 0.8, source.z),
      new THREE.Vector3((source.x + origin.x) / 2, 1.45, (source.z + origin.z) / 2),
      new THREE.Vector3(origin.x, 0.75, origin.z),
    ]);
    const tentacle = new THREE.Mesh(new THREE.TubeGeometry(curve, 18, 0.09, 7, false),
      new THREE.MeshStandardMaterial({ color: 0xff8a24, emissive: 0xc94f08, emissiveIntensity: 1.2, transparent: true }));
    group.add(tentacle);
    const wrap = new THREE.Mesh(
      new THREE.TorusGeometry(0.42, 0.09, 8, 20),
      new THREE.MeshStandardMaterial({ color: 0xff9a32, emissive: 0xd65a08, emissiveIntensity: 1.25, transparent: true })
    );
    wrap.position.set(origin.x, 0.52, origin.z);
    wrap.rotation.x = Math.PI / 2;
    group.add(wrap);
    abilityVisuals.push({ kind: "throw", model, tentacle, wrap, scale: model.scale.clone(),
      from: new THREE.Vector3(origin.x, 0, origin.z),
      to: new THREE.Vector3(destination.x, 0, destination.z), elapsed: 0, duration: 1.15 });
  }
  function updateAbilityVisuals(dt) {
    for (let i = abilityVisuals.length - 1; i >= 0; i -= 1) {
      const effect = abilityVisuals[i];
      effect.elapsed = Math.min(effect.duration, effect.elapsed + dt);
      const p = effect.elapsed / effect.duration;
      if (effect.kind === "trick") {
        if (p < 0.42) effect.model.scale.copy(effect.scale).multiplyScalar(1 - p / 0.42);
        else {
          if (p < 0.5) effect.model.position.copy(effect.to);
          effect.model.scale.copy(effect.scale).multiplyScalar(Math.min(1, (p - 0.42) / 0.08));
        }
        effect.smoke.scale.setScalar(0.8 + p * 2.4);
        effect.smoke.material.opacity = Math.max(0, 0.8 * (1 - p));
      } else {
        if (p < 0.34) {
          effect.model.position.copy(effect.from);
          effect.model.scale.copy(effect.scale).multiplyScalar(1 + Math.sin(p / 0.34 * Math.PI) * 0.12);
        } else {
          const flight = (p - 0.34) / 0.66;
          effect.model.position.lerpVectors(effect.from, effect.to, flight);
          effect.model.position.y = Math.sin(flight * Math.PI) * 0.95;
          effect.model.scale.copy(effect.scale);
        }
        effect.tentacle.material.opacity = Math.max(0, 1 - p);
        effect.wrap.position.set(effect.model.position.x, 0.52 + effect.model.position.y, effect.model.position.z);
        effect.wrap.rotation.z += dt * 5;
        effect.wrap.material.opacity = Math.max(0, 1 - p);
      }
      if (p >= 1) {
        if (effect.kind === "trick") {
          effect.model.position.copy(effect.to);
          effect.model.scale.copy(effect.scale);
          effect.smoke.geometry.dispose(); effect.smoke.material.dispose(); group.remove(effect.smoke);
        } else {
          effect.model.position.copy(effect.to); effect.model.position.y = 0;
          effect.model.scale.copy(effect.scale);
          effect.tentacle.geometry.dispose(); effect.tentacle.material.dispose(); group.remove(effect.tentacle);
          effect.wrap.geometry.dispose(); effect.wrap.material.dispose(); group.remove(effect.wrap);
        }
        abilityVisuals.splice(i, 1);
      }
    }
  }

  function updateAnimations(deltaTime) {
    const dt = Math.max(0, Math.min(0.05, Number(deltaTime) || 0));
    auraElapsed += dt;
    if (prisonMarker?.visible) {
      const rise = Math.min(1, Math.max(0, (performance.now() - (prisonMarker.userData.revealAt ?? 0)) / 320));
      prisonMarker.scale.y = rise;
      prisonMarker.rotation.y += dt * 1.4;
    }

    // Reproduz continuamente as animações originais dos personagens no World.
    // Cada modelo mantém seu próprio estado visual, inclusive cópias/ilusões.
    for (const model of [...pieceModels.values(), ...illusionModels.values()]) {
      if (!model?.visible || typeof model.userData?.updateAnimation !== "function") continue;
      model.userData.updateAnimation(auraElapsed, model.userData.aura ?? 10);
    }

    auraParticles.forEach((particle, index) => {
      const angle = auraElapsed * (0.7 + index * 0.035) + index * (Math.PI * 2 / auraParticles.length);
      const radius = 0.48 + (index % 3) * 0.12;
      particle.position.set(
        Math.cos(angle) * radius,
        0.55 + Math.sin(auraElapsed * 1.6 + index) * 0.35,
        Math.sin(angle) * radius
      );
      particle.material.opacity = 0.48 + (Math.sin(auraElapsed * 2 + index) + 1) * 0.22;
    });
    updateAbilityVisuals(dt);
    for (const [pieceId, animation] of moveAnimations) {
      const model = pieceModels.get(pieceId);
      if (!model) {
        moveAnimations.delete(pieceId);
        continue;
      }
      const segment = animation.segments[animation.segmentIndex];
      if (!segment) {
        model.position.y = 0;
        moveAnimations.delete(pieceId);
        continue;
      }
      animation.elapsed = Math.min(animation.segmentDuration, animation.elapsed + dt);
      const progress = animation.segmentDuration > 0 ? animation.elapsed / animation.segmentDuration : 1;
      const eased = animation.jumpHeight > 0 ? progress * progress * (3 - 2 * progress) : progress;
      model.position.lerpVectors(segment.from, segment.to, eased);
      model.position.y = Math.sin(progress * Math.PI) * animation.jumpHeight;
      const dx = segment.to.x - segment.from.x;
      const dz = segment.to.z - segment.from.z;
      if (Math.hypot(dx, dz) > 0.001) {
        const targetRotation = Math.atan2(dx, dz);
        let difference = targetRotation - model.rotation.y;
        while (difference > Math.PI) difference -= Math.PI * 2;
        while (difference < -Math.PI) difference += Math.PI * 2;
        model.rotation.y += difference * Math.min(1, dt * 12);
      }
      if (progress >= 1) {
        model.position.copy(segment.to);
        model.position.y = 0;
        const movingPiece = getBattle()?.pieces?.find((piece) => piece.id === pieceId);
        const isLastSegment = animation.segmentIndex >= animation.segments.length - 1;
        if (movingPiece?.type === "rook") {
          if (isLastSegment) onAudioEvent("mapRookSlide", { volume: 0.5 });
        } else if (movingPiece?.type === "knight") {
          if (isLastSegment) onAudioEvent("pieceMove", { volume: 0.48 });
        } else {
          // Um "tomm" por casa aterrissada, sincronizado com o fim de cada pulo.
          onAudioEvent("mapPieceHop", { volume: 0.48 });
        }
        animation.segmentIndex += 1;
        animation.elapsed = 0;
        if (animation.segmentIndex >= animation.segments.length) {
          moveAnimations.delete(pieceId);
        }
      }
    }
    const movingMakemake = pieceModels.get("makemake-battle");
    if (movingMakemake) auraCloud.position.set(movingMakemake.position.x, 0, movingMakemake.position.z);
    updateMoveWarnings();
    if (moveAnimations.size === 0 && pendingRoundPresentationCallback) {
      const callback = pendingRoundPresentationCallback;
      pendingRoundPresentationCallback = null;
      callback();
    }
    if (moveAnimations.size === 0 && !inputFrozen) {
      while (animationCallbacks.length) animationCallbacks.shift()();
    }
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
    if (inputFrozen || help.hidden === false) return;
    const battle = getBattle();
    if (!battle || battle.status !== "active" || battle.turn !== "white" || moveAnimations.size > 0) return;
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
    // OrbitControls pode alterar a câmera entre frames; atualize a matriz
    // antes do Raycaster para converter o clique pela posição real da câmera.
    camera.updateMatrixWorld(true);
    raycaster.setFromCamera(pointer, camera);
    const intersections = raycaster.intersectObject(group, true);
    if (!intersections.length) return;

    // Efeitos visuais (ilusões, Aura e tentáculos) não devem bloquear cliques
    // nas peças reais ou nas casas do tabuleiro.
    const pieceIntersection = intersections.find(({ object }) => findBattlePiece(object));
    const tileIntersection = intersections.find(({ object }) => object.userData?.arenaSquare);
    const hitPiece = pieceIntersection ? findBattlePiece(pieceIntersection.object) : null;
    const tileSquare = tileIntersection?.object?.userData?.arenaSquare ?? null;
    // Com uma peça selecionada, prioriza a casa clicada se ela for um lance
    // legal. Assim a área ampliada da própria peça não intercepta destinos próximos.
    const destination = tileSquare && (
      (!selectedAbilityId && selectedPieceId && legalSquares.includes(tileSquare)) ||
      (selectedAbilityId && abilityPieceId && abilityTargetSquares.has(tileSquare))
    )
      ? tileSquare
      : hitPiece?.userData.square ?? tileSquare ?? null;

    if (selectedAbilityId && typeof onAbility === "function") {
      const ability = selectedAbilityId;
      if (ability === "tentaculada" || ability === "ilusionismo") {
        if (!abilityPieceId) {
          if (hitPiece && !(ability === "tentaculada" && hitPiece.userData.battlePieceId === "makemake-battle")) {
            abilityPieceId = hitPiece.userData.battlePieceId;
            abilityTargetSquares.clear();
            const occupied = new Set(battle.pieces.filter(piece => piece.status === "active").map(piece => piece.position));
            const forbidden = new Set([...blockedSquares, ...(battle.metadata?.darkBarriers ?? [])]);
            for (const square of tiles.keys()) if (!occupied.has(square) && !forbidden.has(square)) abilityTargetSquares.add(square);
            setAbilityStatus(ability === "ilusionismo"
              ? "Escolha duas casas vazias; clique em Makemake para revelar as ilusões."
              : "Agora escolha a casa para onde a peça será arremessada.");
          }
          return;
        }
        if (destination && !hitPiece) {
          if (ability === "ilusionismo") {
            if (abilityDestinations.includes(destination)) return;
            abilityDestinations.push(destination);
            if (abilityDestinations.length < 2) {
              setAbilityStatus("Escolha mais uma casa vazia.");
              return;
            }
            onAbility(ability, { pieceId: abilityPieceId, destinations: [...abilityDestinations] });
          } else {
            onAbility(ability, { pieceId: abilityPieceId, destination });
          }
          selectedAbilityId = null;
          abilityPieceId = null;
          abilityDestinations = [];
          abilityTargetSquares.clear();
          setAbilityStatus("");
          updateAbilityButtons(getBattle());
        }
        return;
      }
      if (ability === "extensaoSombria" || ability === "truque") {
        if (destination && !hitPiece && abilityTargetSquares.has(destination)) {
          onAbility(ability, { destination });
          selectedAbilityId = null;
          abilityTargetSquares.clear();
          setAbilityStatus("");
          updateAbilityButtons(getBattle());
          paintSelection();
        }
        return;
      }
      if (ability === "aprisionamento" && hitPiece && hitPiece.userData.pieceColor === "black") {
        onAbility(ability, { pieceId: hitPiece.userData.battlePieceId });
        selectedAbilityId = null;
        abilityTargetSquares.clear();
        setAbilityStatus("");
        updateAbilityButtons(getBattle());
        return;
      }
    }

    if (selectedPieceId && destination && legalSquares.includes(destination)) {
      executeSelectedMove(destination);
      return;
    }

    // A seleção não depende exclusivamente de acertar o mesh/hitbox 3D:
    // se o clique atingiu uma casa ocupada, resolve a peça pela posição lógica
    // atual da batalha. Isso evita que escala, animações ou efeitos visuais
    // tornem Joker Pawn/Makemake impossíveis de selecionar intermitentemente.
    const tileOccupant = tileSquare
      ? battle.pieces.find((piece) =>
          piece.position === tileSquare && piece.color === "white" && piece.status === "active"
        )
      : null;
    const clickedPieceId = hitPiece?.userData.pieceColor === "white"
      ? hitPiece.userData.battlePieceId
      : tileOccupant?.id ?? null;
    if (clickedPieceId) {
      if (clickedPieceId === "makemake-battle" && (battle.metadata?.illusions?.length ?? 0) > 0) {
        illusionsRevealed = true;
        for (const [id, model] of illusionModels) {
          const exists = battle.metadata.illusions.some(illusion => illusion.id === id);
          model.visible = exists;
          const marker = illusionMarkers.get(id);
          if (marker) marker.visible = exists;
        }
      }
      selectedPieceId = selectedPieceId === clickedPieceId ? null : clickedPieceId;
      legalSquares = selectedPieceId ? getLegalMoves(battle, selectedPieceId) : [];
      selectedDestinationIndex = legalSquares.length ? 0 : -1;
      updateAbilityButtons(battle);
      for (const [id, marker] of illusionMarkers) {
        marker.visible = illusionsRevealed && selectedPieceId === "makemake-battle" && illusionModels.get(id)?.visible === true;
      }
      paintSelection();
      return;
    }

    selectedPieceId = null;
    legalSquares = [];
    selectedDestinationIndex = -1;
    abilityTargetSquares.clear();
    for (const marker of illusionMarkers.values()) marker.visible = false;
    updateAbilityButtons(battle);
    paintSelection();
  }

  function executeSelectedMove(destination) {
    if (!selectedPieceId || !legalSquares.includes(destination)) return false;
    const movingId = selectedPieceId;
    pendingPlayerSelectionId = movingId;
    selectedPieceId = null;
    legalSquares = [];
    selectedDestinationIndex = -1;
    paintSelection();
    updateAbilityButtons(getBattle());
    onMove(movingId, destination);
    return true;
  }

  function gamepadCyclePiece(direction = 1) {
    if (inputFrozen) return false;
    const battle = getBattle();
    if (!battle || battle.status !== "active" || battle.turn !== "white" || moveAnimations.size > 0 || !help.hidden) return false;
    const available = battle.pieces.filter((piece) => piece.status === "active" && piece.color === "white");
    if (!available.length) return false;
    const currentIndex = available.findIndex((piece) => piece.id === selectedPieceId);
    const nextIndex = currentIndex < 0
      ? (direction >= 0 ? 0 : available.length - 1)
      : (currentIndex + (direction >= 0 ? 1 : -1) + available.length) % available.length;
    selectedPieceId = available[nextIndex].id;
    legalSquares = getLegalMoves(battle, selectedPieceId);
    selectedDestinationIndex = legalSquares.length ? 0 : -1;
    selectedAbilityId = null;
    updateAbilityButtons(battle);
    for (const [id, marker] of illusionMarkers) {
      marker.visible = selectedPieceId === "makemake-battle" && illusionModels.get(id)?.visible === true;
    }
    paintSelection();
    return true;
  }

  function gamepadCycleDestination(direction = 1) {
    if (inputFrozen || !selectedPieceId || !legalSquares.length || !help.hidden || moveAnimations.size > 0) return false;
    selectedDestinationIndex = selectedDestinationIndex < 0
      ? (direction >= 0 ? 0 : legalSquares.length - 1)
      : (selectedDestinationIndex + (direction >= 0 ? 1 : -1) + legalSquares.length) % legalSquares.length;
    paintSelection();
    return true;
  }

  function gamepadConfirmMove() {
    if (inputFrozen) return false;
    if (!help.hidden) {
      closeTips();
      return true;
    }
    if (!selectedPieceId) return gamepadCyclePiece(1);
    if (selectedDestinationIndex < 0 || !legalSquares[selectedDestinationIndex]) {
      return gamepadCycleDestination(1);
    }
    return executeSelectedMove(legalSquares[selectedDestinationIndex]);
  }

  function gamepadToggleTips() {
    if (inputFrozen) return false;
    if (help.hidden) openTips();
    else closeTips();
    return true;
  }

  renderer.domElement.addEventListener("pointerdown", handlePointerDown);

  function destroy() {
    renderer.domElement.removeEventListener("pointerdown", handlePointerDown);
    moveAnimations.clear();
    animationCallbacks.length = 0;
    tipsButton.removeEventListener("click", openTips);
    closeHelp.removeEventListener("click", closeTips);
    hud.remove();
    help.remove();
    if (victoryCountdownTimer !== null) {
      globalThis.clearInterval(victoryCountdownTimer);
      victoryCountdownTimer = null;
    }
    victoryBanner?.remove();
    victoryBanner = null;
    defeatOverlay?.remove();
    defeatOverlay = null;
    roundPresentationActive = false;
    pendingRoundBattle = null;
    pendingRoundTimer = null;
    warningLayer.remove();
    abilityBar.remove();
    abilityStatus.remove();
    activeWarnings.splice(0).forEach((warning) => warning.element.remove());
    for (const model of illusionModels.values()) group.remove(model);
    for (const marker of illusionMarkers.values()) group.remove(marker);
    illusionModels.clear();
    illusionMarkers.clear();
    for (const barrier of barrierModels.values()) group.remove(barrier);
    barrierModels.clear();
    for (const tentacle of darkTentacleModels.values()) group.remove(tentacle);
    darkTentacleModels.clear();
    for (const effect of abilityVisuals) {
      if (effect.smoke) { effect.smoke.geometry.dispose(); effect.smoke.material.dispose(); group.remove(effect.smoke); }
      if (effect.tentacle) { effect.tentacle.geometry.dispose(); effect.tentacle.material.dispose(); group.remove(effect.tentacle); }
      if (effect.wrap) { effect.wrap.geometry.dispose(); effect.wrap.material.dispose(); group.remove(effect.wrap); }
    }
    abilityVisuals.length = 0;
    if (prisonMarker) group.remove(prisonMarker);
    prisonMarker = null;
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
    showVictoryPresentation(message = "Vitória de Joker Pawn e Makemake! recrutamento disponível!", seconds = 5) {
      inputFrozen = true;
      abilityBar.style.pointerEvents = "none";
      tipsButton.disabled = true;
      if (!victoryBanner) {
        victoryBanner = document.createElement("div");
        victoryBanner.className = "black-pawn-victory-banner";
        victoryBanner.setAttribute("role", "status");
        document.body.append(victoryBanner);
      }
      if (victoryCountdownTimer !== null) globalThis.clearInterval(victoryCountdownTimer);
      let remaining = Math.max(0, Math.floor(seconds));
      const renderCountdown = () => {
        victoryBanner.textContent = remaining > 0
          ? `${message}\nA arena será encerrada em ${remaining}...`
          : `${message}\nPreparando o retorno...`;
      };
      renderCountdown();
      victoryCountdownTimer = globalThis.setInterval(() => {
        remaining -= 1;
        renderCountdown();
        if (remaining <= 0) {
          globalThis.clearInterval(victoryCountdownTimer);
          victoryCountdownTimer = null;
        }
      }, 1000);
    },
    updateAnimations,
    snapToBattleState(battle) {
      if (!battle?.pieces) return false;
      for (const piece of battle.pieces) {
        const model = pieceModels.get(piece.id);
        if (!model || piece.status !== "active") continue;
        const position = squareToWorld(piece.position, arenaFiles, arenaRanks);
        model.position.set(position.x, 0, position.z);
        model.userData.square = piece.position;
      }
      moveAnimations.clear();
      pendingRoundPresentationCallback = null;
      animationCallbacks.length = 0;
      return true;
    },
    openTips,
    closeTips,
    isTipsOpen() {
      return help.hidden === false;
    },
    gamepadCyclePiece,
    gamepadCycleDestination,
    gamepadConfirmMove,
    gamepadToggleTips,
    getGamepadSelection() {
      return { pieceId: selectedPieceId, destinations: [...legalSquares], destinationIndex: selectedDestinationIndex };
    },
    afterAnimations(callback) {
      if (typeof callback !== "function") return false;
      if (inputFrozen || moveAnimations.size > 0) animationCallbacks.push(callback);
      else callback();
      return true;
    },
    showDefeatPresentation(message, { onRestart, onExit } = {}) {
      inputFrozen = true;
      abilityBar.style.pointerEvents = "none";
      tipsButton.disabled = true;
      if (defeatOverlay) return;
      defeatOverlay = document.createElement("div");
      defeatOverlay.className = "black-pawn-defeat-overlay";
      defeatOverlay.setAttribute("role", "dialog");
      defeatOverlay.setAttribute("aria-modal", "true");
      const panel = document.createElement("div");
      panel.className = "black-pawn-defeat-overlay__panel";
      const heading = document.createElement("h2");
      heading.className = "black-pawn-defeat-overlay__title";
      heading.textContent = "VOCÊ PERDEU";
      const description = document.createElement("p");
      description.textContent = message || "Sua jogada deixou um dos protagonistas em ameaça.";
      const question = document.createElement("p");
      question.textContent = "O que deseja fazer?";
      const actions = document.createElement("div");
      actions.className = "black-pawn-defeat-overlay__actions";
      const restart = document.createElement("button");
      restart.type = "button";
      restart.textContent = "RECOMEÇAR";
      const exit = document.createElement("button");
      exit.type = "button";
      exit.textContent = "SAIR DA BATALHA";
      restart.addEventListener("click", () => { defeatOverlay?.remove(); defeatOverlay = null; onRestart?.(); }, { once: true });
      exit.addEventListener("click", () => { defeatOverlay?.remove(); defeatOverlay = null; onExit?.(); }, { once: true });
      actions.append(restart, exit);
      panel.append(heading, description, question, actions);
      defeatOverlay.append(panel);
      viewport.append(defeatOverlay);
      restart.focus();
    },
    showTimeoutPresentation(message, { onRestart, onExit } = {}) {
      inputFrozen = true;
      abilityBar.style.pointerEvents = "none";
      tipsButton.disabled = true;
      if (defeatOverlay) return;
      defeatOverlay = document.createElement("div");
      defeatOverlay.className = "black-pawn-timeout-overlay";
      defeatOverlay.setAttribute("role", "dialog");
      defeatOverlay.setAttribute("aria-modal", "true");
      const panel = document.createElement("div");
      panel.className = "black-pawn-timeout-overlay__panel";
      const heading = document.createElement("h2");
      heading.className = "black-pawn-timeout-overlay__title";
      heading.textContent = "TEMPO ESGOTADO";
      const description = document.createElement("p");
      description.textContent = message || "O tempo acabou...";
      const question = document.createElement("p");
      question.textContent = "RECOMEÇAR?";
      const actions = document.createElement("div");
      actions.className = "black-pawn-timeout-overlay__actions";
      const restart = document.createElement("button");
      restart.type = "button";
      restart.textContent = "RECOMEÇAR?";
      const exit = document.createElement("button");
      exit.type = "button";
      exit.textContent = "SAIR?";
      restart.addEventListener("click", () => { defeatOverlay?.remove(); defeatOverlay = null; onRestart?.(); }, { once: true });
      exit.addEventListener("click", () => { defeatOverlay?.remove(); defeatOverlay = null; onExit?.(); }, { once: true });
      actions.append(restart, exit);
      panel.append(heading, description, question, actions);
      defeatOverlay.append(panel);
      viewport.append(defeatOverlay);
      restart.focus();
    },
    destroy,
    clearSelection() {
      selectedPieceId = null;
      legalSquares = [];
      selectedDestinationIndex = -1;
      updateAbilityButtons(getBattle());
      for (const marker of illusionMarkers.values()) marker.visible = false;
      moveAnimations.clear();
      animationCallbacks.length = 0;
      paintSelection();
    },
  };
}
