// Both the catalog and the native example document can receive keyboard focus.
export function handleSearchShortcut(event: KeyboardEvent) {
  if (
    event.defaultPrevented ||
    event.altKey ||
    !(event.ctrlKey || event.metaKey) ||
    event.key.toLowerCase() !== 'k'
  )
    return;
  event.preventDefault();
  document.dispatchEvent(new Event('forma:toggle-search'));
}
