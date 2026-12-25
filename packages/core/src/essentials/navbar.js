import { composing } from '../composing.js';

export function enhanceNavbar(nav) {
  const trigger = nav.querySelector(':scope > [data-part="trigger"]');
  if (!trigger) return () => {};
  nav.dataset.enhanced = '';

  function toggle() {
    // Safari does not focus a button after pointer activation. Keep Escape scoped to this nav.
    trigger.focus({ preventScroll: true });
    trigger.setAttribute('aria-expanded', String(trigger.getAttribute('aria-expanded') !== 'true'));
  }
  function follow(event) {
    if (event.target.closest('a[href]')) trigger.setAttribute('aria-expanded', 'false');
  }
  function escape(event) {
    // A field in the bar can have used it.
    if (event.defaultPrevented || composing(event)) return;
    // A menu that is open in the bar has the first one.
    if (event.target.closest('[data-fui="dropdown"]:has(> [aria-expanded="true"])')) return;
    if (event.key === 'Escape' && trigger.getAttribute('aria-expanded') === 'true') {
      event.preventDefault();
      trigger.setAttribute('aria-expanded', 'false');
      trigger.focus();
    }
  }
  trigger.addEventListener('click', toggle);
  nav.addEventListener('click', follow);
  nav.addEventListener('keydown', escape);
  return () => {
    trigger.removeEventListener('click', toggle);
    nav.removeEventListener('click', follow);
    nav.removeEventListener('keydown', escape);
    delete nav.dataset.enhanced;
  };
}
