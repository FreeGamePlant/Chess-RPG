/**
 * Renderiza kaomojis como pequenos sprites rasterizados em baixa resolução.
 * Isso evita que símbolos Unicode usem fontes de fallback visualmente diferentes
 * do texto pixel-art do Chess RPG.
 */
const KAOMOJI_PATTERN = /(?:\\([^()\\n]{1,38}\\)|\\+_+\\+|ಠ_ಠ|╯▔皿▔\\)╯)/gu;

export function renderPixelKaomojis(container, originalText) {
  if (!container || typeof originalText !== "string") return;
  const document = container.ownerDocument;
  const matches = [...originalText.matchAll(KAOMOJI_PATTERN)];
  if (!matches.length) return;

  const fragment = document.createDocumentFragment();
  let cursor = 0;
  const computed = document.defaultView?.getComputedStyle?.(container);
  const color = computed?.color || "#f4f1e9";

  for (const match of matches) {
    const value = match[0];
    const index = match.index ?? 0;
    if (index > cursor) fragment.append(document.createTextNode(originalText.slice(cursor, index)));

    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d");
    if (!context) {
      fragment.append(document.createTextNode(value));
      cursor = index + value.length;
      continue;
    }

    const fontSize = 6;
    context.font = `${fontSize}px "Press Start 2P", "Courier New", monospace`;
    const measured = Math.ceil(context.measureText(value).width);
    canvas.width = Math.max(8, measured + 4);
    canvas.height = 10;
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.font = `${fontSize}px "Press Start 2P", "Courier New", monospace`;
    context.textBaseline = "middle";
    context.fillStyle = color;
    context.imageSmoothingEnabled = false;
    context.fillText(value, 2, 5);

    canvas.className = "chess-rpg-pixel-kaomoji";
    canvas.width = canvas.width;
    canvas.style.width = `${canvas.width * 1.5}px`;
    canvas.style.height = "15px";
    canvas.style.imageRendering = "pixelated";
    canvas.style.display = "inline-block";
    canvas.style.verticalAlign = "-4px";
    canvas.style.margin = "0 2px";
    canvas.setAttribute("role", "img");
    canvas.setAttribute("aria-label", value);
    canvas.title = value;
    fragment.append(canvas);
    cursor = index + value.length;
  }

  if (cursor < originalText.length) fragment.append(document.createTextNode(originalText.slice(cursor)));
  container.replaceChildren(fragment);
}
