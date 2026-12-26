export function enhanceToggle(button: HTMLButtonElement) {
  function toggle(event: MouseEvent) {
    if (event.defaultPrevented || button.disabled) return;
    const pressed = button.getAttribute('aria-pressed') !== 'true';
    if (!button.hasAttribute('data-controlled'))
      button.setAttribute('aria-pressed', String(pressed));
    button.dispatchEvent(new CustomEvent('fui:toggle', { bubbles: true, detail: { pressed } }));
  }
  button.addEventListener('click', toggle);
  return () => button.removeEventListener('click', toggle);
}
