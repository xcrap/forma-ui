/** What cannot be undone does not answer to a click before its button can ask for more. */
export function guardHold(button: HTMLElement) {
  function stop(event: Event) {
    if (button.dataset.state) return;
    event.preventDefault();
    event.stopImmediatePropagation();
  }
  button.addEventListener('click', stop, true);
  return () => button.removeEventListener('click', stop, true);
}
