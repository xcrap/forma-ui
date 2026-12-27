import { timeOf } from './motion.js';

/*
  Safari takes the words of a section off the page as soon as it closes, although its room is still
  on the way, and all below it jumps. While a section closes it says so, and the styles then keep the
  words. Nothing in there can be reached any more.
*/
const closing = new WeakMap<HTMLDetailsElement, () => void>();

/** The section is open again, or done with closing. */
export const doneClosing = (section: HTMLDetailsElement) => closing.get(section)?.();

function close(section: HTMLDetailsElement) {
  doneClosing(section);
  section.setAttribute('data-closing', '');
  let words: HTMLElement[] = [];
  let timer = setTimeout(() => {
    // The page may have refused the click. The browser closes a section only after all listeners.
    if (section.open) return done();
    words = Array.from(section.children).filter(
      (child): child is HTMLElement => !child.matches('summary, [inert]'),
    );
    for (const part of words) part.inert = true;
    const { transitionDuration } = getComputedStyle(section, '::details-content');
    const longest = Math.max(...transitionDuration.split(',').map((time) => timeOf(time)));
    timer = setTimeout(done, longest && longest + 100);
  });
  function done() {
    clearTimeout(timer);
    closing.delete(section);
    section.removeAttribute('data-closing');
    for (const part of words) part.inert = false;
  }
  closing.set(section, done);
}

/** Hears the press on the title of a section before the browser opens or closes it. */
export function pressSection(section: HTMLDetailsElement) {
  if (section.open) return close(section);
  doneClosing(section);
  const name = section.getAttribute('name');
  if (!name) return;
  const root = section.getRootNode() as Document | ShadowRoot;
  for (const other of root.querySelectorAll<HTMLDetailsElement>('details[name][open]'))
    if (other !== section && other.getAttribute('name') === name) close(other);
}
