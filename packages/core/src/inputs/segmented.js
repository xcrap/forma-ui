import { formScope } from '../advanced-forms/shared.js';
import { attachTips } from '../tips.js';

const PEEK = 24;

/** Options that do not fit scroll inside the track. This keeps the chosen one in view. */
export function enhanceSegmented(root) {
  const track = root.querySelector('[data-part="track"]');
  const input = track?.querySelector('input');
  if (!input) return () => {};
  let revealed;

  function reveal() {
    const chosen = track.querySelector('input:checked')?.closest('label');
    revealed = chosen;
    if (!chosen || track.scrollWidth <= track.clientWidth) return;
    const view = track.getBoundingClientRect();
    const box = chosen.getBoundingClientRect();
    // A piece of the neighbor shows that there is more, unless the option needs the room itself.
    const peek = Math.max(0, Math.min(PEEK, (view.width - box.width) / 2));
    const before = box.left - peek - view.left;
    const after = box.right + peek - view.right;
    if (before < 0) track.scrollBy({ left: before });
    else if (after > 0) track.scrollBy({ left: after });
  }
  // Rendering again must not take the track back from someone who scrolled it.
  function refresh() {
    if (track.querySelector('input:checked')?.closest('label') !== revealed) reveal();
  }

  const scope = formScope(root, input, refresh);
  root.addEventListener('change', refresh, scope.options);
  // An option that is only an icon shows its name. The radio covers its segment and takes the focus.
  const stopTips = attachTips(track, {
    selector: 'label > input[aria-label]',
    label: (option) => option.getAttribute('aria-label'),
  });
  const observer = new root.ownerDocument.defaultView.ResizeObserver(reveal);
  for (const box of [track, ...track.children]) observer.observe(box);
  return () => {
    observer.disconnect();
    stopTips();
    scope.dispose();
  };
}
