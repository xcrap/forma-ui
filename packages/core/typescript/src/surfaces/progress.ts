/** CSS cannot read an attribute as a number yet, so a ring gets its share of the turn from here. */
export function enhanceProgressRing(root: HTMLProgressElement) {
  const { style, ownerDocument } = root;
  const draw = () => style.setProperty('--fui-progress-value', String(Math.max(0, root.position)));
  const observer = new MutationObserver(draw);
  observer.observe(root, { attributes: true, attributeFilter: ['value', 'max'] });
  if (root.hasAttribute('value')) {
    // The first value is where it stands and not something that happened, so nothing moves.
    if (!style.getPropertyValue('--fui-progress-value')) {
      const { requestAnimationFrame } = ownerDocument.defaultView!;
      style.transition = 'none';
      requestAnimationFrame(() => requestAnimationFrame(() => (style.transition = '')));
    }
    draw();
  }
  return () => observer.disconnect();
}
