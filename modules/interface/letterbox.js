/** Cinematic letterboxing and full-screen scene transitions for Chess RPG. */
export function createLetterbox(root) {
  if (!root?.ownerDocument) throw new TypeError("Letterbox precisa de uma raiz DOM válida.");
  const document = root.ownerDocument;
  const element = document.createElement("div");
  element.className = "chess-rpg-letterbox";
  element.setAttribute("aria-hidden", "true");
  element.innerHTML = '<div class="chess-rpg-letterbox__bar chess-rpg-letterbox__bar--top"></div><div class="chess-rpg-letterbox__bar chess-rpg-letterbox__bar--bottom"></div><div class="chess-rpg-letterbox__blackout"></div>';
  const style = document.createElement("style");
  style.textContent = `
    .chess-rpg-letterbox{position:fixed;inset:0;z-index:1000;pointer-events:none;--bar-height:0px}
    .chess-rpg-letterbox__bar{position:absolute;left:0;width:100%;height:var(--bar-height);background:#000;transition:height .55s cubic-bezier(.7,0,.2,1)}
    .chess-rpg-letterbox__bar--top{top:0}.chess-rpg-letterbox__bar--bottom{bottom:0}
    .chess-rpg-letterbox__blackout{position:absolute;inset:0;background:#000;opacity:0;transition:opacity .45s ease}
    .chess-rpg-letterbox.is-cinematic{--bar-height:9vh}
    .chess-rpg-letterbox.is-closed{--bar-height:50vh}
    .chess-rpg-letterbox.is-closed .chess-rpg-letterbox__blackout{opacity:1}
    @media(prefers-reduced-motion:reduce){.chess-rpg-letterbox__bar,.chess-rpg-letterbox__blackout{transition:none}}
  `;
  document.head.append(style);
  root.append(element);
  let timer = null;
  const wait = (ms) => new Promise(resolve => globalThis.setTimeout(resolve, ms));
  return {
    element,
    showCinematic(duration = 2600, intensity = 0.65) {
      this.setTension(intensity);
      if (timer !== null) globalThis.clearTimeout(timer);
      timer = globalThis.setTimeout(() => {
        this.clearTension();
        timer = null;
      }, Math.max(0, duration));
    },
    setTension(intensity = 0.65) {
      const level = Math.max(0, Math.min(1, Number(intensity) || 0));
      if (level <= 0) {
        this.clearTension();
        return;
      }
      if (timer !== null) {
        globalThis.clearTimeout(timer);
        timer = null;
      }
      element.style.setProperty("--bar-height", `${5 + level * 6}vh`);
      element.classList.add("is-cinematic");
    },
    clearTension() {
      if (timer !== null) {
        globalThis.clearTimeout(timer);
        timer = null;
      }
      element.classList.remove("is-cinematic");
      element.style.removeProperty("--bar-height");
    },
    close() {
      this.clearTension();
      element.classList.add("is-closed");
    },
    async closeAndWait(duration = 650) {
      this.close();
      await wait(Math.max(0, Number(duration) || 0));
    },
    async openAfter(delay = 700) {
      await wait(delay);
      element.classList.remove("is-closed");
    },
    async transition({ closeMs = 650, holdMs = 700, openMs = 650, onBlackout } = {}) {
      this.clearTension();
      element.classList.add("is-closed");
      await wait(closeMs);
      await onBlackout?.();
      await wait(holdMs);
      element.classList.remove("is-closed");
      await wait(openMs);
    },
    destroy() {
      if (timer !== null) globalThis.clearTimeout(timer);
      style.remove();
      element.remove();
    },
  };
}
