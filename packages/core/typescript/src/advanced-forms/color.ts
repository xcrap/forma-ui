import type { Listen } from '../events.js';
import { made } from '../enhance.js';
import { localeOf } from '../locale.js';
import { word } from '../words.js';
import { colorMixer } from './color-mixer.js';
import { formScope, glyph, updateInput } from './shared.js';

interface Color {
  channels: number[];
  alpha: number;
}

const clamp = (value: number) => Math.min(1, Math.max(0, value));
/** Three channels from 0 to 1, and an opacity, as #rrggbb or #rrggbbaa. */
const hexOf = (channels: number[], alpha: number = 1) =>
  '#' +
  [...channels, ...(alpha < 1 ? [alpha] : [])]
    .map((value) =>
      Math.round(clamp(value) * 255)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('');

/** How much light a color gives off, as WCAG counts it. */
const luminance = (channels: number[]) =>
  channels
    .map((value) => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4))
    .reduce((sum, value, index) => sum + value * [0.2126, 0.7152, 0.0722][index], 0);

/**
 * A native color input with its value as text, swatches and a mixer. An `<input type="range">` with
 * data-part="alpha" adds an opacity. The browser reads every notation, so all of CSS can be typed.
 */
export function enhanceColor(root: HTMLElement) {
  const input = root.querySelector<HTMLInputElement>('input[type="color"]')!;
  const text = root.querySelector<HTMLInputElement>('[data-part="hex"]')!;
  if (!input || !text) return () => {};
  const doc = root.ownerDocument;
  const alpha = root.querySelector<HTMLInputElement>('input[data-part="alpha"]');
  const swatches = root.querySelector<HTMLElement>('[data-part="swatches"]')!;
  const probe = doc.createElement('i');
  probe.hidden = true;
  // Forced colors would answer with the one of the system.
  probe.style.forcedColorAdjust = 'none';
  /** The numbers of a color in one color space, or undefined if it is not one. */
  function read(color: string, space: string = 'srgb') {
    const hex = space === 'srgb' && /^#([\da-f]{2})([\da-f]{2})([\da-f]{2})$/i.exec(color);
    if (hex) return { channels: hex.slice(1).map((part) => parseInt(part, 16) / 255), alpha: 1 };
    probe.style.color = '';
    probe.style.color = `color-mix(in ${space}, ${color}, ${color})`;
    if (!probe.style.color) return undefined;
    // It is only there to be asked.
    root.append(probe);
    const [x, y, z, opacity = 1] = doc
      .defaultView!.getComputedStyle(probe)
      .color.replace(/none/g, '0')
      .match(/-?[\d.]+(e-?\d+)?/g)!
      .map(Number);
    probe.remove();
    return { channels: [x, y, z], alpha: opacity };
  }
  const opacity = () => (alpha ? Number(alpha.value) / Number(alpha.max || 100) : 1);
  /** The value in the notation that the page asked for. */
  function write() {
    const { format } = root.dataset;
    const part = opacity();
    const tail = part < 1 ? ` / ${Math.round(part * 100)}%)` : ')';
    const { channels } = read(input.value, format === 'oklch' ? format : undefined)!;
    if (format === 'oklch')
      return `oklch(${channels.map((value, index) => +value.toFixed(index < 2 ? 3 : 1)).join(' ')}${tail}`;
    if (format === 'rgb')
      return `rgb(${channels.map((value) => Math.round(value * 255)).join(' ')}${tail}`;
    return hexOf(channels, part).toUpperCase();
  }
  const mixer = colorMixer(root, input, {
    field: text.parentElement!,
    onColor(color: string) {
      const hex = hexOf(read(color)!.channels);
      updateInput(input, hex);
      return hex;
    },
  });
  const ratio = new Intl.NumberFormat(localeOf(root), { maximumFractionDigits: 1 });
  let contrast: HTMLElement | undefined;
  /** Say in words how well text in this color reads on another one, or the other way around. */
  function compare(color: Color) {
    const behind = root.dataset.contrast && read(root.dataset.contrast);
    if (!behind) {
      contrast?.remove();
      contrast = undefined;
      return;
    }
    if (!contrast) {
      contrast = doc.createElement('p');
      contrast.dataset.part = 'contrast';
      contrast.append(doc.createElement('span'), doc.createElement('output'));
      contrast.firstChild!.textContent = word(root, 'contrastSample');
      (contrast.firstChild as Element).setAttribute('aria-hidden', 'true');
      root.append(made(contrast));
    }
    const [sample, words] = contrast.children as HTMLCollectionOf<HTMLElement>;
    sample.style.color = hexOf(color.channels, color.alpha);
    sample.style.backgroundColor = root.dataset.contrast!;
    // What shines through an opacity counts as well.
    const seen = color.channels.map(
      (value, index) => value * color.alpha + behind.channels[index] * (1 - color.alpha),
    );
    const [dark, light] = [luminance(seen), luminance(behind.channels)].sort((a, b) => a - b);
    // Rounded down, or a color that just fails would look as if it passed.
    const value = Math.floor(((light + 0.05) / (dark + 0.05)) * 10) / 10;
    const verdict = value >= 4.5 ? 'contrastText' : value >= 3 ? 'contrastLarge' : 'contrastWeak';
    words.textContent = word(root, verdict + 'Label', { ratio: ratio.format(value) });
  }
  const add =
    swatches && root.hasAttribute('data-swatch-add') ? doc.createElement('button') : undefined;
  if (add) {
    add.type = 'button';
    add.dataset.part = 'swatch-add';
    add.setAttribute('aria-label', word(root, 'swatchAddLabel'));
    add.append(glyph(doc, 'plus'));
    swatches.append(made(add));
  }
  // What is off because the color is. What the page has switched off itself stays off.
  const idle = new Map<
    (HTMLButtonElement | HTMLInputElement) & { readOnly?: boolean },
    'readOnly' | 'disabled'
  >();
  function rest() {
    for (const [part, name] of idle) part[name] = false;
    idle.clear();
    const off = input.matches(':disabled');
    if (!off && !input.readOnly) return;
    const stop = (
      part: ((HTMLButtonElement | HTMLInputElement) & { readOnly?: boolean }) | null,
      name: 'disabled' | 'readOnly',
    ) => {
      if (!part || part[name]) return;
      part[name] = true;
      idle.set(part, name);
    };
    stop(text, off ? 'disabled' : 'readOnly');
    stop(alpha, 'disabled');
    for (const swatch of root.querySelectorAll<HTMLButtonElement>('button[data-color]'))
      stop(swatch, 'disabled');
  }
  let typing = false;
  let last: string | undefined;
  /** With `keep`, what someone is typing stays, unless the color is another one by now. */
  function sync(keep?: boolean) {
    // Out of the page nothing has a style to read. React refreshes a tree that was taken out, too.
    if (!root.isConnected) return;
    const color = { channels: read(input.value)!.channels, alpha: opacity() };
    const value = write();
    const same = hexOf(color.channels, color.alpha);
    rest();
    mixer.sync(color.channels, input.value);
    if (!keep || value !== last || !text.matches(':focus')) {
      if (!typing) text.value = value;
      text.setCustomValidity('');
    }
    root.style.setProperty('--_color', input.value);
    alpha?.setAttribute('aria-valuetext', Math.round(color.alpha * 100) + '%');
    const off = input.matches(':disabled') || input.readOnly;
    let known = false;
    for (const swatch of root.querySelectorAll<HTMLButtonElement>('button[data-color]')) {
      const own = read(swatch.dataset.color!);
      if (own) swatch.style.setProperty('--swatch', swatch.dataset.color!);
      const on = Boolean(own) && hexOf(own!.channels, own!.alpha) === same;
      swatch.setAttribute('aria-pressed', String(on));
      known ||= on;
    }
    if (add) {
      const held = add.matches(':focus');
      // Swatches of the page come before it, also those that React adds.
      if (swatches.lastElementChild !== add) swatches.append(add);
      add.disabled = known || off;
      if (held) (swatches.querySelector<HTMLElement>('[aria-pressed="true"]') ?? add).focus();
    }
    compare(color);
    if (last !== undefined && value !== last)
      root.dispatchEvent(new CustomEvent('fui:color-change', { bubbles: true, detail: { value } }));
    last = value;
  }
  function choose(color: Color) {
    if (alpha) updateInput(alpha, String(Math.round(color.alpha * Number(alpha.max || 100))));
    updateInput(input, hexOf(color.channels));
  }
  const scope = formScope(root, input, (reset) => sync(!reset));
  const listen: Listen = (node, type, handler) =>
    node.addEventListener(type, handler as EventListener, scope.options);
  for (const node of [input, alpha].filter(Boolean))
    for (const type of ['input', 'change'] as const) listen(node!, type, () => sync());
  // The swatch opens the mixer, not the color window of the browser.
  listen(input, 'click', (event) => {
    event.preventDefault();
    if (!input.readOnly) mixer.toggle(input);
  });
  listen(text, 'input', () => {
    // The first figures of a hex value are a color too, but not the one that is meant.
    if (/^#?[\da-f]{0,5}$/i.test(text.value)) return;
    const color = read(text.value);
    if (!color) return;
    typing = true;
    choose(color);
    typing = false;
  });
  listen(text, 'change', () => {
    const typed = text.value.trim();
    const color = read(/^[\da-f]{3,8}$/i.test(typed) ? '#' + typed : typed);
    if (color) {
      choose(color);
      sync();
      // A pattern in the page speaks for itself.
    } else if (typed && !text.pattern) text.setCustomValidity(word(root, 'invalidLabel'));
  });
  listen(root, 'click', (event) => {
    if (input.matches(':disabled') || input.readOnly) return;
    const button = (event.target as HTMLElement).closest<HTMLButtonElement>('button[data-color]');
    const color = button && read(button.dataset.color!);
    if (color) choose(color);
    if (!add?.contains(event.target as Node)) return;
    const value = write();
    const asked = new CustomEvent('fui:swatch-add', {
      bubbles: true,
      cancelable: true,
      detail: { value },
    });
    if (!root.dispatchEvent(asked)) return;
    const swatch = doc.createElement('button');
    swatch.type = 'button';
    swatch.dataset.color = value;
    swatch.setAttribute('aria-label', value);
    add.before(swatch);
    add.focus();
    sync();
  });
  sync();
  return () => {
    scope.dispose();
    for (const [part, name] of idle) part[name] = false;
    mixer.remove();
    contrast?.remove();
    add?.remove();
  };
}
