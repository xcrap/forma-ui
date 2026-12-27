import { made } from '../enhance.js';
import { word } from '../words.js';
import { bindFlyout, partId } from './flyout.js';
import { closeOnEscape, glyph } from './shared.js';

/** Hue, saturation and lightness of three channels from 0 to 1. */
function hslOf([r, g, b]: number[]) {
  const high = Math.max(r, g, b);
  const low = Math.min(r, g, b);
  const delta = high - low;
  const lightness = (high + low) / 2;
  if (!delta) return [0, 0, Math.round(lightness * 100)];
  const sector =
    high === r ? (g - b) / delta : high === g ? (b - r) / delta + 2 : (r - g) / delta + 4;
  return [
    (Math.round(sector * 60) + 360) % 360,
    Math.round((delta / (1 - Math.abs(2 * lightness - 1))) * 100),
    Math.round(lightness * 100),
  ];
}

/**
 * A field of every tint and shade of one hue, and a strip of the hues. It opens over the page, so
 * nothing around it moves. With `data-mixer="collapsed"` it folds out under the value instead, and
 * with `"expanded"` it is there from the start.
 */
export function colorMixer(
  root: HTMLElement,
  input: HTMLInputElement,
  { field, onColor }: { field: HTMLElement; onColor: (color: string) => string },
) {
  const doc = root.ownerDocument;
  const { mixer } = root.dataset;
  const floating = mixer !== 'collapsed' && mixer !== 'expanded';
  const box = made(doc.createElement(floating ? 'div' : 'details'));
  box.dataset.part = 'mixer';
  const name = word(root, 'mixLabel');
  // The control that shows the mixer: the title of what folds out, or a button in the field.
  const opener = doc.createElement(floating ? 'button' : 'summary');
  if (floating) {
    (opener as HTMLButtonElement).type = 'button';
    opener.dataset.part = 'mixer-trigger';
    opener.setAttribute('aria-label', name);
    opener.setAttribute('aria-haspopup', 'dialog');
    opener.setAttribute('aria-expanded', 'false');
    opener.append(glyph(doc, 'chevron-down'));
    box.id = partId('mixer');
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-label', name);
    opener.setAttribute('aria-controls', box.id);
    field.append(made(opener));
  } else {
    opener.textContent = name;
    (box as HTMLDetailsElement).open = mixer === 'expanded';
    box.append(opener);
  }
  const plane = doc.createElement('div');
  plane.dataset.part = 'plane';
  const sliders = ['hue', 'saturation', 'lightness'].map((channel, index) => {
    const slider = doc.createElement('input');
    slider.type = 'range';
    slider.max = index ? '100' : '360';
    slider.dataset.channel = channel;
    slider.setAttribute('aria-label', word(root, channel + 'Label'));
    return slider;
  });
  const [hue, saturation, lightness] = sliders;
  plane.append(saturation, lightness);
  box.append(plane, hue);
  root.append(box);
  let editing = false;
  // The color that the sliders stand for.
  let shown: string | undefined;
  // Where the keys go back to.
  let origin = opener;
  const flyout = (floating &&
    bindFlyout(
      root,
      opener,
      box,
      (reason) => {
        if (reason === 'escape') origin.focus({ preventScroll: true });
        origin = opener;
      },
      { reference: field },
    )) as ReturnType<typeof bindFlyout> | false;
  const isOpen = () => (flyout ? flyout.isOpen : (box as HTMLDetailsElement).open);
  // What makes Escape fold it again. One that is open from the start is a part of the page.
  let layer: AbortController | undefined;
  function follow() {
    layer?.abort();
    if (!(box as HTMLDetailsElement).open) origin = opener;
    else if (mixer !== 'expanded') {
      layer = new AbortController();
      closeOnEscape(
        root,
        () => {
          const back = origin;
          show(false);
          back.focus({ preventScroll: true });
        },
        layer.signal,
      );
    }
  }
  /** The event of a fold comes a moment later, and the next key can be faster. */
  function show(open: boolean) {
    if (flyout) return open ? flyout.open() : flyout.close();
    (box as HTMLDetailsElement).open = open;
    follow();
  }
  /** Stands in for the color popup of the browser. */
  function toggle(from: HTMLElement) {
    show(!isOpen());
    if (!isOpen()) return;
    origin = from;
    saturation.focus();
  }
  if (floating) opener.addEventListener('click', () => toggle(opener));
  else box.addEventListener('toggle', follow);
  function paint() {
    const values = sliders.map(({ value }) => Number(value));
    const off = input.matches(':disabled') || input.readOnly;
    for (const [index, slider] of sliders.entries()) {
      slider.setAttribute('aria-valuetext', values[index] + (index ? '%' : '°'));
      // They stand in the form, and a reset that leaves the color alone has to leave them alone.
      slider.defaultValue = slider.value;
      slider.disabled = off;
    }
    if (floating) (opener as HTMLButtonElement).disabled = off;
    plane.toggleAttribute('data-disabled', off);
    ['hue', 'x', 'y'].forEach((axis, index) =>
      box.style.setProperty('--_mix-' + axis, String(values[index])),
    );
    const color = `hsl(${values[0]} ${values[1]}% ${values[2]}%)`;
    box.style.setProperty('--_mix', color);
    return color;
  }
  function change() {
    editing = true;
    shown = onColor(paint());
    editing = false;
  }
  function drag(event: PointerEvent) {
    const area = plane.getBoundingClientRect();
    saturation.value = String(((event.clientX - area.left) / area.width) * 100);
    lightness.value = String(100 - ((event.clientY - area.top) / area.height) * 100);
    change();
  }
  box.addEventListener('input', change);
  plane.addEventListener('pointerdown', (event) => {
    if (hue.disabled || event.button || !event.isPrimary) return;
    event.preventDefault();
    plane.setPointerCapture(event.pointerId);
    plane.setAttribute('data-held', '');
    saturation.focus({ preventScroll: true });
    drag(event);
  });
  plane.addEventListener('lostpointercapture', () => plane.removeAttribute('data-held'));
  plane.addEventListener('pointermove', (event) => {
    if (plane.hasPointerCapture(event.pointerId)) drag(event);
  });
  // Both directions work from either slider, and the one that moves is the one that is read out.
  plane.addEventListener('keydown', (event) => {
    const across = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    const step = across || { ArrowDown: -1, ArrowUp: 1 }[event.key];
    if (!step) return;
    event.preventDefault();
    const slider = across ? saturation : lightness;
    slider.focus();
    slider.value = String(Number(slider.value) + step * (event.shiftKey ? 10 : 1));
    change();
  });
  return {
    toggle,
    /** Follow a color that was chosen somewhere else. A gray has no hue, so its own stays. */
    sync(rgb: number[], hex: string) {
      if (editing) return;
      if (hex !== shown)
        hslOf(rgb).forEach((value, index) => (sliders[index].value = String(value)));
      shown = hex;
      paint();
    },
    remove() {
      layer?.abort();
      if (flyout) {
        flyout.close();
        opener.remove();
      }
      box.remove();
    },
  };
}
