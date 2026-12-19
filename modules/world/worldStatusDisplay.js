import { getStrengthUpgradeCost, getCharacterStrength, upgradeCharacterStrength } from "../progression/characterAttributes.js";
import { upgradeMakemakeAuraMaximum } from "../battle/makemakeAura.js?v=auraSystem03";
import {
  createCharacterProgression,
  createCharacterProgressionFromTotalXP,
  roundCharacterExperience,
  addCharacterExperience,
  getCharacterProgressionSnapshot,
  restoreCharacterProgression,
  upgradeCharacterTimeContribution,
} from "../progression/characterProgression.js?v=xpCurve10";
import {
  getInventorySnapshot,
  getInventorySlotUpgradeCost,
  upgradeInventorySlots,
  getItemStackUpgradeCost,
  getInventoryItemStackLimit,
  upgradeItemStackCapacity,
} from "../inventory/inventory.js";

/**
 * Chess RPG — HUD de economia, nível e experiência das peças.
 * Os dados são vinculados aos modelos 3D e podem ser usados pelo mapa inteiro.
 */

const displays = new WeakSet();

const REWARDS = Object.freeze({
  P: { xp: 5, gcc: 3 },
  N: { xp: 12, gcc: 8 },
  B: { xp: 12, gcc: 8 },
  R: { xp: 18, gcc: 12 },
  Q: { xp: 30, gcc: 20 },
  K: { xp: 40, gcc: 30 },
  M: { xp: 0, gcc: 0 },
});

function installStyles(document) {
  if (document.getElementById("chess-rpg-status-style")) return;
  const style = document.createElement("style");
  style.id = "chess-rpg-status-style";
  style.textContent = `
    .chess-rpg-hud {
      position: fixed; z-index: 25; top: 16px; left: 16px;
      display: flex; align-items: stretch; gap: 10px;
    }
    .chess-rpg-gcc {
      display: flex; align-items: center; gap: 9px;
      min-height: 46px; padding: 11px 14px; color: #fff0bd; background: #171d2a;
      border: 3px solid #d9b86c; box-shadow: 4px 4px 0 #090c13;
      font: 10px/1.5 "Press Start 2P", monospace;
      pointer-events: none;
    }
    .chess-rpg-gcc__coin { color: #f4c64e; font-size: 15px; }
    .chess-rpg-hud__economy {
      display: flex; flex-direction: column; align-items: stretch; gap: 6px;
    }
    .chess-rpg-followers {
      display: flex; align-items: center; gap: 8px;
      min-height: 38px; padding: 8px 12px; color: #d9f0ff; background: #171d2a;
      border: 3px solid #78a9c8; box-shadow: 4px 4px 0 #090c13;
      font: 8px/1.5 "Press Start 2P", monospace;
      pointer-events: none;
    }
    .chess-rpg-followers__icon { color: #8ed0f4; font-size: 13px; }
    .chess-rpg-bando-button { width:100%; min-height:38px; border-color:#a98bd8; color:#e8dcff; }
    .chess-rpg-bando-panel {
      position:fixed; z-index:80; inset:0; width:100vw; height:100dvh;
      max-height:100dvh; overflow:auto; padding:clamp(12px,2.5vw,30px);
      border:4px solid #a98bd8; background:rgba(12,15,25,.985);
      color:#f4f1e9; box-shadow:none; font:8px/1.8 "Press Start 2P",monospace;
      display:flex; flex-direction:column;
    }
    .chess-rpg-bando-panel[hidden] { display:none; }
    .chess-rpg-bando-panel__header { flex:0 0 auto; }
    .chess-rpg-bando-grid {
      flex:1 0 auto; align-content:start;
      grid-template-columns:repeat(auto-fill,minmax(min(100%,190px),1fr));
      gap:14px; min-height:0; padding:4px 2px 24px;
    }
    /* A prévia 3D fica numa camada intermediária: acima do fundo das cartas,
       mas abaixo dos textos e controles HTML. O cartão não cria stacking context. */
    .chess-rpg-bando-preview-layer { top:38px; bottom:76px; z-index:1; }
    .chess-rpg-bando-slot {
      position:relative; z-index:auto; min-height:230px;
      border:2px solid #a98bd8; border-radius:4px;
      background:linear-gradient(160deg,rgba(48,53,75,.30),rgba(21,26,40,.42));
      box-shadow:3px 3px 0 #070a12;
    }
    .chess-rpg-bando-slot__name,
    .chess-rpg-bando-slot__level,
    .chess-rpg-bando-slot__rename,
    .chess-rpg-bando-slot__controller { z-index:5; }
    .chess-rpg-bando-slot__rename { bottom:40px; }
    .chess-rpg-bando-slot__controller { bottom:7px; }
    .chess-rpg-bando-slot__name { top:7px; font-size:8px; }
    .chess-rpg-bando-slot__level { top:27px; font-size:7px; }
    @media (max-width:520px) {
      .chess-rpg-bando-panel { inset:0; width:100vw; height:100dvh; padding:10px; }
      .chess-rpg-bando-grid { grid-template-columns:repeat(2,minmax(0,1fr)); gap:8px; }
      .chess-rpg-bando-slot { min-height:205px; }
    }
    .chess-rpg-bando-panel[hidden] { display:none; }
    .chess-rpg-bando-panel__header {
      display:flex; align-items:center; justify-content:space-between;
      gap:12px; margin-bottom:14px; color:#e8dcff;
    }
    .chess-rpg-bando-panel__title { margin:0; font-size:11px; }
    .chess-rpg-bando-panel__controller-notice {
      margin:0 0 12px; color:#f4d995; font:7px/1.8 "Press Start 2P",monospace;
    }
    .chess-rpg-bando-panel__controller-notice:empty { display:none; }
    .chess-rpg-bando-panel__close {
      min-width:34px; min-height:34px; border:2px solid #a98bd8;
      background:#292f3c; color:#fff; cursor:pointer;
      font:10px "Press Start 2P",monospace;
    }
    .chess-rpg-bando-grid {
      position:relative; display:grid; grid-template-columns:repeat(auto-fill,minmax(132px,1fr));
      gap:10px; min-height:150px;
    }
    .chess-rpg-bando-preview-layer {
      position:absolute; inset:0; z-index:1; pointer-events:none; overflow:hidden;
    }
    .chess-rpg-bando-preview-layer canvas {
      display:block; width:100%; height:100%; pointer-events:none;
    }
    .chess-rpg-bando-slot {
      position:relative; z-index:auto; min-height:170px; overflow:hidden;
      border:2px solid rgba(169,139,216,.65); background:rgba(38,43,60,.62);
    }
    .chess-rpg-bando-slot__name,.chess-rpg-bando-slot__level {
      position:absolute; z-index:2; left:5px; right:5px; text-align:center;
      text-shadow:2px 2px #090c13; pointer-events:none;
    }
    .chess-rpg-bando-slot__name { top:6px; color:#fff0bd; font-size:7px; overflow-wrap:anywhere; }
    .chess-rpg-bando-slot__level { top:24px; color:#d6c0ff; font-size:6px; }
    .chess-rpg-bando-slot__rename,.chess-rpg-bando-slot__controller {
      position:absolute; z-index:3; left:5px; right:5px;
      min-height:27px; border:1px solid #a98bd8; background:#202838;
      color:#e8dcff; font:6px/1.4 "Press Start 2P",monospace; cursor:pointer;
    }
    .chess-rpg-bando-slot__rename { bottom:38px; }
    .chess-rpg-bando-slot__controller { bottom:6px; border-color:#78a9c8; color:#d9f0ff; }
    .chess-rpg-bando-slot__rename:disabled,.chess-rpg-bando-slot__controller:disabled { opacity:.4; cursor:not-allowed; }
    .chess-rpg-bando-slot__controller[hidden] { display:none; }
    .chess-rpg-bando-empty {
      grid-column:1/-1; padding:18px; border:2px dashed rgba(169,139,216,.45);
      color:#b9bdc8; text-align:center; line-height:2;
    }
    @media (max-width:520px) {
      .chess-rpg-bando-panel { top:68px; left:8px; width:calc(100vw - 16px); padding:10px; }
      .chess-rpg-bando-grid { grid-template-columns:repeat(2,minmax(0,1fr)); }
      .chess-rpg-bando-slot { min-height:180px; }
    }
    .chess-rpg-character-button {
      min-width: 48px; min-height: 46px; padding: 7px 10px;
      border: 3px solid #d9b86c; border-radius: 0;
      background: #171d2a; color: #fff0bd;
      box-shadow: 4px 4px 0 #090c13;
      font: 9px/1.5 "Press Start 2P", monospace;
      cursor: pointer; pointer-events: auto;
    }
    .chess-rpg-inventory-button { font-size: 7px; }
    .chess-rpg-character-button:hover,
    .chess-rpg-character-button[aria-expanded="true"] {
      background: #343d50; border-color: #f4d995;
    }
    .chess-rpg-character-button:focus-visible,
    .chess-rpg-character-panel button:focus-visible {
      outline: 3px solid #f4d995; outline-offset: 3px;
    }
    .chess-rpg-character-panel {
      position: fixed; z-index: 26; top: 76px; left: 16px;
      width: min(430px, calc(100vw - 32px)); max-height: min(70vh, 520px);
      overflow: auto; padding: 18px;
      border: 3px solid #d9b86c; background: #171d2a; color: #f4f1e9;
      box-shadow: 5px 5px 0 #090c13;
      font: 9px/1.8 "Press Start 2P", monospace;
    }
    .chess-rpg-character-panel[hidden] { display: none; }
    .chess-rpg-character-panel__header {
      display: flex; align-items: center; justify-content: space-between; gap: 12px;
      margin-bottom: 14px; color: #f4d995;
    }
    .chess-rpg-character-panel__title { margin: 0; font-size: 10px; line-height: 1.8; }
    .chess-rpg-character-panel__close {
      min-width: 34px; min-height: 34px; border: 2px solid #9b8356;
      background: #292f3c; color: #fff; cursor: pointer;
      font: 10px "Press Start 2P", monospace;
    }
    .chess-rpg-character-panel__placeholder {
      margin: 0; padding: 12px; border: 2px dashed rgba(217,184,108,.45);
      color: #b9bdc8; line-height: 2;
    }
    .chess-rpg-character-panel__identity {
      margin: 0 0 12px; color: #f4d995; font-size: 9px; line-height: 2;
    }
    .chess-rpg-character-panel__stats {
      display: grid; grid-template-columns: minmax(0, 1fr) auto;
      gap: 8px 14px; margin: 0; padding: 12px;
      border: 2px solid rgba(217,184,108,.45); background: #202838;
    }
    .chess-rpg-character-panel__stats dt { color: #b9bdc8; }
    .chess-rpg-character-panel__stats dd {
      margin: 0; color: #fff0bd; text-align: right; overflow-wrap: anywhere;
    }
    .chess-rpg-character-panel__xp { color: #78d69d !important; }
    .chess-rpg-character-panel__upgrades {
      margin-top: 14px; padding-top: 12px;
      border-top: 2px solid rgba(217,184,108,.45);
    }
    .chess-rpg-character-panel__section-title {
      margin: 0 0 10px; color: #f4d995; font-size: 9px;
    }
    .chess-rpg-character-panel__upgrade-row {
      display: flex; align-items: center; justify-content: space-between;
      gap: 10px; margin-bottom: 10px; color: #b9bdc8;
    }
    .chess-rpg-character-panel__upgrade-value { color: #fff0bd; text-align: right; }
    .chess-rpg-character-panel__upgrade-button {
      width: 100%; min-height: 38px; padding: 8px;
      border: 2px solid #d9b86c; background: #343d50; color: #fff0bd;
      font: 8px/1.6 "Press Start 2P", monospace; cursor: pointer;
    }
    .chess-rpg-character-panel__upgrade-button:disabled {
      opacity: .45; cursor: not-allowed;
    }
    .chess-rpg-character-panel__upgrade-message {
      min-height: 1.6em; margin: 8px 0 0; color: #b9bdc8;
      font-size: 7px; overflow-wrap: anywhere;
    }
    .chess-rpg-inventory {
      margin-top: 14px; padding-top: 12px;
      border-top: 2px solid rgba(217,184,108,.45);
    }
    .chess-rpg-inventory__slot {
      display: flex; align-items: center; justify-content: space-between;
      gap: 8px; margin: 7px 0; padding: 7px;
      background: #202838; border: 1px solid rgba(217,184,108,.35);
      color: #fff0bd; font-size: 7px;
    }
    .chess-rpg-inventory__drop {
      padding: 6px 8px; border: 2px solid #d9b86c;
      background: #343d50; color: #fff0bd; cursor: pointer;
      font: 7px/1.4 "Press Start 2P", monospace;
    }
    .chess-rpg-inventory__drop:disabled { opacity: .45; cursor: not-allowed; }
    .chess-rpg-piece-status {
      position: fixed; z-index: 24; min-width: 112px; max-width: 190px;
      padding: 5px 7px; color: #fff5db; text-align: center;
      background: rgba(16, 19, 27, .92); border: 2px solid #d9b86c;
      box-shadow: 3px 3px 0 #090c13; pointer-events: none;
      font: 7px/1.6 "Press Start 2P", monospace;
      transform: translate(-50%, -100%); image-rendering: pixelated;
    }
    .chess-rpg-piece-status__name { display:block; margin-bottom:4px; }
    .chess-rpg-piece-status__level { display:block; color:#f4d995; margin-bottom:4px; }
    .chess-rpg-piece-status__bar {
      height: 6px; overflow:hidden; background:#383d49;
      border:1px solid #080b10;
    }
    .chess-rpg-piece-status__fill { height:100%; width:0; background:#58c987; }
    .chess-rpg-piece-status[hidden] { display:none; }

    /* Camadas isoladas: canvas 3D atrás dos cartões; controles sempre opacos e acima. */
    .chess-rpg-bando-grid { position:relative; isolation:isolate; }
    .chess-rpg-bando-preview-layer {
      position:absolute; inset:0; z-index:0 !important;
      pointer-events:none; overflow:hidden;
    }
    .chess-rpg-bando-preview-layer canvas {
      display:block; width:100%; height:100%; pointer-events:none;
    }
    .chess-rpg-bando-slot {
      position:relative; z-index:1 !important; min-height:230px;
      overflow:hidden; background:rgba(25,30,45,.94) !important;
      isolation:isolate;
    }
    .chess-rpg-bando-slot__name,
    .chess-rpg-bando-slot__level { position:absolute; z-index:4 !important; }
    .chess-rpg-bando-slot__rename,
    .chess-rpg-bando-slot__controller {
      position:absolute; z-index:5 !important;
      background:#171d2a !important; opacity:1 !important;
      box-shadow:0 0 0 2px rgba(9,12,19,.9);
    }
    @media (max-width:520px) {
      .chess-rpg-bando-panel {
        inset:0 !important; top:0 !important; left:0 !important;
        width:100vw !important; height:100dvh !important;
        max-height:100dvh !important; padding:10px !important;
      }
      .chess-rpg-bando-grid { grid-template-columns:repeat(2,minmax(0,1fr)); gap:8px; }
      .chess-rpg-bando-slot { min-height:205px; }
    }

    /* Bando medieval: retrato 3D e área de comandos são regiões independentes. */
    .chess-rpg-bando-panel {
      inset: 0 !important; width: 100vw !important; height: 100dvh !important;
      max-height: 100dvh !important; overflow: auto !important;
      padding: clamp(14px, 2.2vw, 30px) !important;
      border: 5px ridge #9b713b !important;
      background:
        radial-gradient(ellipse at 50% 0%, rgba(115,78,35,.22), transparent 58%),
        linear-gradient(145deg, #21170f 0%, #302116 48%, #19130e 100%) !important;
      color: #f2dfb2 !important;
      font: 14px/1.5 Georgia, "Times New Roman", serif !important;
      box-shadow: inset 0 0 0 3px #120d08, inset 0 0 42px rgba(0,0,0,.55) !important;
    }
    .chess-rpg-bando-panel__header {
      padding: 8px 10px 14px !important;
      border-bottom: 2px solid #9b713b;
      margin-bottom: 12px !important;
    }
    .chess-rpg-bando-panel__title {
      color: #f5d99b !important;
      font: bold clamp(20px, 2.2vw, 30px)/1.2 Georgia, "Times New Roman", serif !important;
      letter-spacing: .12em;
      text-shadow: 2px 2px #100a05;
    }
    .chess-rpg-bando-panel__controller-notice {
      color: #e8c77f !important;
      font: bold 13px/1.5 Georgia, "Times New Roman", serif !important;
    }
    .chess-rpg-bando-panel__close {
      min-width: 42px !important; min-height: 42px !important;
      border: 2px ridge #c39a58 !important; border-radius: 3px;
      background: linear-gradient(#68472a,#382516) !important;
      color: #fff0ce !important; font: bold 18px Georgia,serif !important;
    }
    .chess-rpg-bando-grid {
      grid-template-columns: repeat(auto-fill, minmax(min(100%, 250px), 1fr)) !important;
      align-content: start; gap: 18px !important;
      padding: 6px 4px 28px !important;
    }
    .chess-rpg-bando-slot {
      display: grid !important;
      grid-template-rows: minmax(170px, 1fr) auto !important;
      gap: 0 !important;
      min-width: 0; min-height: 0 !important;
      padding: 9px !important;
      overflow: visible !important;
      border: 3px ridge #a77b43 !important;
      border-radius: 5px !important;
      background: linear-gradient(145deg, rgba(76,51,29,.96), rgba(35,24,16,.98)) !important;
      box-shadow: 0 5px 0 #100b07, inset 0 0 0 1px rgba(255,220,155,.16) !important;
      isolation: isolate;
    }
    .chess-rpg-bando-slot__portrait {
      position: relative; z-index: 1;
      min-height: 170px; overflow: hidden;
      border: 2px solid #c29a5e;
      border-radius: 3px;
      background:
        radial-gradient(ellipse at 50% 42%, rgba(180,139,78,.24), transparent 66%),
        linear-gradient(180deg, rgba(22,17,12,.24), rgba(12,9,6,.58));
      box-shadow: inset 0 0 18px rgba(0,0,0,.55);
    }
    .chess-rpg-bando-slot__options {
      position: relative; z-index: 2;
      display: grid; grid-template-columns: 1fr 1fr;
      gap: 8px; margin-top: 9px; padding: 11px;
      border: 2px ridge #9c7442; border-radius: 3px;
      background: linear-gradient(145deg, #342416, #21170f);
      box-shadow: inset 0 0 12px rgba(0,0,0,.4);
    }
    .chess-rpg-bando-slot__name,
    .chess-rpg-bando-slot__level {
      position: static !important; grid-column: 1 / -1;
      display: block; text-align: center;
      text-shadow: 1px 2px #100a05 !important;
      overflow-wrap: anywhere;
    }
    .chess-rpg-bando-slot__name {
      color: #ffe5b1 !important; font: bold 17px/1.2 Georgia,serif !important;
    }
    .chess-rpg-bando-slot__level {
      color: #d9b77c !important; font: 12px/1.2 Georgia,serif !important;
      margin-top: -3px;
    }
    .chess-rpg-bando-slot__rename,
    .chess-rpg-bando-slot__controller {
      position: static !important; inset: auto !important;
      grid-column: span 1; width: 100%; min-width: 0;
      min-height: 42px !important; padding: 7px 5px;
      border: 2px ridge #c39a58 !important; border-radius: 3px;
      background: linear-gradient(#684a2b,#3a2818) !important;
      color: #ffebc5 !important; opacity: 1 !important;
      box-shadow: 0 3px 0 #130d08 !important;
      font: bold 12px/1.25 Georgia, "Times New Roman", serif !important;
      text-shadow: 1px 1px #1b1008;
      cursor: pointer;
    }
    .chess-rpg-bando-slot__controller { border-color: #9eaa8b !important; }
    .chess-rpg-bando-slot__rename:hover,
    .chess-rpg-bando-slot__controller:hover {
      filter: brightness(1.2);
    }
    .chess-rpg-bando-slot__rename:disabled,
    .chess-rpg-bando-slot__controller:disabled {
      opacity: .5 !important; cursor: not-allowed;
    }
    .chess-rpg-bando-slot__controller[hidden] { display: none !important; }
    .chess-rpg-bando-preview-layer {
      z-index: 3 !important; pointer-events: none; overflow: hidden;
    }
    .chess-rpg-bando-preview-layer canvas {
      pointer-events: none; display: block; width: 100%; height: 100%;
    }
    .chess-rpg-bando-empty {
      grid-column: 1 / -1; padding: 28px;
      border: 2px dashed #a77b43; color: #e5c996;
      background: rgba(24,16,10,.65);
      text-align: center; font: 17px Georgia,serif;
    }
    @media (max-width: 640px) {
      .chess-rpg-bando-panel { padding: 10px !important; }
      .chess-rpg-bando-grid { grid-template-columns: repeat(2,minmax(0,1fr)) !important; gap: 9px !important; }
      .chess-rpg-bando-slot { padding: 6px !important; grid-template-rows: minmax(125px,1fr) auto !important; }
      .chess-rpg-bando-slot__portrait { min-height: 125px; }
      .chess-rpg-bando-slot__options { gap: 6px; padding: 7px; }
      .chess-rpg-bando-slot__name { font-size: 14px !important; }
      .chess-rpg-bando-slot__rename,.chess-rpg-bando-slot__controller { min-height: 40px !important; font-size: 11px !important; }
    }
    @media (max-width: 360px) {
      .chess-rpg-bando-grid { grid-template-columns: 1fr !important; }
    }

  `;
  document.head.appendChild(style);
}

function validate(display) {
  if (!display || !displays.has(display) || display.status !== "active") {
    throw new TypeError("HUD de status inválido ou encerrado.");
  }
}

export function setWorldStatusBattleMode(display, active) {
  validate(display);
  const battleMode = Boolean(active);
  display.battleMode = battleMode;
  display.hud.style.display = battleMode ? "none" : "";
  if (battleMode) {
    display.setPanelOpen(false);
    display.setInventoryPanelOpen(false);
    display.setBandoPanelOpen(false);
    display.characterPanel.hidden = true;
    display.inventoryPanel.hidden = true;
    display.bandoPanel.hidden = true;
    display.characterButton.setAttribute("aria-expanded", "false");
    display.inventoryButton.setAttribute("aria-expanded", "false");
    display.bandoButton.setAttribute("aria-expanded", "false");
  }
  return battleMode;
}

export function createWorldStatusDisplay({ THREE, root, camera, renderer, initialGCC = 0 }) {
  if (!THREE?.Vector3 || !root?.ownerDocument || !camera || !renderer?.domElement) {
    throw new TypeError("Three.js, root, câmera e renderer são necessários para o HUD.");
  }
  const document = root.ownerDocument;
  installStyles(document);
  const hud = document.createElement("div");
  hud.className = "chess-rpg-hud";

  const currency = document.createElement("div");
  currency.className = "chess-rpg-gcc";
  currency.setAttribute("aria-live", "polite");
  const coin = document.createElement("span");
  coin.className = "chess-rpg-gcc__coin";
  coin.textContent = "●";
  const amount = document.createElement("span");
  currency.append(coin, amount);

  const economy = document.createElement("div");
  economy.className = "chess-rpg-hud__economy";
  const followers = document.createElement("div");
  followers.className = "chess-rpg-followers";
  followers.setAttribute("aria-live", "polite");
  const followersIcon = document.createElement("span");
  followersIcon.className = "chess-rpg-followers__icon";
  followersIcon.textContent = "♟";
  const followersAmount = document.createElement("span");
  followersAmount.textContent = "Seguidores: 0";
  followers.append(followersIcon, followersAmount);
  const bandoButton = document.createElement("button");
  bandoButton.type = "button";
  bandoButton.className = "chess-rpg-character-button chess-rpg-bando-button";
  bandoButton.textContent = "♟ BANDO";
  bandoButton.setAttribute("aria-label", "Abrir painel do Bando");
  bandoButton.setAttribute("aria-controls", "chess-rpg-bando-panel");
  bandoButton.setAttribute("aria-expanded", "false");

  economy.append(currency, followers, bandoButton);

  const bandoPanel = document.createElement("section");
  bandoPanel.id = "chess-rpg-bando-panel";
  bandoPanel.className = "chess-rpg-bando-panel";
  bandoPanel.hidden = true;
  bandoPanel.setAttribute("role", "region");
  const bandoHeader = document.createElement("div");
  bandoHeader.className = "chess-rpg-bando-panel__header";
  const bandoTitle = document.createElement("h2");
  bandoTitle.className = "chess-rpg-bando-panel__title";
  bandoTitle.textContent = "BANDO • 0 CONTROLES";
  const bandoCloseButton = document.createElement("button");
  bandoCloseButton.type = "button";
  bandoCloseButton.className = "chess-rpg-bando-panel__close";
  bandoCloseButton.textContent = "X";
  bandoCloseButton.setAttribute("aria-label", "Fechar painel do Bando");
  bandoHeader.append(bandoTitle, bandoCloseButton);
  const bandoControllerNotice = document.createElement("p");
  bandoControllerNotice.className = "chess-rpg-bando-panel__controller-notice";
  const bandoGrid = document.createElement("div");
  bandoGrid.className = "chess-rpg-bando-grid";
  const bandoPreviewLayer = document.createElement("div");
  bandoPreviewLayer.className = "chess-rpg-bando-preview-layer";
  bandoGrid.appendChild(bandoPreviewLayer);
  bandoPanel.append(bandoHeader, bandoControllerNotice, bandoGrid);

  const characterButton = document.createElement("button");
  characterButton.type = "button";
  characterButton.className = "chess-rpg-character-button";
  characterButton.textContent = "PEÇA";
  characterButton.setAttribute("aria-label", "Abrir painel da peça controlada");
  characterButton.setAttribute("aria-controls", "chess-rpg-character-panel");
  characterButton.setAttribute("aria-expanded", "false");
  characterButton.title = "Informações da peça";

  const characterPanel = document.createElement("section");
  characterPanel.id = "chess-rpg-character-panel";
  characterPanel.className = "chess-rpg-character-panel";
  characterPanel.hidden = true;
  characterPanel.setAttribute("role", "region");
  characterPanel.setAttribute("aria-labelledby", "chess-rpg-character-panel-title");

  const panelHeader = document.createElement("div");
  panelHeader.className = "chess-rpg-character-panel__header";
  const panelTitle = document.createElement("h2");
  panelTitle.id = "chess-rpg-character-panel-title";
  panelTitle.className = "chess-rpg-character-panel__title";
  panelTitle.textContent = "INFORMAÇÕES DA PEÇA";
  const closeButton = document.createElement("button");
  closeButton.type = "button";
  closeButton.className = "chess-rpg-character-panel__close";
  closeButton.textContent = "X";
  closeButton.setAttribute("aria-label", "Fechar painel da peça");
  panelHeader.append(panelTitle, closeButton);

  const identity = document.createElement("p");
  identity.className = "chess-rpg-character-panel__identity";
  identity.textContent = "PERSONAGEM CONTROLADO";

  const stats = document.createElement("dl");
  stats.className = "chess-rpg-character-panel__stats";
  const statNodes = {};
  const statLabels = [
    ["name", "Nome da peça:"],
    ["type", "Tipo de peça:"],
    ["level", "Nível:"],
    ["xp", "XP:"],
    ["masteryPoints", "Maestria:"],
    ["strength", "Força:"],
  ];

  for (const [key, label] of statLabels) {
    const term = document.createElement("dt");
    term.textContent = label;
    const value = document.createElement("dd");
    value.dataset.stat = key;
    if (key === "xp") value.className = "chess-rpg-character-panel__xp";
    value.textContent = key === "name" || key === "type" ? "—" : "0";
    stats.append(term, value);
    statNodes[key] = value;
  }

  const upgrades = document.createElement("section");
  upgrades.className = "chess-rpg-character-panel__upgrades";
  const upgradesTitle = document.createElement("h3");
  upgradesTitle.className = "chess-rpg-character-panel__section-title";
  upgradesTitle.textContent = "MELHORIAS";
  const slotsRow = document.createElement("div");
  slotsRow.className = "chess-rpg-character-panel__upgrade-row";
  const slotsLabel = document.createElement("span");
  slotsLabel.textContent = "Quantidade máx. de Slots:";
  const slotsValue = document.createElement("strong");
  slotsValue.className = "chess-rpg-character-panel__upgrade-value";
  slotsRow.append(slotsLabel, slotsValue);

  const slotsCostRow = document.createElement("div");
  slotsCostRow.className = "chess-rpg-character-panel__upgrade-row";
  const slotsCostLabel = document.createElement("span");
  slotsCostLabel.textContent = "Custo:";
  const slotsCostValue = document.createElement("strong");
  slotsCostValue.className = "chess-rpg-character-panel__upgrade-value";
  slotsCostRow.append(slotsCostLabel, slotsCostValue);

  const upgradeSlotsButton = document.createElement("button");
  upgradeSlotsButton.type = "button";
  upgradeSlotsButton.className = "chess-rpg-character-panel__upgrade-button";
  upgradeSlotsButton.textContent = "MELHORAR SLOTS";
  const upgradeMessage = document.createElement("p");
  upgradeMessage.className = "chess-rpg-character-panel__upgrade-message";
  upgradeMessage.setAttribute("aria-live", "polite");
  upgrades.append(upgradesTitle, slotsRow, slotsCostRow, upgradeSlotsButton, upgradeMessage);

  const strengthRow = document.createElement("div");
  strengthRow.className = "chess-rpg-character-panel__upgrade-row";
  const strengthLabel = document.createElement("span");
  strengthLabel.textContent = "Força:";
  const strengthValue = document.createElement("strong");
  strengthValue.className = "chess-rpg-character-panel__upgrade-value";
  strengthRow.append(strengthLabel, strengthValue);

  const strengthCostRow = document.createElement("div");
  strengthCostRow.className = "chess-rpg-character-panel__upgrade-row";
  const strengthCostLabel = document.createElement("span");
  strengthCostLabel.textContent = "Custo:";
  const strengthCostValue = document.createElement("strong");
  strengthCostValue.className = "chess-rpg-character-panel__upgrade-value";
  strengthCostRow.append(strengthCostLabel, strengthCostValue);

  const upgradeStrengthButton = document.createElement("button");
  upgradeStrengthButton.type = "button";
  upgradeStrengthButton.className = "chess-rpg-character-panel__upgrade-button";
  upgradeStrengthButton.textContent = "MELHORAR FORÇA";
  const strengthMessage = document.createElement("p");
  strengthMessage.className = "chess-rpg-character-panel__upgrade-message";
  strengthMessage.setAttribute("aria-live", "polite");
  upgrades.append(strengthRow, strengthCostRow, upgradeStrengthButton, strengthMessage);

  const timeTitle = document.createElement("h3");
  timeTitle.className = "chess-rpg-character-panel__section-title";
  timeTitle.textContent = "TEMPO COMPARTILHADO";
  const timeValueRow = document.createElement("div");
  timeValueRow.className = "chess-rpg-character-panel__upgrade-row";
  const timeValueLabel = document.createElement("span");
  timeValueLabel.textContent = "Contribuição atual:";
  const timeValue = document.createElement("strong");
  timeValue.className = "chess-rpg-character-panel__upgrade-value";
  timeValueRow.append(timeValueLabel, timeValue);
  const timeCostRow = document.createElement("div");
  timeCostRow.className = "chess-rpg-character-panel__upgrade-row";
  const timeCostLabel = document.createElement("span");
  timeCostLabel.textContent = "Custo da próxima melhoria:";
  const timeCostValue = document.createElement("strong");
  timeCostValue.className = "chess-rpg-character-panel__upgrade-value";
  timeCostRow.append(timeCostLabel, timeCostValue);
  const upgradeTimeButton = document.createElement("button");
  upgradeTimeButton.type = "button";
  upgradeTimeButton.className = "chess-rpg-character-panel__upgrade-button";
  upgradeTimeButton.textContent = "AUMENTAR TEMPO";
  const timeMessage = document.createElement("p");
  timeMessage.className = "chess-rpg-character-panel__upgrade-message";
  timeMessage.setAttribute("aria-live", "polite");
  upgrades.append(timeTitle, timeValueRow, timeCostRow, upgradeTimeButton, timeMessage);

  const auraSection = document.createElement("section");
  auraSection.className = "chess-rpg-character-panel__upgrades";
  auraSection.hidden = true;
  const auraTitle = document.createElement("h3");
  auraTitle.className = "chess-rpg-character-panel__section-title";
  auraTitle.textContent = "TRIBUTO EXCLUSIVO — MÁGICO";
  const auraValueRow = document.createElement("div");
  auraValueRow.className = "chess-rpg-character-panel__upgrade-row";
  const auraValueLabel = document.createElement("span");
  auraValueLabel.textContent = "Aura máxima:";
  const auraValue = document.createElement("strong");
  auraValue.className = "chess-rpg-character-panel__upgrade-value";
  auraValueRow.append(auraValueLabel, auraValue);
  const auraLevelRow = document.createElement("div");
  auraLevelRow.className = "chess-rpg-character-panel__upgrade-row";
  const auraLevelLabel = document.createElement("span");
  auraLevelLabel.textContent = "Nível de Aura:";
  const auraLevelValue = document.createElement("strong");
  auraLevelValue.className = "chess-rpg-character-panel__upgrade-value";
  auraLevelRow.append(auraLevelLabel, auraLevelValue);
  const auraCostRow = document.createElement("div");
  auraCostRow.className = "chess-rpg-character-panel__upgrade-row";
  const auraCostLabel = document.createElement("span");
  auraCostLabel.textContent = "Custo:";
  const auraCostValue = document.createElement("strong");
  auraCostValue.className = "chess-rpg-character-panel__upgrade-value";
  auraCostValue.textContent = "1 Ponto de Maestria";
  auraCostRow.append(auraCostLabel, auraCostValue);
  const upgradeAuraButton = document.createElement("button");
  upgradeAuraButton.type = "button";
  upgradeAuraButton.className = "chess-rpg-character-panel__upgrade-button";
  upgradeAuraButton.textContent = "AUMENTAR AURA MÁXIMA";
  const auraMessage = document.createElement("p");
  auraMessage.className = "chess-rpg-character-panel__upgrade-message";
  auraMessage.setAttribute("aria-live", "polite");
  auraSection.append(auraTitle, auraValueRow, auraLevelRow, auraCostRow, upgradeAuraButton, auraMessage);

  const stackTitle = document.createElement("h3");
  stackTitle.className = "chess-rpg-character-panel__section-title";
  stackTitle.textContent = "ACÚMULO DE ITENS";
  const stackSelect = document.createElement("select");
  stackSelect.className = "chess-rpg-character-panel__upgrade-button";
  stackSelect.setAttribute("aria-label", "Selecionar item para melhorar o acúmulo");
  stackSelect.addEventListener("change", () => renderCharacterPanel(display));
  const stackValueRow = document.createElement("div");
  stackValueRow.className = "chess-rpg-character-panel__upgrade-row";
  const stackValueLabel = document.createElement("span");
  stackValueLabel.textContent = "Limite por slot:";
  const stackValue = document.createElement("strong");
  stackValue.className = "chess-rpg-character-panel__upgrade-value";
  stackValueRow.append(stackValueLabel, stackValue);
  const stackCostRow = document.createElement("div");
  stackCostRow.className = "chess-rpg-character-panel__upgrade-row";
  const stackCostLabel = document.createElement("span");
  stackCostLabel.textContent = "Custo:";
  const stackCostValue = document.createElement("strong");
  stackCostValue.className = "chess-rpg-character-panel__upgrade-value";
  stackCostRow.append(stackCostLabel, stackCostValue);
  const upgradeStackButton = document.createElement("button");
  upgradeStackButton.type = "button";
  upgradeStackButton.className = "chess-rpg-character-panel__upgrade-button";
  upgradeStackButton.textContent = "MELHORAR ACÚMULO";
  const stackMessage = document.createElement("p");
  stackMessage.className = "chess-rpg-character-panel__upgrade-message";
  stackMessage.setAttribute("aria-live", "polite");
  upgrades.append(stackTitle, stackSelect, stackValueRow, stackCostRow, upgradeStackButton, stackMessage);

  const inventorySection = document.createElement("section");
  inventorySection.className = "chess-rpg-inventory";
  const inventoryTitle = document.createElement("h3");
  inventoryTitle.className = "chess-rpg-character-panel__section-title";
  inventoryTitle.textContent = "INVENTÁRIO DE MÃO";
  const inventoryWeightRow = document.createElement("div");
  inventoryWeightRow.className = "chess-rpg-character-panel__upgrade-row";
  const inventoryWeightLabel = document.createElement("span");
  inventoryWeightLabel.textContent = "Peso total:";
  const inventoryWeightValue = document.createElement("strong");
  inventoryWeightValue.className = "chess-rpg-character-panel__upgrade-value";
  inventoryWeightRow.append(inventoryWeightLabel, inventoryWeightValue);
  const inventorySlots = document.createElement("div");
  inventorySlots.className = "chess-rpg-inventory__slots";
  const inventoryMessage = document.createElement("p");
  inventoryMessage.className = "chess-rpg-character-panel__upgrade-message";
  inventorySection.append(inventoryTitle, inventoryWeightRow, inventorySlots, inventoryMessage);

  const inventoryButton = document.createElement("button");
  inventoryButton.type = "button";
  inventoryButton.className = "chess-rpg-character-button chess-rpg-inventory-button";
  inventoryButton.textContent = "INVENTÁRIO";
  inventoryButton.setAttribute("aria-label", "Abrir inventário da peça controlada");
  inventoryButton.setAttribute("aria-controls", "chess-rpg-inventory-panel");
  inventoryButton.setAttribute("aria-expanded", "false");

  const menuButton = document.createElement("button");
  menuButton.type = "button";
  menuButton.className = "chess-rpg-character-button chess-rpg-menu-button";
  menuButton.textContent = "MENU";
  menuButton.setAttribute("aria-label", "Abrir menu da aventura");

  const inventoryPanel = document.createElement("section");
  inventoryPanel.id = "chess-rpg-inventory-panel";
  inventoryPanel.className = "chess-rpg-character-panel";
  inventoryPanel.hidden = true;
  inventoryPanel.setAttribute("role", "region");
  inventoryPanel.setAttribute("aria-labelledby", "chess-rpg-inventory-panel-title");

  const inventoryHeader = document.createElement("div");
  inventoryHeader.className = "chess-rpg-character-panel__header";
  const inventoryPanelTitle = document.createElement("h2");
  inventoryPanelTitle.id = "chess-rpg-inventory-panel-title";
  inventoryPanelTitle.className = "chess-rpg-character-panel__title";
  inventoryPanelTitle.textContent = "INVENTÁRIO DA PEÇA";
  const inventoryCloseButton = document.createElement("button");
  inventoryCloseButton.type = "button";
  inventoryCloseButton.className = "chess-rpg-character-panel__close";
  inventoryCloseButton.textContent = "X";
  inventoryCloseButton.setAttribute("aria-label", "Fechar inventário");
  inventoryHeader.append(inventoryPanelTitle, inventoryCloseButton);

  const inventoryUpgrades = document.createElement("section");
  inventoryUpgrades.className = "chess-rpg-character-panel__upgrades";
  inventoryUpgrades.append(
    slotsRow, slotsCostRow, upgradeSlotsButton, upgradeMessage,
    stackTitle, stackSelect, stackValueRow, stackCostRow, upgradeStackButton, stackMessage
  );

  // Melhorias de força e tempo pertencem à peça; slots e acúmulo pertencem ao inventário.
  upgrades.replaceChildren(
    upgradesTitle,
    strengthRow, strengthCostRow, upgradeStrengthButton, strengthMessage,
    timeTitle, timeValueRow, timeCostRow, upgradeTimeButton, timeMessage,
    auraSection
  );
  characterPanel.append(panelHeader, identity, stats, upgrades);
  inventoryPanel.append(inventoryHeader, inventoryUpgrades, inventorySection);

  const setInventoryPanelOpen = (open) => {
    inventoryPanel.hidden = !open;
    inventoryButton.setAttribute("aria-expanded", String(open));
    inventoryButton.setAttribute("aria-label", open
      ? "Fechar inventário da peça controlada"
      : "Abrir inventário da peça controlada");
  };

  const setPanelOpen = (open) => {
    characterPanel.hidden = !open;
    if (open) setInventoryPanelOpen(false);
    characterButton.setAttribute("aria-expanded", String(open));
    characterButton.setAttribute(
      "aria-label",
      open ? "Fechar painel da peça controlada" : "Abrir painel da peça controlada"
    );
  };

  const setBandoPanelOpen = (open) => {
    bandoPanel.hidden = !open;
    if (open) {
      setPanelOpen(false);
      setInventoryPanelOpen(false);
      syncBandoSlots(display);
    }
    bandoButton.setAttribute("aria-expanded", String(open));
  };

  inventorySlots.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-drop-slot]");
    if (!button || !display.activeCharacterId || typeof display.onDropInventoryItem !== "function") return;
    event.stopPropagation();
    const slotIndex = Number(button.dataset.dropSlot);
    const inventory = display.getInventory?.(display.activeCharacterId);
    const slot = inventory?.slots?.[slotIndex];
    if (!slot) return;
    const result = display.onDropInventoryItem(display.activeCharacterId, slot.itemId, slot.quantity, slotIndex);
    display.inventoryMessage.textContent = result?.message ?? (
      result?.removed > 0 ? "Item descartado no chão." : "Não foi possível descartar o item."
    );
    renderCharacterPanel(display);
  });

  upgradeStrengthButton.addEventListener("click", (event) => {
    event.stopPropagation();
    if (!display.activeCharacterId || typeof display.onUpgradeStrength !== "function") return;
    const result = display.onUpgradeStrength(display.activeCharacterId);
    display.strengthMessage.textContent = result?.message ?? (
      result?.success ? "Força melhorada!" : "Não foi possível melhorar a força."
    );
    renderCharacterPanel(display);
  });

  upgradeSlotsButton.addEventListener("click", (event) => {
    event.stopPropagation();
    if (!display.activeCharacterId || typeof display.onUpgradeSlots !== "function") return;
    const result = display.onUpgradeSlots(display.activeCharacterId);
    display.upgradeMessage.textContent = result?.message ?? (
      result?.success ? "Melhoria aplicada!" : "Não foi possível melhorar os slots."
    );
    renderCharacterPanel(display);
  });

  upgradeTimeButton.addEventListener("click", (event) => {
    event.stopPropagation();
    if (!display.activeCharacterId || typeof display.onUpgradeTimeContribution !== "function") return;
    const result = display.onUpgradeTimeContribution(display.activeCharacterId);
    display.timeMessage.textContent = result?.message ?? (
      result?.success ? "Tempo compartilhado aumentado!" : "Não foi possível melhorar o tempo."
    );
    renderCharacterPanel(display);
  });

  upgradeAuraButton.addEventListener("click", (event) => {
    event.stopPropagation();
    const entry = display.entries.get(display.activeCharacterId);
    if (!entry || entry.id !== "makemake") return;
    try {
      const result = upgradeMakemakeAuraMaximum({
        aura: 0,
        maximum: entry.auraMaximum ?? 10,
        level: entry.auraMaximumLevel ?? 0,
        mastery: entry.masteryPoints,
      });
      entry.masteryPoints = result.mastery;
      entry.auraMaximum = result.maximum;
      entry.auraMaximumLevel = result.level;
      display.auraMessage.textContent = `Aura máxima aumentada para ${result.maximum}. Foi gasto 1 Ponto de Maestria.`;
    } catch (error) {
      display.auraMessage.textContent = error.message;
    }
    renderCharacterPanel(display);
  });

  upgradeStackButton.addEventListener("click", (event) => {
    event.stopPropagation();
    if (!display.activeCharacterId || typeof display.onUpgradeItemStack !== "function") return;
    const itemId = stackSelect.value;
    if (!itemId) return;
    const result = display.onUpgradeItemStack(display.activeCharacterId, itemId);
    display.stackMessage.textContent = result?.message ?? (
      result?.success ? "Acúmulo melhorado!" : "Não foi possível melhorar o acúmulo."
    );
    renderCharacterPanel(display);
  });

  menuButton.addEventListener("click", (event) => {
    event.stopPropagation();
    display.onOpenMenu?.();
  });
  inventoryButton.addEventListener("click", (event) => {
    event.stopPropagation();
    renderCharacterPanel(display);
    const open = inventoryPanel.hidden;
    if (open) setPanelOpen(false);
    setInventoryPanelOpen(open);
  });
  inventoryCloseButton.addEventListener("click", (event) => {
    event.stopPropagation();
    setInventoryPanelOpen(false);
    inventoryButton.focus();
  });

  characterButton.addEventListener("click", (event) => {
    event.stopPropagation();
    renderCharacterPanel(display);
    setPanelOpen(characterPanel.hidden);
  });
  closeButton.addEventListener("click", (event) => {
    event.stopPropagation();
    setPanelOpen(false);
    characterButton.focus();
  });
  bandoButton.addEventListener("click", (event) => {
    event.stopPropagation();
    setBandoPanelOpen(bandoPanel.hidden);
  });
  bandoCloseButton.addEventListener("click", (event) => {
    event.stopPropagation();
    setBandoPanelOpen(false);
    bandoButton.focus();
  });

  hud.append(economy, characterButton, inventoryButton, menuButton);
  root.append(hud, characterPanel, inventoryPanel, bandoPanel);

  const display = {
    THREE, root, camera, renderer, hud, currency, amount, followers, followersAmount,
    characterButton, characterPanel, setPanelOpen, inventoryButton, inventoryPanel, setInventoryPanelOpen, menuButton, onOpenMenu: null, statNodes,
    bandoButton, bandoPanel, bandoTitle, bandoControllerNotice, bandoGrid, bandoPreviewLayer, setBandoPanelOpen,
    bandoMembers: [], bandoSlots: new Map(), bandoPreviewRenderer: null,
    bandoPreviewScene: null, bandoPreviewCamera: null, bandoPreviewLight: null,
    slotsValue, slotsCostValue, upgradeSlotsButton, upgradeMessage,
    strengthValue, strengthCostValue, upgradeStrengthButton,
    strengthMessage, getMovementStats: null, onUpgradeStrength: null,
    stackSelect, stackValue, stackCostValue, upgradeStackButton, stackMessage,
    timeValue, timeCostValue, upgradeTimeButton, timeMessage,
    auraSection, auraValue, auraLevelValue, upgradeAuraButton, auraMessage,
    onUpgradeTimeContribution: null,
    getItemCatalog: null, onUpgradeItemStack: null,
    getInventory: null, activeCharacterId: null,
    inventorySlots, inventoryMessage, inventoryWeightValue, onDropInventoryItem: null,
    entries: new Map(), vector: new THREE.Vector3(),
    gcc: Math.max(0, Math.floor(Number(initialGCC) || 0)),
    enabled: false, status: "active",
  };
  displays.add(display);
  renderCurrency(display);
  return display;
}

function ensureBandoPreviewRenderer(display) {
  if (display.bandoPreviewRenderer) return display.bandoPreviewRenderer;
  const renderer = new display.THREE.WebGLRenderer({ alpha: true, antialias: false });
  renderer.setPixelRatio(Math.min(1.5, display.root.ownerDocument.defaultView?.devicePixelRatio ?? 1));
  renderer.setClearColor(0x000000, 0);
  renderer.domElement.setAttribute("aria-hidden", "true");
  display.bandoPreviewLayer.appendChild(renderer.domElement);
  const scene = new display.THREE.Scene();
  scene.add(new display.THREE.AmbientLight(0xffffff, 1.7));
  const keyLight = new display.THREE.DirectionalLight(0xffffff, 2.2);
  keyLight.position.set(3, 5, 4);
  scene.add(keyLight);
  const fillLight = new display.THREE.DirectionalLight(0x9cbcff, 0.8);
  fillLight.position.set(-4, 2, -3);
  scene.add(fillLight);
  display.bandoPreviewRenderer = renderer;
  display.bandoPreviewScene = scene;
  display.bandoPreviewCamera = new display.THREE.PerspectiveCamera(32, 1, 0.1, 100);
  return renderer;
}

function createBandoPreview(display, member) {
  const model = member.object.clone(true);
  model.position.set(0, 0, 0);
  model.rotation.set(0, 0, 0);
  model.scale.copy(member.object.scale);
  const box = new display.THREE.Box3().setFromObject(model);
  const size = box.getSize(new display.THREE.Vector3());
  const center = box.getCenter(new display.THREE.Vector3());
  const height = Math.max(size.y, size.x, size.z, 0.001);
  const scale = 1.55 / height;
  model.scale.multiplyScalar(scale);
  model.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);
  model.traverse?.((child) => {
    if (child.isMesh) {
      child.castShadow = false;
      child.receiveShadow = false;
    }
  });
  return model;
}

function syncBandoSlots(display) {
  const members = display.bandoMembers;
  const wanted = new Set(members.map((member) => member.id));
  for (const [id, slot] of display.bandoSlots) {
    if (wanted.has(id)) continue;
    slot.element.remove();
    display.bandoPreviewScene?.remove(slot.model);
    display.bandoSlots.delete(id);
  }
  if (!members.length) {
    if (!display.bandoEmpty) {
      display.bandoEmpty = display.root.ownerDocument.createElement("p");
      display.bandoEmpty.className = "chess-rpg-bando-empty";
      display.bandoEmpty.textContent = "Ainda não há peças no Bando.";
    }
    display.bandoGrid.appendChild(display.bandoEmpty);
    return;
  }
  display.bandoEmpty?.remove();
  ensureBandoPreviewRenderer(display);
  for (const member of members) {
    let slot = display.bandoSlots.get(member.id);
    if (!slot) {
      const element = display.root.ownerDocument.createElement("article");
      element.className = "chess-rpg-bando-slot";
      const portrait = display.root.ownerDocument.createElement("div");
      portrait.className = "chess-rpg-bando-slot__portrait";
      portrait.setAttribute("aria-label", "Prévia 3D do personagem");
      const options = display.root.ownerDocument.createElement("div");
      options.className = "chess-rpg-bando-slot__options";
      const name = display.root.ownerDocument.createElement("span");
      name.className = "chess-rpg-bando-slot__name";
      const level = display.root.ownerDocument.createElement("span");
      level.className = "chess-rpg-bando-slot__level";
      const rename = display.root.ownerDocument.createElement("button");
      rename.type = "button";
      rename.className = "chess-rpg-bando-slot__rename";
      rename.textContent = "RENOMEAR";
      rename.addEventListener("click", (event) => {
        event.stopPropagation();
        display.onRenameBandoMember?.(member.id);
      });
      const controller = display.root.ownerDocument.createElement("button");
      controller.type = "button";
      controller.className = "chess-rpg-bando-slot__controller";
      controller.textContent = "IA • SEM CONTROLE";
      controller.addEventListener("click", (event) => {
        event.stopPropagation();
        display.onAssignBandoController?.(member.id);
      });
      options.append(name, level, rename, controller);
      element.append(portrait, options);
      display.bandoGrid.appendChild(element);
      const model = createBandoPreview(display, member);
      slot = { element, portrait, options, name, level, rename, controller, model, source: member.object };
      display.bandoSlots.set(member.id, slot);
    } else if (slot.source !== member.object) {
      display.bandoPreviewScene?.remove(slot.model);
      slot.model = createBandoPreview(display, member);
      slot.source = member.object;
    }
    slot.name.textContent = member.name;
    slot.level.textContent = `NÍVEL ${member.level}`;
    const canRename = member.id !== "joker-pawn" && member.id !== "makemake";
    slot.rename.disabled = !canRename;
    slot.rename.textContent = canRename ? "RENOMEAR" : "NOME FIXO";
    slot.controller.hidden = (Number(member.controllerCount) || 0) < 2;
    slot.controller.textContent = member.controllerNumber
      ? `CONTROLE ${member.controllerNumber}`
      : "IA • SEM CONTROLE";
    slot.element.dataset.characterId = member.id;
  }
  // Mantém o canvas como primeiro filho, atrás dos cartões e dos nomes.
  if (display.bandoPreviewLayer.parentElement !== display.bandoGrid) {
    display.bandoGrid.prepend(display.bandoPreviewLayer);
  }
}

export function setWorldStatusBandoRenameHandler(display, handler) {
  validate(display);
  display.onRenameBandoMember = typeof handler === "function" ? handler : null;
  return Boolean(display.onRenameBandoMember);
}

export function setWorldBandoMembers(display, members) {
  validate(display);
  display.bandoMembers = Array.isArray(members)
    ? members.filter((member) => member?.id && member.object?.clone && member.object?.position)
      .map((member) => ({
        id: String(member.id),
        name: String(member.name ?? member.id),
        level: Math.max(1, Math.floor(Number(member.level) || 1)),
        object: member.object,
        controllerNumber: Math.max(0, Math.floor(Number(member.controllerNumber) || 0)),
        controllerCount: Math.max(0, Math.floor(Number(member.controllerCount) || 0)),
        waitingControllerCount: Math.max(0, Math.floor(Number(member.waitingControllerCount) || 0)),
      }))
    : [];
  const controllerCount = display.bandoMembers.reduce((count, member) =>
    Math.max(count, member.controllerCount), 0);
  const waitingCount = display.bandoMembers.reduce((count, member) =>
    Math.max(count, member.waitingControllerCount), 0);
  display.bandoTitle.textContent = `BANDO • ${controllerCount} ${controllerCount === 1 ? "CONTROLE" : "CONTROLES"}`;
  display.bandoControllerNotice.textContent = waitingCount > 0
    ? `${waitingCount} controle(s) aguardando um novo integrante. Até lá, os jogadores podem revezar!`
    : "";
  if (!display.bandoPanel.hidden) syncBandoSlots(display);
  return display.bandoMembers.length;
}

export function setWorldStatusBandoControllerHandler(display, handler) {
  validate(display);
  display.onAssignBandoController = typeof handler === "function" ? handler : null;
  return Boolean(display.onAssignBandoController);
}

function renderBandoPreviews(display) {
  if (display.bandoPanel.hidden || !display.bandoMembers.length) return;
  const renderer = ensureBandoPreviewRenderer(display);
  const layerRect = display.bandoPreviewLayer.getBoundingClientRect();
  const width = Math.max(1, Math.floor(layerRect.width));
  const height = Math.max(1, Math.floor(layerRect.height));
  if (!width || !height) return;
  if (renderer.domElement.width !== width || renderer.domElement.height !== height) {
    renderer.setSize(width, height, false);
  }
  renderer.setScissorTest(true);
  renderer.setClearColor(0x000000, 0);
  const now = (display.root.ownerDocument.defaultView?.performance?.now?.() ?? Date.now()) * 0.001;
  for (const member of display.bandoMembers) {
    const slot = display.bandoSlots.get(member.id);
    if (!slot) continue;
    const rect = slot.portrait.getBoundingClientRect();
    const x = Math.max(0, Math.floor(rect.left - layerRect.left));
    const top = Math.max(0, Math.floor(rect.top - layerRect.top));
    const w = Math.max(1, Math.min(width - x, Math.floor(rect.width)));
    const h = Math.max(1, Math.min(height - top, Math.floor(rect.height)));
    if (x >= width || top >= height || w <= 0 || h <= 0) continue;
    renderer.setViewport(x, height - top - h, w, h);
    renderer.setScissor(x, height - top - h, w, h);
    slot.model.rotation.y = now * 0.7;
    display.bandoPreviewScene.add(slot.model);
    display.bandoPreviewCamera.aspect = w / h;
    display.bandoPreviewCamera.position.set(0, 1.15, 4.6);
    display.bandoPreviewCamera.lookAt(0, 0.82, 0);
    display.bandoPreviewCamera.updateProjectionMatrix();
    renderer.render(display.bandoPreviewScene, display.bandoPreviewCamera);
    display.bandoPreviewScene.remove(slot.model);
  }
  renderer.setScissorTest(false);
}

function renderCurrency(display) {
  display.amount.textContent = `GCC: ${display.gcc}`;
}

export function registerWorldPieceStatus(display, { id, object, name, type = "P", level = 1, xp = 0, xpToNext = 100, totalXP = null, strengthLevel = 0 }) {
  validate(display);
  if (!id || !object?.getWorldPosition) throw new TypeError("Peça e modelo 3D são obrigatórios.");
  if (display.entries.has(String(id))) unregisterWorldPieceStatus(display, id);
  const element = display.root.ownerDocument.createElement("div");
  element.className = "chess-rpg-piece-status";
  element.hidden = !display.enabled;
  const title = display.root.ownerDocument.createElement("span");
  title.className = "chess-rpg-piece-status__name";
  title.textContent = String(name || "Peça");
  const levelLabel = display.root.ownerDocument.createElement("span");
  levelLabel.className = "chess-rpg-piece-status__level";
  const bar = display.root.ownerDocument.createElement("div");
  bar.className = "chess-rpg-piece-status__bar";
  const fill = display.root.ownerDocument.createElement("div");
  fill.className = "chess-rpg-piece-status__fill";
  bar.appendChild(fill);
  element.append(title, levelLabel, bar);
  display.root.appendChild(element);
  const progression = totalXP === null || totalXP === undefined
    ? createCharacterProgression({ level, xp, xpToNext })
    : createCharacterProgressionFromTotalXP(totalXP);
  const entry = {
    id: String(id), object, name: title.textContent, titleElement: title, type,
    ...progression,
    strengthLevel: Math.max(0, Math.floor(Number(strengthLevel) || 0)),
    auraMaximum: String(id) === "makemake" ? 10 : null,
    auraMaximumLevel: 0,
    element, levelLabel, fill, bubbleVisible: false,
  };
  display.entries.set(entry.id, entry);
  renderPieceStatus(entry);
  return entry;
}

function renderPieceStatus(entry) {
  entry.levelLabel.textContent = `NÍVEL ${entry.level}`;
  entry.fill.style.width = `${Math.min(100, entry.xp / entry.xpToNext * 100)}%`;
  entry.element.hidden = !entry.element.dataset.enabled || entry.bubbleVisible;
}

const PIECE_TYPE_LABELS = Object.freeze({
  P: "Peão",
  N: "Cavalo",
  B: "Bispo",
  JP: "Bobo da Corte",
  M: "Mágico",
});

function renderCharacterPanel(display) {
  const entry = display.entries.get(display.activeCharacterId);
  if (!entry) {
    display.statNodes.name.textContent = "—";
    display.statNodes.type.textContent = "—";
    display.statNodes.level.textContent = "—";
    display.statNodes.xp.textContent = "—";
    display.statNodes.masteryPoints.textContent = "—";
    display.statNodes.strength.textContent = "—";
    display.inventoryWeightValue.textContent = "—";
    display.strengthValue.textContent = "—";
    display.strengthCostValue.textContent = "—";
    display.upgradeStrengthButton.disabled = true;
    return;
  }

  display.statNodes.name.textContent = entry.name;
  display.statNodes.type.textContent = PIECE_TYPE_LABELS[entry.type] ?? String(entry.type);
  display.statNodes.level.textContent = String(entry.level);
  display.statNodes.xp.textContent = `${roundCharacterExperience(entry.xp).toLocaleString("pt-BR", { maximumFractionDigits: 2 })} / ${roundCharacterExperience(entry.xpToNext).toLocaleString("pt-BR", { maximumFractionDigits: 2 })}`;
  display.statNodes.masteryPoints.textContent = String(entry.masteryPoints);
  display.statNodes.strength.textContent = String(getCharacterStrength(entry.strengthLevel));
  display.auraSection.hidden = entry.id !== "makemake";
  if (entry.id === "makemake") {
    display.auraValue.textContent = String(entry.auraMaximum ?? 10);
    display.auraLevelValue.textContent = String(entry.auraMaximumLevel ?? 0);
    display.upgradeAuraButton.disabled = entry.masteryPoints < 1;
    display.auraMessage.textContent = entry.masteryPoints < 1
      ? "Falta 1 Ponto de Maestria."
      : "Cada melhoria concede +5 de Aura máxima e custa sempre 1 Ponto de Maestria.";
  }
  const movementStats = display.getMovementStats?.(entry.id) ?? { weight: 0 };
  const totalWeight = Number.isFinite(movementStats.weight) ? movementStats.weight : 0;
  display.inventoryWeightValue.textContent = new Intl.NumberFormat("pt-BR", {
    maximumFractionDigits: 2,
  }).format(totalWeight);

  const strengthCost = getStrengthUpgradeCost(entry.strengthLevel);
  display.strengthValue.textContent = String(getCharacterStrength(entry.strengthLevel));
  display.strengthCostValue.textContent = `${strengthCost} Pontos de Maestria`;
  display.upgradeStrengthButton.disabled = !display.onUpgradeStrength || entry.masteryPoints < strengthCost;
  if (entry.masteryPoints < strengthCost) {
    display.strengthMessage.textContent = `Faltam ${strengthCost - entry.masteryPoints} Pontos de Maestria.`;
  } else if (!display.strengthMessage.textContent) {
    display.strengthMessage.textContent = "Aumenta a força e a velocidade ao carregar peso.";
  }

  const timeLevel = entry.timeContributionLevel ?? 0;
  const timeContribution = timeLevel * 5;
  display.timeValue.textContent = `+${timeContribution}s`;
  display.timeCostValue.textContent = "1 Ponto de Maestria";
  display.upgradeTimeButton.disabled = !display.onUpgradeTimeContribution || entry.masteryPoints < 1;
  if (entry.masteryPoints < 1) {
    display.timeMessage.textContent = "Falta 1 Ponto de Maestria.";
  } else if (!display.timeMessage.textContent) {
    display.timeMessage.textContent = "Cada melhoria acrescenta +5 segundos à batalha comum.";
  }

  const catalogItems = display.getItemCatalog?.() ?? [];
  const previousSelection = display.stackSelect.value;
  const availableIds = new Set(catalogItems.map((item) => item.id));
  if (display.stackSelect.options.length !== catalogItems.length ||
      catalogItems.some((item, index) => display.stackSelect.options[index]?.value !== item.id)) {
    display.stackSelect.replaceChildren();
    for (const item of catalogItems) {
      const option = display.stackSelect.ownerDocument.createElement("option");
      option.value = item.id;
      option.textContent = item.name;
      display.stackSelect.appendChild(option);
    }
  }
  if (availableIds.has(previousSelection)) display.stackSelect.value = previousSelection;
  const selectedItemId = display.stackSelect.value;
  const selectedItem = catalogItems.find((item) => item.id === selectedItemId);
  if (selectedItem) {
    const inventoryState = display.getInventory?.(entry.id);
    const stackLevel = inventoryState?.itemStackUpgradeLevels?.[selectedItemId] ?? 0;
    const stackLimit = selectedItem.baseStackLimit + stackLevel;
    const stackCost = getItemStackUpgradeCost(stackLevel);
    display.stackValue.textContent = String(stackLimit);
    display.stackCostValue.textContent = `${stackCost} Pontos de Maestria`;
    display.upgradeStackButton.disabled = !display.onUpgradeItemStack || entry.masteryPoints < stackCost;
    if (entry.masteryPoints < stackCost) {
      display.stackMessage.textContent = `Faltam ${stackCost - entry.masteryPoints} Pontos de Maestria.`;
    } else if (!display.stackMessage.textContent) {
      display.stackMessage.textContent = "Cada melhoria acrescenta +1 unidade por slot.";
    }
  } else {
    display.stackValue.textContent = "—";
    display.stackCostValue.textContent = "—";
    display.upgradeStackButton.disabled = true;
    display.stackMessage.textContent = "Cadastre um item no catálogo para liberar melhorias.";
  }

  const inventory = display.getInventory
    ? display.getInventory(entry.id)
    : null;
  const catalogById = new Map(catalogItems.map((item) => [item.id, item]));
  display.inventorySlots.replaceChildren();
  if (inventory?.slots?.length) {
    inventory.slots.forEach((slot, index) => {
      const row = display.root.ownerDocument.createElement("div");
      row.className = "chess-rpg-inventory__slot";
      const label = display.root.ownerDocument.createElement("span");
      const item = slot ? catalogById.get(slot.itemId) : null;
      const stackLevel = slot ? inventory.itemStackUpgradeLevels?.[slot.itemId] ?? 0 : 0;
      const stackLimit = item ? item.baseStackLimit + stackLevel : null;
      label.textContent = slot
        ? `Slot ${index + 1}: ${item?.name ?? slot.itemId} x${slot.quantity}${stackLimit ? `/${stackLimit}` : ""}`
        : `Slot ${index + 1}: vazio`;
      const button = display.root.ownerDocument.createElement("button");
      button.type = "button";
      button.className = "chess-rpg-inventory__drop";
      button.textContent = "DESCARTAR";
      button.dataset.dropSlot = String(index);
      button.disabled = !slot || typeof display.onDropInventoryItem !== "function";
      row.append(label, button);
      display.inventorySlots.appendChild(row);
    });
    if (!display.inventoryMessage.textContent) {
      display.inventoryMessage.textContent = "Use DESCARTAR para deixar um item no chão. O outro personagem poderá coletá-lo.";
    }
  } else {
    display.inventoryMessage.textContent = "Inventário indisponível.";
  }
  const capacity = inventory?.capacity ?? null;
  const maximum = inventory?.maximumCapacity ?? 10;
  const cost = capacity === null ? null : getInventorySlotUpgradeCost(capacity);
  display.slotsValue.textContent = capacity === null ? "—" : `${capacity} / ${maximum}`;
  display.slotsCostValue.textContent = cost === null ? "MÁXIMO" : `${cost} Pontos de Maestria`;
  display.upgradeSlotsButton.disabled = !display.onUpgradeSlots ||
    cost === null || entry.masteryPoints < cost;
  if (cost === null) {
    display.upgradeMessage.textContent = "Capacidade máxima alcançada.";
  } else if (entry.masteryPoints < cost) {
    display.upgradeMessage.textContent = `Faltam ${cost - entry.masteryPoints} Pontos de Maestria.`;
  }
}

export function setWorldStatusMovementUpgradeHandler(display, { getMovementStats, onUpgradeStrength }) {
  validate(display);
  if (typeof getMovementStats !== "function" || typeof onUpgradeStrength !== "function") {
    throw new TypeError("As funções de atributos e melhoria de força são obrigatórias.");
  }
  display.getMovementStats = getMovementStats;
  display.onUpgradeStrength = onUpgradeStrength;
  renderCharacterPanel(display);
}

export function upgradeWorldPieceStrength(display, id) {
  validate(display);
  const entry = display.entries.get(String(id));
  if (!entry) throw new Error(`Status da peça não encontrado: ${id}`);
  const result = upgradeCharacterStrength(entry);
  if (display.activeCharacterId === entry.id) renderCharacterPanel(display);
  if (!result.success) {
    return { ...result, message: `Pontos de Maestria insuficientes: precisa de ${result.cost}.` };
  }
  return { ...result, message: `Força aumentada para ${result.strength}. Foram gastos ${result.cost} Pontos de Maestria.` };
}

export function setWorldStatusDropItemHandler(display, onDropInventoryItem) {
  validate(display);
  if (typeof onDropInventoryItem !== "function") {
    throw new TypeError("A função para descartar itens é obrigatória.");
  }
  display.onDropInventoryItem = onDropInventoryItem;
  renderCharacterPanel(display);
}

export function setWorldStatusSlotUpgradeHandler(display, { getInventory, onUpgradeSlots }) {
  validate(display);
  if (typeof getInventory !== "function" || typeof onUpgradeSlots !== "function") {
    throw new TypeError("As funções de inventário e melhoria de slots são obrigatórias.");
  }
  display.getInventory = getInventory;
  display.onUpgradeSlots = onUpgradeSlots;
  renderCharacterPanel(display);
}

export function setWorldStatusTimeContributionHandler(display, { onUpgradeTimeContribution }) {
  validate(display);
  if (typeof onUpgradeTimeContribution !== "function") {
    throw new TypeError("A função de melhoria do Tempo Compartilhado é obrigatória.");
  }
  display.onUpgradeTimeContribution = onUpgradeTimeContribution;
  renderCharacterPanel(display);
}

export function upgradeWorldPieceTimeContribution(display, id) {
  validate(display);
  const entry = display.entries.get(String(id));
  if (!entry) throw new Error(`Status da peça não encontrado: ${id}`);
  const result = upgradeCharacterTimeContribution(entry);
  if (display.activeCharacterId === entry.id) renderCharacterPanel(display);
  if (!result.success) {
    return { ...result, message: "É necessário possuir 1 Ponto de Maestria." };
  }
  return {
    ...result,
    message: `Contribuição aumentada para +${result.contributionSeconds}s. Foi gasto 1 Ponto de Maestria.`,
  };
}

export function setWorldStatusStackUpgradeHandler(display, { getItemCatalog, onUpgradeItemStack }) {
  validate(display);
  if (typeof getItemCatalog !== "function" || typeof onUpgradeItemStack !== "function") {
    throw new TypeError("As funções do catálogo e melhoria de acúmulo são obrigatórias.");
  }
  display.getItemCatalog = getItemCatalog;
  display.onUpgradeItemStack = onUpgradeItemStack;
  renderCharacterPanel(display);
}

export function upgradeWorldPieceItemStack(display, id, itemId, inventories, catalog) {
  validate(display);
  const entry = display.entries.get(String(id));
  if (!entry) throw new Error(`Status da peça não encontrado: ${id}`);

  const inventoryId = String(id) === "joker-pawn-player" ? "joker-pawn" : String(id);
  const result = upgradeItemStackCapacity(
    inventories,
    inventoryId,
    catalog,
    itemId,
    entry
  );
  if (display.activeCharacterId === entry.id) renderCharacterPanel(display);

  if (!result.success) {
    return { ...result, message: `Pontos de Maestria insuficientes: precisa de ${result.cost}.` };
  }

  return {
    ...result,
    message: `Acúmulo de ${itemId} aumentado para ${result.stackLimit} por slot. Foram gastos ${result.cost} Pontos de Maestria.`,
  };
}

export function upgradeWorldPieceInventorySlots(display, id, inventories) {
  validate(display);
  const entry = display.entries.get(String(id));
  if (!entry) throw new Error(`Status da peça não encontrado: ${id}`);

  const result = upgradeInventorySlots(inventories, String(id) === "joker-pawn-player" ? "joker-pawn" : String(id), entry);
  if (display.activeCharacterId === entry.id) renderCharacterPanel(display);

  if (!result.success) {
    const message = result.reason === "maximum-capacity"
      ? "A peça já possui 10 slots."
      : `Pontos de Maestria insuficientes: precisa de ${result.cost}.`;
    return { ...result, message };
  }

  return {
    ...result,
    message: `Slots aumentados para ${result.capacity}. Foram gastos ${result.cost} Pontos de Maestria.`,
  };
}

export function refreshWorldStatusCharacterPanel(display) {
  validate(display);
  renderCharacterPanel(display);
  return display.activeCharacterId;
}

export function renameWorldPieceStatus(display, id, newName) {
  validate(display);
  const entry = display.entries.get(String(id));
  if (!entry) throw new Error(`Status da peça não encontrado: ${id}`);
  const normalizedName = String(newName ?? "").trim().replace(/\s+/g, " ");
  if (!normalizedName || normalizedName.length > 24) {
    throw new RangeError("O nome deve conter entre 1 e 24 caracteres.");
  }
  entry.name = normalizedName;
  if (entry.titleElement) entry.titleElement.textContent = normalizedName;
  if (display.activeCharacterId === entry.id) renderCharacterPanel(display);
  return getWorldPieceStatus(display, entry.id);
}

export function setWorldStatusActiveCharacter(display, id) {
  validate(display);
  const characterId = String(id);
  if (!display.entries.has(characterId)) {
    throw new Error(`Status da peça não encontrado: ${characterId}`);
  }
  display.activeCharacterId = characterId;
  renderCharacterPanel(display);
  return getWorldPieceStatus(display, characterId);
}

export function getWorldPieceStatus(display, id) {
  validate(display);
  const entry = display.entries.get(String(id));
  if (!entry) throw new Error(`Status da peça não encontrado: ${id}`);
  return {
    id: entry.id,
    name: entry.name,
    type: entry.type,
    level: entry.level,
    xp: entry.xp,
    xpToNext: entry.xpToNext,
    masteryPoints: entry.masteryPoints,
    strengthLevel: entry.strengthLevel ?? 0,
    strength: getCharacterStrength(entry.strengthLevel ?? 0),
    timeContributionLevel: entry.timeContributionLevel ?? 0,
    timeContributionSeconds: (entry.timeContributionLevel ?? 0) * 5,
    auraMaximum: entry.auraMaximum ?? null,
    auraMaximumLevel: entry.auraMaximumLevel ?? 0,
  };
}

export function setWorldStatusDisplayEnabled(display, enabled) {
  validate(display);
  display.enabled = Boolean(enabled);
  for (const entry of display.entries.values()) {
    entry.element.dataset.enabled = display.enabled ? "true" : "";
    entry.element.hidden = !display.enabled || entry.bubbleVisible;
  }
  return display.enabled;
}

export function toggleWorldStatusDisplay(display) {
  validate(display);
  return setWorldStatusDisplayEnabled(display, !display.enabled);
}

export function setWorldPieceBubbleVisible(display, id, visible) {
  validate(display);
  const entry = display.entries.get(String(id));
  if (!entry) return false;
  entry.bubbleVisible = Boolean(visible);
  entry.element.hidden = !display.enabled || entry.bubbleVisible;
  return true;
}

export function unregisterWorldPieceStatus(display, id) {
  validate(display);
  const entry = display.entries.get(String(id));
  if (!entry) return false;
  entry.element.remove();
  display.entries.delete(String(id));
  return true;
}

export function setWorldFollowerCount(display, amount) {
  validate(display);
  const value = Math.max(0, Math.floor(Number(amount) || 0));
  display.followersAmount.textContent = `Seguidores: ${value}`;
  return value;
}

export function addWorldGCC(display, amount) {
  validate(display);
  const value = Math.floor(Number(amount));
  if (!Number.isFinite(value) || value < 0) throw new RangeError("A quantidade de GCC deve ser positiva.");
  display.gcc += value;
  renderCurrency(display);
  return display.gcc;
}

export function setWorldGCC(display, amount) {
  validate(display);
  const value = Math.floor(Number(amount));
  if (!Number.isFinite(value) || value < 0) throw new RangeError("A quantidade global de GCC deve ser positiva ou zero.");
  display.gcc = value;
  renderCurrency(display);
  return display.gcc;
}

export function grantWorldChestReward(display, random = Math.random) {
  validate(display);
  if (typeof random !== "function") throw new TypeError("random precisa ser uma função.");
  const reward = 200 + Math.floor(Math.min(0.999999, Math.max(0, random())) * 101);
  addWorldGCC(display, reward);
  return reward;
}

export function grantWorldPieceDefeatReward(display, pieceType, recipientId = "joker-pawn-player") {
  validate(display);
  const reward = REWARDS[pieceType];
  if (!reward) throw new RangeError(`Tipo de peça sem recompensa configurada: ${pieceType}`);
  addWorldGCC(display, reward.gcc);
  const progress = display.entries.has(String(recipientId))
    ? addWorldPieceXP(display, recipientId, reward.xp)
    : null;
  return { ...reward, progress };
}

export function addWorldPieceXP(display, id, amount) {
  validate(display);
  const entry = display.entries.get(String(id));
  if (!entry) throw new Error(`Status da peça não encontrado: ${id}`);
  const progress = addCharacterExperience(entry, amount);
  renderPieceStatus(entry);
  if (display.activeCharacterId === entry.id) renderCharacterPanel(display);
  return progress;
}

export function updateWorldStatusDisplay(display) {
  validate(display);
  renderBandoPreviews(display);
  const point = display.vector;
  const rect = display.renderer.domElement.getBoundingClientRect();
  for (const entry of display.entries.values()) {
    if (!entry.object.parent) {
      entry.element.remove();
      display.entries.delete(entry.id);
      continue;
    }
    if (!display.enabled || entry.bubbleVisible) continue;
    entry.object.getWorldPosition(point);
    point.y += Number(entry.object.userData?.speechHeight ?? 2.2) + 0.65;
    point.project(display.camera);
    const visible = point.z >= -1 && point.z <= 1;
    entry.element.hidden = !visible;
    if (!visible) continue;
    entry.element.style.left = `${rect.left + (point.x * .5 + .5) * rect.width}px`;
    entry.element.style.top = `${rect.top + (-point.y * .5 + .5) * rect.height}px`;
  }
  return display.entries.size;
}

export function restoreWorldStatusSnapshot(display, snapshot) {
  validate(display);
  if (!snapshot || typeof snapshot !== "object") throw new TypeError("Dados de progresso inválidos.");
  display.gcc = Math.max(0, Math.floor(Number(snapshot.gcc) || 0));
  renderCurrency(display);
  if (Array.isArray(snapshot.pieces)) {
    for (const saved of snapshot.pieces) {
      const entry = display.entries.get(String(saved.id));
      if (!entry) continue;
      restoreCharacterProgression(entry, saved);
      entry.strengthLevel = Math.max(
        entry.id === "black-bishop-a" ? 3 : 0,
        Math.floor(Number(saved.strengthLevel) || 0)
      );
      entry.timeContributionLevel = Math.max(0, Math.floor(Number(saved.timeContributionLevel) || 0));
      if (entry.id === "makemake") {
        entry.auraMaximumLevel = Math.max(0, Math.floor(Number(saved.auraMaximumLevel) || 0));
        const savedAuraMaximum = Math.max(10, Math.floor(Number(saved.auraMaximum) || 10));
        const legacyAuraMaximum = 20 + entry.auraMaximumLevel * 5;
        entry.auraMaximum = savedAuraMaximum >= legacyAuraMaximum
          ? Math.max(10, savedAuraMaximum - 10)
          : savedAuraMaximum;
      }
      renderPieceStatus(entry);
      if (display.activeCharacterId === entry.id) renderCharacterPanel(display);
    }
  }
  return getWorldStatusSnapshot(display);
}

export function getWorldStatusSnapshot(display) {
  validate(display);
  return {
    gcc: display.gcc,
    enabled: display.enabled,
    pieces: [...display.entries.values()].map((entry) => ({
      id: entry.id,
      name: entry.name,
      type: entry.type,
      ...getCharacterProgressionSnapshot(entry),
      strengthLevel: entry.strengthLevel ?? 0,
      timeContributionLevel: entry.timeContributionLevel ?? 0,
      timeContributionSeconds: (entry.timeContributionLevel ?? 0) * 5,
      auraMaximum: entry.auraMaximum ?? null,
      auraMaximumLevel: entry.auraMaximumLevel ?? 0,
    })),
  };
}

export function destroyWorldStatusDisplay(display) {
  validate(display);
  for (const entry of display.entries.values()) entry.element.remove();
  display.entries.clear();
  display.hud.remove();
  display.characterPanel.remove();
  display.inventoryPanel.remove();
  display.bandoPanel.remove();
  display.bandoPreviewRenderer?.dispose?.();
  display.bandoPreviewRenderer?.domElement?.remove?.();
  display.bandoPreviewRenderer = null;
  display.bandoSlots.clear();
  display.status = "disposed";
  displays.delete(display);
  return true;
}
