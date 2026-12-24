import { formScope } from '../advanced-forms/shared.js';
import { reveal } from '../reveal.js';
import { attachTips } from '../tips.js';

/** Options that do not fit scroll inside the track. This keeps the chosen one in view. */
export function enhanceSegmented(root) {
  const track = root.querySelector('[data-part="track"]');
  const input = track?.querySelector('input');
  if (!input) return () => {};
  let revealed;

  function show() {
    revealed = track.querySelector('input:checked')?.closest('label');
    reveal(track, revealed);
  }
  // Rendering again must not take the track back from someone who scrolled it.
  function refresh() {
    if (track.querySelector('input:checked')?.closest('label') !== revealed) show();
  }

  const scope = formScope(root, input, refresh);
  root.addEventListener('change', refresh, scope.options);
  // An option that is only an icon shows its name. The radio covers its segment and takes the focus.
  const stopTips = attachTips(track, {
    selector: 'label > input[aria-label]',
    label: (option) => option.getAttribute('aria-label'),
  });
  const observer = new root.ownerDocument.defaultView.ResizeObserver(show);
  for (const box of [track, ...track.children]) observer.observe(box);
  return () => {
    observer.disconnect();
    stopTips();
    scope.dispose();
  };
}
