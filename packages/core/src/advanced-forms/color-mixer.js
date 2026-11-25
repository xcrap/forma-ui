import { partId } from './flyout.js';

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

export function colorMixer(root, input, onColor) {
  const doc = root.ownerDocument;
  const details = doc.createElement('details');
  details.dataset.part = 'mixer';
  details.open = root.dataset.mixer === 'expanded';
  const summary = doc.createElement('summary');
  summary.textContent = 'Mix color';
  details.append(summary);
  const fields = ['Hue', 'Saturation', 'Lightness'].map((name, index) => {
    const row = doc.createElement('label');
    const label = doc.createElement('span');
    label.textContent = name;
    const value = doc.createElement('span');
    value.setAttribute('aria-hidden', 'true');
    const slider = doc.createElement('input');
    slider.type = 'range';
    slider.id = partId('color');
    row.htmlFor = slider.id;
    slider.max = index === 0 ? '360' : '100';
    slider.dataset.channel = name.toLowerCase();
    row.append(label, value, slider);
    details.append(row);
    return { slider, value };
  });
  root.append(details);
  let editing = false;
  function paint() {
    const values = fields.map(({ slider }) => Number(slider.value));
    for (const [index, { value, slider }] of fields.entries()) {
      const text = values[index] + (index === 0 ? '°' : '%');
      value.textContent = text;
      slider.setAttribute('aria-valuetext', text);
      slider.disabled = input.matches(':disabled') || input.readOnly;
    }
    details.style.setProperty('--ui-mix-hue', String(values[0]));
    details.style.setProperty('--ui-mix-sat', values[1] + '%');
    return values;
  }
  details.addEventListener('input', () => {
    editing = true;
    try {
      onColor(hexColor(paint()));
    } finally {
      editing = false;
    }
  });
  return {
    sync() {
      if (editing) return;
      const values = channels(input.value);
      fields.forEach(({ slider }, index) => {
        slider.value = String(values[index]);
      });
      paint();
    },
    remove() {
      details.remove();
    },
  };
}
