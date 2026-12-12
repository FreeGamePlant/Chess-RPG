/**
 * Mantém os kaomojis como texto Unicode real, no mesmo tamanho e linha
 * tipográfica da fala. O navegador aplica o fallback de fonte por caractere,
 * sem rasterizar os símbolos em um canvas minúsculo.
 */
const KAOMOJI_PATTERN = /(?:\([^()\n]{1,38}\)(?:[وﾉノง]+)?|\+_+\+|ಠ_ಠ|╯▔皿▔\)╯)/gu;

export function renderPixelKaomojis(container, originalText) {
  if (!container || typeof originalText !== "string") return;
  const document = container.ownerDocument;
  const matches = [...originalText.matchAll(KAOMOJI_PATTERN)];
  if (!matches.length) return;

  const fragment = document.createDocumentFragment();
  let cursor = 0;

  for (const match of matches) {
    const value = match[0];
    const index = match.index ?? 0;
    if (index > cursor) {
      fragment.append(document.createTextNode(originalText.slice(cursor, index)));
    }

    const kaomoji = document.createElement("span");
    kaomoji.className = "chess-rpg-pixel-kaomoji";
    kaomoji.textContent = value;
    kaomoji.setAttribute("aria-label", value);
    kaomoji.dataset.kaomoji = "true";
    kaomoji.style.display = "inline";
    kaomoji.style.fontFamily = "inherit";
    kaomoji.style.fontSize = "1em";
    kaomoji.style.fontWeight = "inherit";
    kaomoji.style.fontStyle = "inherit";
    kaomoji.style.lineHeight = "inherit";
    kaomoji.style.letterSpacing = "inherit";
    kaomoji.style.color = "inherit";
    kaomoji.style.verticalAlign = "baseline";
    kaomoji.style.whiteSpace = "nowrap";
    fragment.append(kaomoji);

    cursor = index + value.length;
  }

  if (cursor < originalText.length) {
    fragment.append(document.createTextNode(originalText.slice(cursor)));
  }

  container.replaceChildren(fragment);
}
