/**
 * Keyboard movement for a list of actions: arrows wrap, Home and End jump, letters search.
 * Returns a keydown handler that reports whether it moved focus.
 */
export function createMenuKeys(items) {
  let query = '';
  let lastKey = 0;

  return function moveFocus(event) {
    if (event.defaultPrevented || event.isComposing) return false;
    if (event.altKey || event.ctrlKey || event.metaKey) return false;
    // Fields inside a panel keep their own arrow keys and typing.
    if (event.target.closest?.('input, select, textarea, [contenteditable]')) return false;
    const options = items();
    if (!options.length) return false;
    const index = options.findIndex((option) => option.contains(event.target));
    let target;
    switch (event.key) {
      case 'ArrowDown':
        target = options[(index + 1) % options.length];
        break;
      case 'ArrowUp':
        target = options.at(index < 0 ? -1 : index - 1);
        break;
      case 'Home':
        target = options[0];
        break;
      case 'End':
        target = options.at(-1);
        break;
      default: {
        if (event.key.length !== 1) return false;
        if (event.timeStamp - lastKey > 500) query = '';
        // A leading space activates the focused item instead of starting a search.
        if (!query && event.key === ' ') return false;
        lastKey = event.timeStamp;
        query += event.key.toLocaleLowerCase();
        // Repeating one letter steps through everything that starts with it.
        const repeated = [...query].every((letter) => letter === query[0]);
        const term = repeated ? query[0] : query;
        const start = repeated ? index + 1 : Math.max(index, 0);
        target = [...options.slice(start), ...options.slice(0, start)].find((option) =>
          option.textContent.trim().toLocaleLowerCase().startsWith(term),
        );
      }
    }
    event.preventDefault();
    target?.focus();
    return true;
  };
}
