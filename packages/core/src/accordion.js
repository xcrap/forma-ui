export function enhanceAccordion(root) {
  // Native named groups handle both exclusivity and find-in-page reveals.
  if ('name' in root.ownerDocument.createElement('details')) return () => {};
  function keepExclusive(event) {
    const item = event.target;
    const group = item.getAttribute('name');
    if (!item.open || !group || item.parentElement !== root) return;
    for (const sibling of root.children) {
      if (
        sibling !== item &&
        sibling.matches('details') &&
        sibling.getAttribute('name') === group
      ) {
        sibling.open = false;
      }
    }
  }
  root.addEventListener('toggle', keepExclusive, true);
  return () => root.removeEventListener('toggle', keepExclusive, true);
}
