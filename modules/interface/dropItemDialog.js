// Seletor de descarte por slot e quantidade.
const dialogs = new WeakSet();

function addStyles() {
  if (document.getElementById("chess-rpg-drop-dialog-style")) return;
  const style = document.createElement("style");
  style.id = "chess-rpg-drop-dialog-style";
  style.textContent = `
    .chess-rpg-drop{position:fixed;inset:0;z-index:80;display:grid;place-items:center;padding:18px;background:rgba(0,0,0,.72);font-family:"Press Start 2P","Courier New",monospace;color:#f5e8c9}
    .chess-rpg-drop[hidden]{display:none}
    .chess-rpg-drop__panel{width:min(520px,100%);padding:22px;border:4px solid #a77b45;background:#191b20;box-shadow:0 0 0 5px #08090c}
    .chess-rpg-drop__title{margin:0 0 18px;color:#f4d38c;font-size:13px;line-height:1.8}
    .chess-rpg-drop__label{display:block;margin:14px 0 8px;font-size:9px;line-height:1.8}
    .chess-rpg-drop select,.chess-rpg-drop input{box-sizing:border-box;width:100%;min-height:44px;padding:10px;border:2px solid #9b8356;background:#10131a;color:#fff0cf;font:10px "Press Start 2P","Courier New",monospace}
    .chess-rpg-drop__actions{display:flex;justify-content:flex-end;gap:10px;margin-top:20px}
    .chess-rpg-drop button{padding:12px;border:3px solid #e1c48b;background:#76552f;color:white;font:9px "Press Start 2P","Courier New",monospace;cursor:pointer}
    .chess-rpg-drop button[data-action="confirm"]{background:#426b45}
    .chess-rpg-drop button:disabled{opacity:.45;cursor:not-allowed}
    .chess-rpg-drop__hint{margin:12px 0 0;color:#c9b997;font-size:8px;line-height:1.8}
    .chess-rpg-drop__panel{box-sizing:border-box;max-height:90dvh;overflow-y:auto;overscroll-behavior:contain}
    @media(max-width:520px),(pointer:coarse){
      .chess-rpg-drop{padding:max(8px,env(safe-area-inset-top)) max(8px,env(safe-area-inset-right)) max(8px,env(safe-area-inset-bottom)) max(8px,env(safe-area-inset-left))}
      .chess-rpg-drop__panel{width:100%;max-height:92dvh;padding:14px}
      .chess-rpg-drop__title{font-size:10px;line-height:1.7}
      .chess-rpg-drop__label{font-size:8px}
      .chess-rpg-drop select,.chess-rpg-drop input{min-height:46px;font-size:8px}
      .chess-rpg-drop__actions{flex-wrap:wrap;gap:8px}
      .chess-rpg-drop button{flex:1 1 120px;min-height:44px;padding:10px;font-size:8px;touch-action:manipulation}
      .chess-rpg-drop__hint{font-size:7px;overflow-wrap:anywhere}
    }
    @media(max-width:360px),(orientation:landscape) and (max-height:520px) and (pointer:coarse){
      .chess-rpg-drop__panel{max-height:88dvh;padding:10px}
      .chess-rpg-drop__actions{flex-direction:column}
      .chess-rpg-drop button{width:100%;flex-basis:auto}
    }
  `;
  document.head.appendChild(style);
}

export function createDropItemDialog({ root = document.body, onConfirm, onClose } = {}) {
  if (!root?.appendChild || typeof onConfirm !== "function") {
    throw new TypeError("Configuração do seletor de descarte inválida.");
  }
  addStyles();
  const overlay = document.createElement("section");
  overlay.className = "chess-rpg-drop";
  overlay.hidden = true;
  overlay.innerHTML = `
    <div class="chess-rpg-drop__panel" role="dialog" aria-modal="true" aria-label="Descartar item">
      <h2 class="chess-rpg-drop__title">DESCARTAR ITEM</h2>
      <label class="chess-rpg-drop__label" for="chess-rpg-drop-slot">Slot do inventário</label>
      <select id="chess-rpg-drop-slot"></select>
      <label class="chess-rpg-drop__label" for="chess-rpg-drop-quantity">Quantidade</label>
      <input id="chess-rpg-drop-quantity" type="number" min="1" max="1" step="1" value="1" inputmode="numeric"/>
      <p class="chess-rpg-drop__hint" data-hint>Escolha o item e a quantidade que deseja deixar nesta casa.</p>
      <div class="chess-rpg-drop__actions">
        <button type="button" data-action="cancel">CANCELAR</button>
        <button type="button" data-action="confirm">DESCARTAR</button>
      </div>
    </div>
  `;
  const select = overlay.querySelector("#chess-rpg-drop-slot");
  const quantity = overlay.querySelector("#chess-rpg-drop-quantity");
  const hint = overlay.querySelector("[data-hint]");
  const confirm = overlay.querySelector('[data-action="confirm"]');
  const cancel = overlay.querySelector('[data-action="cancel"]');
  let availableSlots = [];

  function selectedSlot() {
    return availableSlots[Number(select.value)] ?? null;
  }
  function syncQuantity() {
    const slot = selectedSlot();
    const max = slot?.quantity ?? 1;
    quantity.min = "1";
    quantity.max = String(max);
    quantity.value = String(Math.min(max, Math.max(1, Number(quantity.value) || max)));
    quantity.disabled = !slot;
    confirm.disabled = !slot;
    hint.textContent = slot
      ? `Disponível neste slot: ${max} unidade(s). Escolha de 1 até ${max}.`
      : "Nenhum item disponível para descarte.";
  }
  function close() {
    overlay.hidden = true;
    onClose?.();
  }
  function handleConfirm() {
    const slot = selectedSlot();
    if (!slot) return;
    const amount = Number(quantity.value);
    if (!Number.isInteger(amount) || amount < 1 || amount > slot.quantity) {
      quantity.setCustomValidity(`Escolha um valor entre 1 e ${slot.quantity}.`);
      quantity.reportValidity();
      return;
    }
    quantity.setCustomValidity("");
    const result = onConfirm({ itemId: slot.itemId, quantity: amount, slotIndex: slot.slotIndex });
    if (result === false || result?.removed < 1) return;
    close();
  }
  select.addEventListener("change", syncQuantity);
  quantity.addEventListener("input", () => quantity.setCustomValidity(""));
  confirm.addEventListener("click", handleConfirm);
  cancel.addEventListener("click", close);
  overlay.addEventListener("pointerdown", (event) => {
    if (event.target === overlay) close();
  });
  root.appendChild(overlay);
  const api = {
    open(slots, getItemDefinition, selectedSlotIndex = null) {
      if (!Array.isArray(slots) || typeof getItemDefinition !== "function") {
        throw new TypeError("Slots ou catálogo inválidos para descarte.");
      }
      availableSlots = slots.map((slot, slotIndex) => slot ? ({
        ...slot,
        slotIndex,
        definition: getItemDefinition(slot.itemId),
      }) : null).filter(Boolean);
      select.replaceChildren();
      for (let index = 0; index < availableSlots.length; index += 1) {
        const slot = availableSlots[index];
        const option = document.createElement("option");
        option.value = String(index);
        option.textContent = `Slot ${slot.slotIndex + 1} — ${slot.definition.name} (x${slot.quantity})`;
        select.appendChild(option);
      }
      if (availableSlots.length === 0) {
        overlay.hidden = true;
        return false;
      }
      overlay.hidden = false;
      if (Number.isInteger(selectedSlotIndex)) {
        const selectedIndex = availableSlots.findIndex((slot) => slot.slotIndex === selectedSlotIndex);
        if (selectedIndex >= 0) select.value = String(selectedIndex);
      }
      syncQuantity();
      select.focus();
      return true;
    },
    close,
    isOpen() {
      return !overlay.hidden;
    },
    destroy() {
      overlay.remove();
      dialogs.delete(api);
    },
  };
  dialogs.add(api);
  return api;
}
