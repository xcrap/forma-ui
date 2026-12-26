/** Upgrade a labeled glyph-only navigation button; keep custom labels and icons intact. */
export function applyDirectionIcon(button: Element | null, direction: string) {
  if (!button || !button.hasAttribute('aria-label') || button.childElementCount) return;
  const text = button.textContent.trim();
  if (!['←', '→', '↑', '↓', '‹', '›'].includes(text)) return;
  const icon = button.ownerDocument.createElement('span');
  icon.dataset.part = 'direction-icon';
  icon.dataset.direction = direction;
  icon.setAttribute('aria-hidden', 'true');
  icon.textContent = text;
  button.replaceChildren(icon);
}
