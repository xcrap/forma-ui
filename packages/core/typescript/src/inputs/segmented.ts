import { partId } from '../advanced-forms/flyout.js';
import { emitChange } from '../advanced-forms/shared.js';
import { made } from '../enhance.js';
import { focusedIn } from '../focus.js';
import { formScope } from '../form-scope.js';
import { reveal, unfade } from '../reveal.js';
import { attachTips } from '../tips.js';
import { standFor } from '../validation.js';

/** A radio cannot turn itself off. Give the choice a toggle button and keep the radio for its form. */
function toggles(root: HTMLElement, track: HTMLElement, signal: AbortSignal) {
  const radios = Array.from(
    track.querySelectorAll<HTMLInputElement>(':scope > span > label > input[type="radio"]'),
  );
  const buttons = radios.map((radio) => {
    const label = radio.closest('label')!;
    const id = label.id;
    if (!id) label.id = partId('segment');
    const button = made(root.ownerDocument.createElement('button'));
    button.type = 'button';
    label.after(button);
    label.setAttribute('aria-hidden', 'true');
    radio.hidden = true;
    const forget = standFor(radio, button);
    signal.addEventListener('abort', () => {
      button.remove();
      if (!id) label.removeAttribute('id');
      label.removeAttribute('aria-hidden');
      radio.hidden = false;
      forget();
    });
    button.addEventListener('click', (event) => {
      if (event.defaultPrevented || radio.matches(':disabled')) return;
      const pressed = !radio.checked;
      const change = new CustomEvent('fui:before-segment-change', {
        bubbles: true,
        cancelable: true,
        detail: { value: pressed ? radio.value : '' },
      });
      if (!root.dispatchEvent(change)) return;
      radio.checked = pressed;
      emitChange(radio);
    });
    return button;
  });

  function refresh() {
    const focused = focusedIn(track);
    const chosen = radios.findIndex((radio) => radio.checked && !radio.disabled);
    const stop = buttons.findIndex(
      (button, index) => button === focused && !radios[index]!.disabled,
    );
    const entry =
      stop >= 0 ? stop : chosen >= 0 ? chosen : radios.findIndex((radio) => !radio.disabled);
    buttons.forEach((button, index) => {
      const radio = radios[index]!;
      button.disabled = radio.disabled;
      button.tabIndex = index === entry ? 0 : -1;
      button.setAttribute('aria-pressed', String(radio.checked));
      const name = radio.getAttribute('aria-label');
      if (name) {
        button.removeAttribute('aria-labelledby');
        button.setAttribute('aria-label', name);
      } else {
        button.removeAttribute('aria-label');
        button.setAttribute('aria-labelledby', radio.closest('label')!.id);
      }
    });
  }
  track.addEventListener('focusin', refresh, { signal });
  track.addEventListener(
    'keydown',
    (event) => {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
      const enabled = buttons.filter((button) => !button.matches(':disabled'));
      const index = enabled.indexOf(event.target as HTMLButtonElement);
      if (index < 0) return;
      const step = getComputedStyle(track).direction === 'rtl' ? -1 : 1;
      const next = {
        ArrowRight: index + step,
        ArrowLeft: index - step,
        ArrowDown: index + 1,
        ArrowUp: index - 1,
        Home: 0,
        End: enabled.length - 1,
      }[event.key];
      if (next === undefined) return;
      event.preventDefault();
      enabled.at(next % enabled.length)?.focus();
    },
    { signal },
  );
  refresh();
  return refresh;
}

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
    update?.();
    if (chosen() !== revealed) show();
  }

  const clearable = root.hasAttribute('data-clearable');
  const scope = formScope(
    root,
    input,
    refresh,
    clearable ? Array.from(track.querySelectorAll('input')) : [],
  );
  const update = clearable ? toggles(root, track, scope.options.signal) : undefined;
  root.addEventListener('change', refresh, scope.options);
  // An option that is only an icon shows its name. The radio covers its segment and takes the focus.
  const stopTips = attachTips(track, {
    selector: 'label > input[aria-label], [data-icon-only] [data-part="track"] > span > button',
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
