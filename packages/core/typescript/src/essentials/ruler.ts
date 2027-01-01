import { formScope, part, writeInput } from '../advanced-forms/shared.js';
import { coast, mod } from '../coast.js';
import { made } from '../enhance.js';
import type { Detail } from '../events.js';
import { isStill } from '../motion.js';
import { springs } from '../rich/springs.js';
import { clamp, firstWords, isWhole, say, scaleOf, widthOf } from './range-text.js';

/*
  A scale that slides under one needle. The value lives in a native range, so forms, keys and screen
  readers work by themselves. Places on the tape are counted in steps of the range: 0 is its start.
*/

/** How many marks around the needle stand up. */
const NEAR = 5.5;
/** The height of a short, a middle and a long mark in pixels, and how much ink it has. */
const SIZES = [
  [14, 0.26],
  [20, 0.4],
  [26, 0.55],
] as const;

interface Mark {
  node: HTMLElement;
  step?: number;
  size?: number;
}
/** One place of the number, like a wheel of a counter. It shows two characters while it turns. */
interface Digit {
  node: HTMLElement;
  faces: [HTMLElement, HTMLElement];
  wide: number;
}

/** Slow on a step and quick between two, so the number can be read while it moves. */
const pause = (at: number) => at - (0.92 / (2 * Math.PI)) * Math.sin(2 * Math.PI * at);

export function enhanceRuler(root: HTMLElement) {
  const input = root.querySelector<HTMLInputElement>('input[type="range"]')!;
  const output = root.querySelector<HTMLOutputElement>(':scope > output');
  if (!input) return () => {};
  const doc = root.ownerDocument;
  const win = doc.defaultView!;
  const add = (to: Element, name: string) => to.appendChild(part(doc, 'span', name));
  const number = made(add(root, 'number'));
  const tape = made(add(root, 'tape'));
  // The marks fade out to both sides, and the needle does not.
  const band = add(tape, 'marks');
  add(tape, 'needle');
  // As wide as a step, so the styles can say how wide that is, also later.
  const way = add(tape, 'step');
  const sign = add(number, 'sign');
  const digits = add(number, 'digits');
  const unit = add(number, 'unit');
  number.ariaHidden = tape.ariaHidden = 'true';
  sign.textContent = '\u2212';
  const style = win.getComputedStyle(way);
  const calm = win.matchMedia('(prefers-reduced-motion: reduce)');

  // ---- The scale.
  let scale: ReturnType<typeof scaleOf>;
  let count: number;
  /** How many steps the long marks are apart, the figures, and the start from one with a figure. */
  let tall: number;
  let wide: number;
  let zero: number;
  const valueOf = (step: number) =>
    Number((scale.min + step * scale.step).toFixed(scale.places + 3));
  const unitOf = () => root.dataset.unit ?? '';
  /** The words that the page has for a value, if it has its own. */
  function wordsFor(value: number) {
    const text = scale.write(value) + unitOf();
    const said = say(root, { value, text });
    return said === text ? undefined : said;
  }
  function read() {
    scale = scaleOf(root, input);
    const { min, max, step } = scale;
    count = Math.floor((max - min) / step + 1e-6);
    zero = isWhole(min / step) ? Math.round(min / step) : 0;
    tall = Math.max(1, Math.round((Number(root.dataset.detent) || 10 * step) / step));
    // The size of the number fits the widest text, with room for the unit on both sides.
    const room = Math.max(
      ...[min, valueOf(count)].map((value) => {
        const words = wordsFor(value);
        // Letters are smaller than a sign. See the styles.
        const sides = widthOf(unitOf()) * (/\p{L}/u.test(unitOf()) ? 0.42 : 1);
        return words
          ? widthOf(words)
          : widthOf(scale.write(Math.abs(value), true)) + 2 * Math.max(sides, min < 0 ? 0.62 : 0);
      }),
    );
    root.style.setProperty('--_wide', room.toFixed(2));
    side = style.direction === 'rtl' ? -1 : 1;
    for (const mark of [...marks, ...figures]) mark.step = undefined;
    build();
  }

  // ---- The tape. It has as many marks as there is room for. One that leaves comes back at the other side.
  let gap = 10;
  let half = 0;
  let middle = 0;
  let side = 1;
  let dots = 1;
  let isCalm = false;
  let marks: Mark[] = [];
  let figures: Mark[] = [];
  const rise = { lift: 0 };

  function measure() {
    const width = tape.clientWidth;
    // Nothing yet while it is hidden.
    if (!width) return;
    const before = gap;
    gap = parseFloat(style.width) || 10;
    dots = win.devicePixelRatio || 1;
    isCalm = isStill(root);
    half = width / 2;
    middle = Math.round(half);
    band.replaceChildren();
    const most = 2 * Math.ceil(half / gap) + 3;
    const fill = (name: string, length: number): Mark[] =>
      Array.from({ length }, () => ({ node: add(band, name) }));
    figures = fill('figure', 1);
    // Figures that would touch each other leave out every second one, or more.
    const size = parseFloat(win.getComputedStyle(figures[0]!.node).fontSize);
    const ends = [0, count].map((step) => widthOf(figureAt(step)));
    const room = Math.max(...ends) * size;
    wide = tall * ([1, 2, 5, 10, 20, 50].find((times) => tall * times * gap >= room + 12) ?? 100);
    figures.push(...fill('figure', Math.ceil(most / wide) + 1));
    marks = fill('mark', most);
    for (const digit of counter) digit.wide = digit.node.offsetWidth;
    if (gap === before) show(here);
    else row.set();
  }
  const figureAt = (step: number) => {
    const value = valueOf(step);
    // A native range can have a list of names for its values.
    const own = Array.from(input.list?.options ?? []).find((one) => Number(one.value) === value);
    return own?.label || (wordsFor(value) ?? scale.write(value));
  };
  const snap = (x: number) => Math.round(x * dots) / dots;
  const isOn = (step: number) => step >= 0 && step <= count;
  /** Puts a mark where its step is, so many steps from the needle. */
  function put({ node, step }: Mark, away: number, shade: number, grow = '') {
    const isSeen = isOn(step!);
    const x = away * gap;
    // On a wide arc, like the scale of an old radio.
    const turn = root.dataset.face === 'arc' ? x / (half * 2) : 0;
    const to = [
      snap(middle + side * (turn ? Math.sin(turn) * half * 2 : x)),
      turn && (1 - Math.cos(turn)) * half * 2,
    ].map((length) => length.toFixed(2) + 'px');
    const lean = turn ? ` rotate(${(turn * side).toFixed(4)}rad)` : '';
    node.style.transform = isSeen ? `translate(${to})${lean}${grow}` : 'none';
    node.style.opacity = isSeen ? shade.toFixed(3) : '0';
  }
  function show(at: number) {
    if (!half) return;
    const first = Math.round(at) - (marks.length - 1) / 2;
    for (let step = first; step < first + marks.length; step++) {
      const mark = marks[mod(step, marks.length)]!;
      if (mark.step !== step) {
        mark.step = step;
        const isHalf = tall % 2 === 0 && mod(zero + step, tall / 2) === 0;
        const size = mod(zero + step, tall) === 0 ? 2 : Number(isHalf);
        if (mark.size !== size) mark.node.dataset.size = String((mark.size = size));
      }
      // Those at the needle stand up, and more while a hand is on it.
      const near = Math.max(0, 1 - ((step - at) / NEAR) ** 2) ** 2;
      const [high, shade] = SIZES[mark.size!]!;
      const grow = 1 + (near * (5 + 9 * rise.lift)) / high;
      put(mark, step - at, shade + near * (0.1 + 0.3 * rise.lift), ` scaleY(${grow.toFixed(3)})`);
    }
    const from = Math.ceil((first + zero) / wide);
    for (let big = from; big < from + figures.length; big++) {
      const figure = figures[mod(big, figures.length)]!;
      const step = big * wide - zero;
      if (figure.step !== step) figure.node.textContent = isOn(step) ? figureAt(step) : '';
      figure.step = step;
      put(figure, step - at, 1);
    }
    turn(at);
  }

  // ---- The number. The tape turns it like a counter, so it goes back and stops half way too.
  let counter: Digit[] = [];
  let pair: { low: number; texts: [string[], string[]]; signs: [number, number] } | undefined;
  const lettersOf = (step: number) =>
    Array.from(scale.write(Math.abs(valueOf(step)), true)).reverse();

  function build() {
    const [least, most] = [lettersOf(0), lettersOf(count)];
    const longest = least.length > most.length ? least : most;
    const letters = longest.join('');
    pair = undefined;
    unit.textContent = unitOf();
    if (digits.dataset.letters === letters) return;
    digits.dataset.letters = letters;
    digits.replaceChildren();
    counter = longest.map((letter) => {
      const node = part(doc, 'span', 'digit');
      digits.prepend(node);
      const faces = [letter, ''].map((text) => {
        const face = add(node, 'face');
        face.textContent = text;
        return face;
      }) as Digit['faces'];
      return { node, faces, wide: node.offsetWidth };
    });
  }
  function turn(at: number) {
    const exact = clamp(isCalm ? Math.round(at) : at, 0, count);
    const low = Math.floor(exact);
    if (pair?.low !== low) {
      const both = [low, Math.min(low + 1, count)] as const;
      pair = {
        low,
        texts: both.map(lettersOf) as [string[], string[]],
        signs: both.map((step) => Number(valueOf(step) < 0)) as [number, number],
      };
    }
    let way = pause(pause(exact - low));
    const { signs } = pair;
    const minus = signs[0] + (signs[1] - signs[0]) * way;
    let [from, to] = pair.texts;
    // Below zero the figures get smaller on the way up.
    if (signs[0]) [from, to, way] = [to, from, 1 - way];
    let closed = 0;
    for (const [i, { node, faces, wide: width }] of counter.entries()) {
      const letters = [from[i], to[i]];
      const isSame = letters[0] === letters[1];
      // A figure in front comes as the number needs it, and the others make room.
      const open = (letters[0] ? 1 - way : 0) + (letters[1] ? way : 0);
      closed += (1 - open) * width;
      node.style.opacity = open.toFixed(3);
      for (const [k, face] of faces.entries()) {
        const letter = letters[k];
        if (letter && face.textContent !== letter) face.textContent = letter;
        const off = isSame ? 0 : k - way;
        const ink = letter && (!isSame || !k) ? clamp(1 - 1.15 * Math.abs(off), 0, 1) : 0;
        face.style.opacity = ink.toFixed(3);
        face.style.transform = `translateY(${(off * 0.72).toFixed(3)}em)`;
      }
    }
    sign.style.opacity = minus.toFixed(3);
    sign.style.transform = `translateX(${closed.toFixed(2)}px)`;
    number.style.transform = `translateX(${(-closed / 2).toFixed(2)}px)`;
  }

  // ---- What it says.
  const first = firstWords(input, output);
  // React holds on to its own nodes, so the texts change and the nodes stay.
  const small = output?.querySelector('small');
  let said: number | undefined;
  function speak(isResting = true) {
    const value = input.valueAsNumber;
    said = value;
    const words = wordsFor(value) ?? (unitOf() ? undefined : first(value));
    root.toggleAttribute('data-words', words !== undefined);
    const text = words ?? scale.write(value, true);
    if (small && output!.firstChild instanceof win.Text) {
      output!.firstChild.data = text;
      small.textContent = words === undefined ? unitOf() : '';
    } else if (output) output.textContent = text + (words === undefined ? unitOf() : '');
    if (isResting) input.setAttribute('aria-valuetext', words ?? scale.write(value) + unitOf());
  }

  // ---- The hand.
  const scope = formScope(root, input, () => {
    if (input.matches(':disabled')) row.stop();
    row.follow();
    speak();
    // The page can have other words by now.
    for (const figure of figures) figure.step = undefined;
    show(here);
  });
  const { options } = scope;
  let isNear = false;
  const reeds = springs(win, rise, {
    root,
    shares: ['lift'],
    draw: () => show(place()),
    settle() {},
  });
  const lift = (to: number) => reeds.run({ lift: to });
  /** In pixels of its own, also where the page shows it larger or smaller. */
  const offset = ({ clientX }: PointerEvent) => {
    const { left, width } = tape.getBoundingClientRect();
    return (((clientX - left) / width) * tape.clientWidth - middle) * side;
  };
  let here = 0;
  let exact: number | undefined;
  const place = () => here;
  const row = coast(tape, {
    field: input,
    signal: options.signal,
    count: () => count + 1,
    read: () => (input.valueAsNumber - scale.min) / scale.step,
    write: (step) => writeInput(input, String(valueOf(step))),
    size: () => gap,
    give: 6,
    along: offset,
    aside: (event) => Math.round(offset(event) / gap),
    // To the side it always slides. Up and down belongs to the page until the ruler has the focus.
    turned: (x, y) => (x ? (x * side) / gap : input.matches(':focus') ? clamp(-y / gap, -1, 1) : 0),
    slow: 0.5,
    focus() {
      // A script that moves the focus would show the frame for the keys.
      root.toggleAttribute('data-pressed', true);
      input.focus({ preventScroll: true });
    },
    draw(at) {
      here = at;
      show(at);
      if (said !== input.valueAsNumber) speak(false);
      const value = valueOf(clamp(at, 0, count));
      if (value === exact) return;
      const isNew = exact !== undefined;
      exact = value;
      // For what follows it between two steps too, like a photo that turns.
      const detail: Detail<'fui:ruler-slide'> = { value };
      if (isNew) root.dispatchEvent(new CustomEvent('fui:ruler-slide', { bubbles: true, detail }));
    },
    rest() {
      speak();
      lift(isNear ? 0.5 : 0);
    },
  });
  tape.addEventListener('pointerdown', () => 'held' in tape.dataset && lift(1), options);
  for (const type of ['pointerenter', 'pointerleave'] as const)
    tape.addEventListener(
      type,
      ({ pointerType }) => {
        isNear = pointerType === 'mouse' && type === 'pointerenter' && !input.matches(':disabled');
        if (!row.moves) lift(isNear ? 0.5 : 0);
      },
      options,
    );

  // ---- The number can be typed, because a far value takes a finger two or three throws.
  let entry: HTMLInputElement | undefined;
  function edit(isTyped: boolean) {
    if (entry || input.matches(':disabled')) return;
    entry = made(part(doc, 'input', 'entry'));
    const { min } = scale;
    Object.assign(entry, {
      type: 'number',
      step: input.step,
      min: input.min,
      // The keys of a phone that have only figures have no minus.
      inputMode: min < 0 ? '' : 'decimal',
      autocomplete: 'off',
      enterKeyHint: 'done',
      value: isTyped ? '' : String(valueOf(row.goal)),
    });
    const name = input.ariaLabel ?? Array.from(input.labels!, (one) => one.textContent).join(' ');
    entry.setAttribute('aria-label', name.trim());
    root.append(entry);
    // It is not a field of the form, so the form hears nothing of it.
    for (const type of ['input', 'change'])
      entry.addEventListener(type, (event) => event.stopPropagation());
    entry.addEventListener('blur', () => close(true));
    entry.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter' && event.key !== 'Escape') return;
      event.preventDefault();
      event.stopPropagation();
      root.removeAttribute('data-pressed');
      close(event.key === 'Enter');
      input.focus({ preventScroll: true });
    });
    entry.focus({ preventScroll: true });
    entry.select();
  }
  function close(isKept: boolean) {
    const field = entry;
    if (!field) return;
    entry = undefined;
    const value = field.valueAsNumber;
    field.remove();
    if (isKept && Number.isFinite(value) && !input.matches(':disabled'))
      row.go(Math.round((value - scale.min) / scale.step));
  }
  number.addEventListener('click', () => edit(false), options);

  // ---- Keys are those of a range. Page Up and Page Down go to the next long mark, and where it reads from
  // right to left the arrows go the way they point, in Safari too.
  input.addEventListener('blur', () => root.removeAttribute('data-pressed'), options);
  input.addEventListener(
    'keydown',
    (event) => {
      root.removeAttribute('data-pressed');
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      // The key writes itself into the field that opens under it.
      if (/^[\p{Nd}.,\-\u2212]$/u.test(event.key) && !('words' in root.dataset)) return edit(true);
      const now = row.goal;
      const big = (zero + now) / tall;
      const to = {
        ArrowUp: now + 1,
        ArrowDown: now - 1,
        ArrowRight: now + side,
        ArrowLeft: now - side,
        PageUp: (Math.floor(big) + 1) * tall - zero,
        PageDown: (Math.ceil(big) - 1) * tall - zero,
      }[event.key];
      if (to === undefined) return;
      event.preventDefault();
      row.go(to);
    },
    options,
  );
  input.addEventListener('input', row.follow, options);

  // ---- What the page changes.
  const observer = new MutationObserver((records) => {
    if (records.some(({ attributeName }) => attributeName !== 'value')) {
      const steps = () => [scale.min, scale.step, count, side].join();
      const before = steps();
      read();
      if (steps() !== before) row.set();
      else {
        // Another unit, as in 1 day and 2 days. Who holds it goes on.
        speak(!row.moves);
        show(here);
      }
      watch();
    }
    row.follow();
  });
  observer.observe(root, { attributeFilter: ['data-unit', 'data-detent', 'data-face'] });
  observer.observe(input, { attributeFilter: ['min', 'max', 'step', 'value'] });
  observer.observe(doc.documentElement, { attributeFilter: ['dir'] });
  const sizes = new ResizeObserver(measure);
  /** Measures now, or when it is seen: who is asked again always answers. */
  function watch() {
    sizes.disconnect();
    for (const node of [tape, digits, way]) sizes.observe(node);
  }
  calm.addEventListener('change', measure, options);

  const hadText = input.getAttribute('aria-valuetext');
  root.dataset.ready = '';
  read();
  row.set();
  measure();
  watch();
  return () => {
    observer.disconnect();
    sizes.disconnect();
    close(false);
    scope.dispose();
    reeds.stop();
    for (const node of [number, tape]) node.remove();
    if (hadText === null) input.removeAttribute('aria-valuetext');
    else input.setAttribute('aria-valuetext', hadText);
    root.style.removeProperty('--_wide');
    for (const name of ['ready', 'pressed', 'words']) delete root.dataset[name];
  };
}
