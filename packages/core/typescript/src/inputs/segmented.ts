import { formScope } from '../form-scope.js';
import { reveal, unfade } from '../reveal.js';
import { attachTips } from '../tips.js';

/** Options that do not fit scroll inside the track. This keeps the chosen one in view. */
export function enhanceSegmented(root: HTMLElement) {
  const track = root.querySelector<HTMLElement>('[data-part="track"]')!;
  const input = track?.querySelector('input');
  if (!input) return () => {};
  const chosen = () => track.querySelector<HTMLInputElement>('input:checked')?.closest('label');
  // The observer below shows the first one, once the page has its layout. Asking for it here would
  // make the browser work it out again for each control on the page.
  let revealed = chosen();

  function show() {
    revealed = chosen();
    unfade(track);
    reveal(track, revealed);
  }
  // Rendering again must not take the track back from someone who scrolled it.
  function refresh() {
    if (chosen() !== revealed) show();
  }

  const scope = formScope(root, input, refresh);
  root.addEventListener('change', refresh, scope.options);
  // An option that is only an icon shows its name. The radio covers its segment and takes the focus.
  const stopTips = attachTips(track, {
    selector: 'label > input[aria-label]',
    label: (option: HTMLElement) => option.getAttribute('aria-label'),
  });
  const observer = new root.ownerDocument.defaultView!.ResizeObserver(show);
  for (const box of [track, ...track.children]) observer.observe(box);
  return () => {
    observer.disconnect();
    track.style.animationName = '';
    stopTips();
    scope.dispose();
  };
}
