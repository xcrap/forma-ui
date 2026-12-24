import { closeOnEscape, wordOf } from './shared.js';

function channels(hex) {
  const [r, g, b] = hex
    .slice(1)
    .match(/../g)
    .map((pair) => parseInt(pair, 16) / 255);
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

function hexColor([h, s, l]) {
  const lightness = l / 100;
  const amplitude = (s / 100) * Math.min(lightness, 1 - lightness);
  return (
    '#' +
    [0, 8, 4]
      .map((offset) => {
        const k = (offset + h / 30) % 12;
        const channel = lightness - amplitude * Math.max(-1, Math.min(k - 3, 9 - k, 1));
        return Math.round(255 * channel)
          .toString(16)
          .padStart(2, '0');
      })
      .join('')
  );
}

/** A field of every tint and shade of one hue, and a strip of the hues. */
export function colorMixer(root, input, onColor) {
  const doc = root.ownerDocument;
  const details = doc.createElement('details');
  details.dataset.part = 'mixer';
  details.open = root.dataset.mixer === 'expanded';
  const summary = doc.createElement('summary');
  summary.textContent = wordOf(root, 'mixLabel', 'Mix color');
  const plane = doc.createElement('div');
  plane.dataset.part = 'plane';
  const sliders = ['Hue', 'Saturation', 'Lightness'].map((name, index) => {
    const slider = doc.createElement('input');
    slider.type = 'range';
    slider.max = index ? '100' : '360';
    slider.dataset.channel = name.toLowerCase();
    slider.setAttribute('aria-label', wordOf(root, slider.dataset.channel + 'Label', name));
    return slider;
  });
  const [hue, saturation, lightness] = sliders;
  plane.append(saturation, lightness);
  details.append(summary, plane, hue);
  root.append(details);
  let editing = false;
  // What opened the mixer, and what makes Escape close it again. One that is open from the start
  // is a part of the page, not a layer on it.
  let opener = summary;
  let layer;
  function follow() {
    layer?.abort();
    if (!details.open) opener = summary;
    else if (root.dataset.mixer !== 'expanded') {
      layer = new AbortController();
      closeOnEscape(
        root,
        () => {
          const back = opener;
          show(false);
          back.focus({ preventScroll: true });
        },
        layer.signal,
      );
    }
  }
  details.addEventListener('toggle', follow);
  /** The event comes a moment later, and the next key can be faster. */
  function show(open) {
    details.open = open;
    follow();
  }
  function paint() {
    const values = sliders.map(({ value }) => Number(value));
    for (const [index, slider] of sliders.entries()) {
      slider.setAttribute('aria-valuetext', values[index] + (index ? '%' : '°'));
      slider.disabled = input.matches(':disabled') || input.readOnly;
    }
    plane.toggleAttribute('data-disabled', hue.disabled);
    ['hue', 'x', 'y'].forEach((name, index) =>
      details.style.setProperty('--ui-mix-' + name, String(values[index])),
    );
    details.style.setProperty('--ui-mix', hexColor(values));
    return values;
  }
  function change() {
    editing = true;
    try {
      onColor(hexColor(paint()));
    } finally {
      editing = false;
    }
  }
  function drag(event) {
    const box = plane.getBoundingClientRect();
    saturation.value = String(((event.clientX - box.left) / box.width) * 100);
    lightness.value = String(100 - ((event.clientY - box.top) / box.height) * 100);
    change();
  }
  details.addEventListener('input', change);
  plane.addEventListener('pointerdown', (event) => {
    if (hue.disabled || event.button || !event.isPrimary) return;
    event.preventDefault();
    plane.setPointerCapture(event.pointerId);
    saturation.focus({ preventScroll: true });
    drag(event);
  });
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
    /** Stands in for the color popup of the browser. */
    toggle() {
      show(!details.open);
      if (!details.open) return;
      opener = input;
      saturation.focus();
    },
    sync() {
      if (editing) return;
      const values = channels(input.value);
      sliders.forEach((slider, index) => {
        slider.value = String(values[index]);
      });
      paint();
    },
    remove() {
      layer?.abort();
      details.remove();
    },
  };
}
