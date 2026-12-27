import { byKey } from '../by-key.js';
import { composing } from '../composing.js';
import { curveOf, play, timeOf } from '../motion.js';

export function enhanceNavbar(nav: HTMLElement) {
  const trigger = nav.querySelector<HTMLButtonElement>(':scope > [data-part="trigger"]')!;
  if (!trigger) return () => {};
  nav.dataset.enhanced = '';
  const links = nav.querySelector<HTMLElement>(':scope > [data-part="links"]');
  let room: Animation | undefined;

  function rest() {
    room?.cancel();
    room = undefined;
    nav.removeAttribute('data-moving');
    if (links) links.inert = false;
  }
  /** The bar opens like a drawer, and what is below it glides along. The styles say how long. */
  function show(open: boolean, atOnce = byKey()) {
    const style = getComputedStyle(nav);
    // Also half way.
    const from = style.blockSize;
    rest();
    trigger.setAttribute('aria-expanded', String(open));
    const to = style.blockSize;
    const duration = timeOf(style.transitionDuration);
    if (atOnce || !duration || from === to || !links || !nav.animate) return;
    nav.setAttribute('data-moving', '');
    links.inert = !open;
    room = play(nav, { blockSize: [from, to] }, duration, curveOf(style, 'ease-settle'));
    room.onfinish = rest;
  }
  function toggle() {
    // Safari does not focus a button after pointer activation. Keep Escape scoped to this nav.
    trigger.focus({ preventScroll: true });
    show(trigger.getAttribute('aria-expanded') !== 'true');
  }
  function follow(event: Event) {
    // The page behind the link must stand still.
    if ((event.target as HTMLElement).closest<HTMLAnchorElement>('a[href]')) show(false, true);
  }
  function escape(event: KeyboardEvent) {
    // A field in the bar can have used it.
    if (event.defaultPrevented || composing(event)) return;
    // A menu that is open in the bar has the first one.
    if (
      (event.target as HTMLElement).closest<HTMLElement>(
        '[data-fui="dropdown"]:has(> [aria-expanded="true"])',
      )
    )
      return;
    if (event.key === 'Escape' && trigger.getAttribute('aria-expanded') === 'true') {
      event.preventDefault();
      show(false, true);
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
    rest();
    delete nav.dataset.enhanced;
  };
}
