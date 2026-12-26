/** Optional, browser-native theme preferences: a look, an accent and a handful of measures. */

/**
 * Each look is a file of its own, styles/themes/<name>.css, except graphite, which index.css has.
 * `light` and `dark` are its accent, the text on it, its soft fill and the focus color. `paper` is
 * the surface that is hardest to read on, in light and in dark.
 */
export const looks = Object.freeze({
  graphite: {
    label: 'Graphite',
    detail: 'Clear whites and grays with a near-black accent.',
    radius: 10,
    spacing: 4,
    height: 36,
    line: 1,
    type: 14,
    motion: 200,
    light: ['#1b1b21', '#ffffff', '#ebebef', '#63636f'],
    dark: ['#ececf1', '#17171b', '#26262d', '#d4d4d9'],
    paper: ['#f1f1f4', '#222228'],
  },
  mist: {
    label: 'Mist',
    detail: 'Cool and a little rounder, with a deep blue accent.',
    radius: 12,
    spacing: 4,
    height: 36,
    line: 1,
    type: 14,
    motion: 200,
    light: ['#2452b8', '#ffffff', '#e2eafc', '#2f63d6'],
    dark: ['#9dbcff', '#0e1a33', '#1b2a47', '#82abff'],
    paper: ['#edf1f6', '#1d2735'],
  },
  linen: {
    label: 'Linen',
    detail: 'Warm and a little squarer, with a bottle green accent.',
    radius: 8,
    spacing: 4,
    height: 36,
    line: 1,
    type: 14,
    motion: 200,
    light: ['#1f4d3c', '#ffffff', '#e4ede8', '#2f6f57'],
    dark: ['#a9d3bf', '#10231b', '#20302a', '#8fc4ac'],
    paper: ['#f0efeb', '#252521'],
  },
  dusk: {
    label: 'Dusk',
    detail: 'Soft mauve and the roundest corners, with an aubergine accent.',
    radius: 14,
    spacing: 4,
    height: 36,
    line: 1,
    type: 14,
    motion: 200,
    light: ['#5a2f63', '#ffffff', '#f0e5f2', '#8a4a92'],
    dark: ['#dfb6e6', '#2a1530', '#33253a', '#cf97d9'],
    paper: ['#f1eef4', '#28222e'],
  },
});

export const defaultTheme = Object.freeze({
  look: 'graphite',
  accent: 'graphite',
  density: 'default',
  radius: 10,
  spacing: 4,
  height: 36,
  line: 1,
  type: 14,
  motion: 200,
});

export const dimensions = Object.freeze({
  radius: { label: 'Corner radius', min: 0, max: 20, step: 1, unit: 'px' },
  spacing: { label: 'Spacing unit', min: 2, max: 8, step: 0.5, unit: 'px' },
  height: { label: 'Control height', min: 28, max: 56, step: 1, unit: 'px' },
  line: { label: 'Line width', min: 1, max: 3, step: 0.5, unit: 'px' },
  type: { label: 'Text size', min: 12, max: 18, step: 0.5, unit: 'px' },
  motion: { label: 'Motion', min: 0, max: 400, step: 10, unit: 'ms' },
});

export const densities = Object.freeze(['compact', 'default', 'comfortable']);

// Each palette supplies a foreground, surface and focus color for both appearances.
export const accents = Object.freeze({
  graphite: {
    label: 'Graphite',
    light: ['#1b1b21', '#ffffff', '#ebebef', '#63636f'],
    dark: ['#ececf1', '#17171b', '#26262d', '#d4d4d9'],
  },
  indigo: {
    label: 'Indigo',
    light: ['#5146b7', '#ffffff', '#f0edff', '#6558ca'],
    dark: ['#b9b1ff', '#211a48', '#312c4a', '#b9b1ff'],
  },
  forest: {
    label: 'Forest',
    light: ['#17674d', '#ffffff', '#e3eee6', '#167350'],
    dark: ['#8bcfad', '#123524', '#293f31', '#9cddb9'],
  },
  ocean: {
    label: 'Ocean',
    light: ['#17618c', '#ffffff', '#e4f1fa', '#116b9c'],
    dark: ['#8acdf2', '#102e40', '#20384a', '#9dd8f8'],
  },
  plum: {
    label: 'Plum',
    light: ['#894362', '#ffffff', '#f8e9f0', '#94496f'],
    dark: ['#efa6c6', '#391c2d', '#452e3c', '#f6b5d0'],
  },
});

/** `system` follows the operating system, and changes with it while a page is open. */
export const appearances = Object.freeze(['light', 'dark', 'system']);

const storageKey = 'forma-theme-settings-v1';
const changeEvent = 'forma:theme-settings';
const appearanceKey = 'forma-theme';
const appearanceEvent = 'forma:appearance';
const prefersDark = '(prefers-color-scheme: dark)';
// What a document shows, under a name that every copy of this file finds, such as that of a frame.
const shown = Symbol.for('forma-ui.theme');
// The mode chosen in a document that cannot save it.
const unsaved = Symbol.for('forma-ui.appearance');
// A script in the head may write the saved theme into such a style, before the first paint.
const earlyStyle = 'style[data-forma-theme-settings]';

/* Color. Lightness is worked out in OKLCH, where a step looks the same for every hue. */

const channels = (hex) => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16) / 255);
const toLinear = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const toGamma = (c) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);
const toHex = (rgb) =>
  '#' +
  rgb
    .map((c) =>
      Math.round(Math.min(1, Math.max(0, c)) * 255)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('');
const blend = (a, b, share) => {
  const other = channels(b);
  return toHex(channels(a).map((c, i) => c + (other[i] - c) * share));
};

function luminance(hex) {
  const [r, g, b] = channels(hex).map(toLinear);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** The WCAG contrast of two colors written as #rrggbb, from 1 to 21. */
export function contrast(a, b) {
  const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (high + 0.05) / (low + 0.05);
}

function toOklch(hex) {
  const [r, g, b] = channels(hex).map(toLinear);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const x = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const y = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    Math.hypot(x, y),
    Math.atan2(y, x),
  ];
}

/** Colors that a screen cannot show give up chroma, never lightness or hue. */
function fromOklch(L, C, h) {
  for (let c = C; ; c = Math.max(0, c - 0.004)) {
    const [a, b] = [c * Math.cos(h), c * Math.sin(h)];
    const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
    const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
    const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
    const rgb = [
      4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
      -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
      -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
    ];
    if (!c || rgb.every((v) => v > -0.0005 && v < 1.0005)) return toHex(rgb.map(toGamma));
  }
}

/** The first color from L on, in steps of `step`, that passes. */
function seek([L, C, h], step, passes) {
  let color = fromOklch(L, C, h);
  for (let l = L; !passes(color) && l > 0 && l < 1;) color = fromOklch((l += step), C, h);
  return color;
}

/** Text on the accent stays readable while the pointer is on it and the fill moves toward it. */
const carries = (accent, ink) =>
  contrast(accent, ink) >= 4.5 && contrast(blend(accent, ink, 0.14), ink) >= 4.5;
const readable = ([accent, ink, soft, focus], paper) =>
  carries(accent, ink) &&
  contrast(accent, paper) >= 4.5 &&
  contrast(accent, soft) >= 4.5 &&
  contrast(focus, paper) >= 3;

function partners(hex, side, paper) {
  const [L, C, h] = toOklch(hex);
  if (side === 'light') {
    const ok = (color) => carries(color, '#ffffff') && contrast(color, paper) >= 4.5;
    const accent = ok(hex) ? hex : seek([L, C, h], -0.004, ok);
    const soft = seek(
      [0.93, Math.min(0.045, C * 0.4), h],
      0.004,
      (c) => contrast(c, accent) >= 4.5,
    );
    const focus =
      contrast(hex, paper) >= 3 ? hex : seek([L, C, h], -0.004, (c) => contrast(c, paper) >= 3);
    return [accent, '#ffffff', soft, focus];
  }
  const ink = fromOklch(0.2, Math.min(0.05, C * 0.4), h);
  const ok = (color) => carries(color, ink) && contrast(color, paper) >= 4.5;
  // Your own color where it can be read on dark, or else a paler one of the same hue.
  const accent = ok(hex) ? hex : seek([Math.max(L, 0.74), Math.min(0.13, C), h], 0.004, ok);
  const soft = seek(
    [0.33, Math.min(0.055, C * 0.45), h],
    -0.004,
    (c) => contrast(c, accent) >= 4.5,
  );
  return [accent, ink, soft, accent];
}

const isHex = (value) => typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value);
const isKeyOf = (object, key) => typeof key === 'string' && Object.hasOwn(object, key);
const lookOf = (name) => looks[isKeyOf(looks, name) ? name : 'graphite'];

/**
 * An accent and its partners for one look: [accent, text on it, soft fill, focus] in light and in
 * dark. `accent` is 'look' for the look's own, a name from `accents` or any #rrggbb. Text on the
 * accent, and the accent as text, always reach 4.5:1 and the focus color 3:1. Where that needs a
 * lighter or darker color than the one asked for, `adjusted` is true for that side.
 */
export function accentColors(accent, look = 'graphite') {
  const { light, dark, paper } = lookOf(look);
  if (!isHex(accent) && !isKeyOf(accents, accent))
    return { light: [...light], dark: [...dark], adjusted: { light: false, dark: false } };
  const preset = accents[accent];
  const asked = preset ? preset.light[0] : accent.toLowerCase();
  const side = (name, i) =>
    preset && readable(preset[name], paper[i])
      ? [...preset[name]]
      : partners(asked, name, paper[i]);
  const result = { light: side('light', 0), dark: side('dark', 1) };
  const wanted = (name) => (preset ? preset[name][0] : asked);
  return {
    ...result,
    adjusted: {
      light: result.light[0] !== wanted('light'),
      dark: result.dark[0] !== wanted('dark'),
    },
  };
}

/** The measured contrast of everything the accent touches: one row per pair and side. */
export function contrastReport(input) {
  const { accent, look } = normalizeTheme(input);
  const colors = accentColors(accent, look);
  return ['light', 'dark'].flatMap((side, i) => {
    const [fill, ink, soft, focus] = colors[side];
    const paper = lookOf(look).paper[i];
    return [
      ['Text on accent', ink, fill, 4.5],
      ['Accent as text', fill, paper, 4.5],
      ['Accent on its soft fill', fill, soft, 4.5],
      ['Focus ring', focus, paper, 3],
    ].map(([label, color, on, needs]) => {
      const ratio = Math.floor(contrast(color, on) * 100) / 100;
      return { side, label, color, on, ratio, needs, passes: ratio >= needs };
    });
  });
}

/* Settings */

const fits = (value, { min, max, step }) =>
  Number.isFinite(value) && value >= min && value <= max && Number.isInteger(value / step);

/** Complete, valid settings from anything. What is missing or wrong comes from the look. */
export function normalizeTheme(input) {
  const given = input && typeof input === 'object' ? input : {};
  const look = isKeyOf(looks, given.look) ? given.look : defaultTheme.look;
  const own = look === 'graphite' ? 'graphite' : 'look';
  const accent = isHex(given.accent) ? given.accent.toLowerCase() : given.accent;
  const theme = {
    look,
    accent: isHex(accent) || isKeyOf(accents, accent) ? accent : own,
    density: densities.includes(given.density) ? given.density : defaultTheme.density,
  };
  for (const [key, range] of Object.entries(dimensions))
    theme[key] = fits(given[key], range) ? given[key] : looks[look][key];
  return theme;
}

/** Only what differs from the look itself, beside its name. */
function changes(theme) {
  const own = normalizeTheme({ look: theme.look });
  return Object.fromEntries(
    Object.entries(theme).filter(([key, value]) => key === 'look' || value !== own[key]),
  );
}

const letters = { radius: 'r', spacing: 's', height: 'h', line: 'l', type: 't', motion: 'm' };

/** A theme as a short word for a link, such as `mist-ocean-compact-r6`. */
export function encodeTheme(input) {
  const { look, accent, density, ...sizes } = changes(normalizeTheme(input));
  return [
    look,
    accent && accent.replace('#', 'x'),
    density,
    ...Object.entries(sizes).map(([key, value]) => letters[key] + value),
  ]
    .filter(Boolean)
    .join('-');
}

/** Settings from such a word, or null when it is not one. Safe with anything from an address. */
export function decodeTheme(text) {
  if (typeof text !== 'string' || text.length > 100) return null;
  const [look, ...words] = text.split('-');
  if (!isKeyOf(looks, look)) return null;
  const theme = { look };
  for (const word of words) {
    const size = /^([a-z])(\d{1,3}(?:\.5)?)$/.exec(word);
    const key = size && Object.keys(letters).find((name) => letters[name] === size[1]);
    if (key) theme[key] = Number(size[2]);
    else if (densities.includes(word)) theme.density = word;
    else if (isKeyOf(accents, word)) theme.accent = word;
    else if (/^x[0-9a-f]{6}$/.test(word)) theme.accent = '#' + word.slice(1);
    else return null;
  }
  return normalizeTheme(theme);
}

function decode(serialized) {
  try {
    return normalizeTheme(JSON.parse(serialized));
  } catch {
    return { ...defaultTheme };
  }
}

const savedTheme = (source) => decode(source.localStorage.getItem(storageKey));

export function readTheme(source = window) {
  const doc = source.document;
  const early = doc.querySelector(earlyStyle);
  const active = doc[shown]?.settings ?? early?.dataset.formaThemeSettings;
  if (active) return decode(active);
  try {
    return savedTheme(source);
  } catch {
    return { ...defaultTheme };
  }
}

/* CSS */

const rem = (px) => px / 16 + 'rem';
const accentNames = ['accent', 'on-accent', 'accent-soft', 'focus'];

/** The accent as a look writes it, so every mode and section inside mixes it anew. */
function accentLines({ accent, look }) {
  const colors = accentColors(accent, look);
  return [
    ...accentNames.map((name, i) => `--fui-look-${name}: ${colors.light[i]};`),
    ...accentNames.map((name, i) => `--fui-look-${name}-dark: ${colors.dark[i]};`),
  ];
}

/**
 * The settings as CSS, to load after index.css and the file of the look. For a section, pass its
 * `selector`; the section needs data-look, which also names the look it starts from.
 */
export function themeCss(input, { selector = ':root' } = {}) {
  const theme = normalizeTheme(input);
  const { look, density } = theme;
  const changed = changes(theme);
  const attributes = [
    look !== defaultTheme.look && `data-look="${look}"`,
    density !== defaultTheme.density && `data-density="${density}"`,
  ].filter(Boolean);
  const lines = [
    `--fui-radius: ${rem(theme.radius)};`,
    `--fui-space-unit: ${rem(theme.spacing)};`,
    `--fui-control-height: ${rem(theme.height)};`,
  ];
  if ('line' in changed) lines.push(`--fui-line-width: ${theme.line}px;`);
  if ('type' in changed) lines.push(`--fui-type-scale: calc(${theme.type} / 14);`);
  // Through the look, so that a visitor who asked for less motion still gets none.
  if ('motion' in changed) lines.push(`--fui-look-motion: ${theme.motion}ms;`);
  if (theme.accent !== 'look') lines.push(...accentLines(theme));
  const file = look === defaultTheme.look ? '' : ` with styles/themes/${look}.css`;
  const note = attributes.length ? `/* For <html ${attributes.join(' ')}>${file}. */\n` : '';
  return `${note}${selector} {\n  ${lines.join('\n  ')}\n}`;
}

/**
 * A look file of your own: the text of the file it starts from (`source`, empty for graphite) with
 * these settings written into it, under a new name. Density stays an attribute.
 */
export function lookCss(input, { name = 'custom', source = '' } = {}) {
  const theme = normalizeTheme(input);
  const id = /^[a-z][a-z0-9-]*$/.test(name) ? name : 'custom';
  const base = /\[data-look=[^\]]*\]\s*\{([^}]*)\}/.exec(source)?.[1] ?? '';
  const values = new Map(
    [...base.replace(/\/\*[^]*?\*\//g, '').matchAll(/(--fui-look[\w-]*):\s*([^;]+);/g)].map(
      ([, key, value]) => [key, value.replace(/\s+/g, ' ').trim()],
    ),
  );
  const set = (line) => values.set(...line.slice(0, -1).split(/: (.*)/s, 2));
  values.set('--fui-look', id);
  set(`--fui-look-radius: ${rem(theme.radius)};`);
  set(`--fui-look-spacing: ${rem(theme.spacing)};`);
  set(`--fui-look-height: ${rem(theme.height)};`);
  set(`--fui-look-line: ${theme.line}px;`);
  set(`--fui-look-type: calc(${theme.type} / 14);`);
  set(`--fui-look-motion: ${theme.motion}ms;`);
  if (theme.accent !== 'look') accentLines(theme).forEach(set);
  const lines = [...values].map(([key, value]) => `    ${key}: ${value};`).join('\n');
  return (
    `/* Load it after index.css and set data-look="${id}" on the page or on any section. */\n` +
    `@layer fui.tokens, fui.looks, fui.components;\n\n` +
    `@layer fui.looks {\n  [data-look='${id}'] {\n${lines}\n  }\n}\n`
  );
}

/* A look in a document */

// Each address in full, because build tools look for these words to find the file.
const lookFiles = {
  graphite: () => new URL('../styles/themes/graphite.css', import.meta.url),
  mist: () => new URL('../styles/themes/mist.css', import.meta.url),
  linen: () => new URL('../styles/themes/linen.css', import.meta.url),
  dusk: () => new URL('../styles/themes/dusk.css', import.meta.url),
};

/** Where the file of a look is, beside this module. */
export const lookUrl = (look) => lookFiles[look]?.().href;

function hasLook(look, doc) {
  if (look === 'graphite') return true;
  const probe = doc.createElement('i');
  probe.dataset.look = look;
  doc.documentElement.append(probe);
  const found = doc.defaultView?.getComputedStyle(probe).getPropertyValue('--fui-look').trim();
  probe.remove();
  return found === look;
}

/**
 * Load the file of a look once. A page that already has it, from its own <link> or its bundle,
 * loads nothing. Resolves when the look can be shown, or cannot be found.
 */
export async function loadLook(look, doc = document) {
  if (!isKeyOf(looks, look) || hasLook(look, doc)) return;
  let link = doc.querySelector(`link[data-forma-look="${look}"]`);
  if (!link) {
    link = doc.createElement('link');
    link.rel = 'stylesheet';
    link.href = lookUrl(look);
    link.dataset.formaLook = look;
    doc.head.append(link);
  }
  if ('formaLoaded' in link.dataset) return;
  await new Promise((resolve) => {
    // A link that failed before we listened says nothing more.
    setTimeout(resolve, 4000);
    link.addEventListener('load', () => resolve((link.dataset.formaLoaded = '')), { once: true });
    // Whoever asks for this look again, once the network is back, gets another try.
    link.addEventListener('error', () => resolve(link.remove()), { once: true });
  });
}

const isDefault = (preferences) =>
  Object.keys(changes(preferences)).length === 1 && preferences.look === defaultTheme.look;

function stateOf(doc) {
  if (!doc[shown]) {
    const { look, density } = doc.documentElement.dataset;
    // The attributes a page was written with. They return when the settings are back at the defaults.
    // Beside a style from an early script, they are the visitor's choice as well.
    doc[shown] = { page: doc.querySelector(earlyStyle) ? {} : { look, density }, css: '' };
  }
  return doc[shown];
}

/** Not in a <style>, which a strict Content-Security-Policy does not allow. */
function setCss(doc, state, css) {
  // The DOM of a test runner has no such sheets.
  if (!doc.adoptedStyleSheets) return;
  if (!state.sheet && css) state.sheet = new doc.defaultView.CSSStyleSheet();
  if (state.css !== css) state.sheet.replaceSync((state.css = css));
  if (css && !doc.adoptedStyleSheets.includes(state.sheet))
    doc.adoptedStyleSheets.push(state.sheet);
}

function applyTheme(doc, preferences) {
  const root = doc.documentElement;
  const state = stateOf(doc);
  const serialized = JSON.stringify(preferences);
  state.settings = serialized;
  const show = () => {
    // Another choice was made while the file was on its way.
    if (state.settings !== serialized) return;
    // At the factory defaults the underlying app stylesheet remains authoritative.
    const factory = isDefault(preferences);
    const { page } = state;
    const { look, density } = factory ? page : preferences;
    const set = (key, value) => {
      if (value === undefined) delete root.dataset[key];
      else if (root.dataset[key] !== value) root.dataset[key] = value;
    };
    set('look', look === 'graphite' && !page.look ? undefined : look);
    set('density', density === 'default' && !page.density ? undefined : density);
    setCss(doc, state, factory ? '' : themeCss(preferences));
    doc.querySelector(earlyStyle)?.remove();
  };
  if (hasLook(preferences.look, doc)) show();
  else loadLook(preferences.look, doc).then(show);
}

/** Save the settings and show them on every open page. `saveTheme({ look: 'mist' })` is enough. */
export function saveTheme(input, source = window) {
  const preferences = normalizeTheme(input);
  try {
    if (isDefault(preferences)) source.localStorage.removeItem(storageKey);
    else source.localStorage.setItem(storageKey, JSON.stringify(changes(preferences)));
  } catch {
    // The active document still receives the selection when storage is unavailable.
  }
  applyTheme(source.document, preferences);
  source.dispatchEvent(new CustomEvent(changeEvent, { detail: preferences }));
}

export function watchTheme(callback, source = window) {
  const changedHere = (event) => callback(normalizeTheme(event.detail));
  const changedElsewhere = (event) => {
    if (event.key === storageKey || event.key === null) callback(decode(event.newValue));
  };
  // A page that the Back button brings back was asleep, and has heard of no change.
  const wokenUp = (event) => {
    if (!event.persisted) return;
    let theme;
    try {
      theme = savedTheme(source);
    } catch {
      // Without storage it keeps the one that it shows.
      return;
    }
    callback(theme);
  };
  source.addEventListener(changeEvent, changedHere);
  source.addEventListener('storage', changedElsewhere);
  source.addEventListener('pageshow', wokenUp);
  return () => {
    source.removeEventListener(changeEvent, changedHere);
    source.removeEventListener('storage', changedElsewhere);
    source.removeEventListener('pageshow', wokenUp);
  };
}

/** Anything that is no mode becomes the one the page starts with: `data-theme-start`, or light. */
function asAppearance(value, source) {
  const { themeStart } = source.document.documentElement.dataset;
  return [value, themeStart].find((mode) => appearances.includes(mode)) ?? 'light';
}

/** The saved choice of light, dark or system. When nothing is saved, what the page starts with. */
export function readAppearance(source = window) {
  let saved = source.document[unsaved];
  try {
    saved ??= source.localStorage.getItem(appearanceKey);
  } catch {
    // Without storage the page has what it starts with.
  }
  return asAppearance(saved, source);
}

export function saveAppearance(value, source = window) {
  const appearance = asAppearance(value, source);
  delete source.document[unsaved];
  try {
    source.localStorage.setItem(appearanceKey, appearance);
  } catch {
    // The choice still applies to the open page when storage is unavailable.
    source.document[unsaved] = appearance;
  }
  source.dispatchEvent(new CustomEvent(appearanceEvent, { detail: appearance }));
}

export function watchAppearance(callback, source = window) {
  const changedHere = (event) => callback(asAppearance(event.detail, source));
  const changedElsewhere = (event) => {
    if (event.key === appearanceKey || event.key === null)
      callback(asAppearance(event.newValue, source));
  };
  const wokenUp = (event) => event.persisted && callback(readAppearance(source));
  source.addEventListener(appearanceEvent, changedHere);
  source.addEventListener('storage', changedElsewhere);
  source.addEventListener('pageshow', wokenUp);
  return () => {
    source.removeEventListener(appearanceEvent, changedHere);
    source.removeEventListener('storage', changedElsewhere);
    source.removeEventListener('pageshow', wokenUp);
  };
}

/** Whether the page is dark now. In the mode `system` that is up to the device. */
export function isDark(source = window) {
  const { theme } = source.document.documentElement.dataset;
  return theme === 'dark' || (theme === 'system' && source.matchMedia(prefersDark).matches);
}

/** Tells when the page turns dark or light, whether by a choice, in another tab or by the device. */
export function watchDark(callback, source = window) {
  let dark = isDark(source);
  const check = () => {
    if (isDark(source) !== dark) callback((dark = !dark));
  };
  const device = source.matchMedia(prefersDark);
  const page = new MutationObserver(check);
  device.addEventListener('change', check);
  page.observe(source.document.documentElement, { attributeFilter: ['data-theme'] });
  return () => {
    device.removeEventListener('change', check);
    page.disconnect();
  };
}

/** Subscribe a document to its own preferences or those of a same-origin host window. */
export function syncTheme(doc = document, source = window, { appearance = true } = {}) {
  applyTheme(doc, readTheme(source));
  const stopWatching = watchTheme((value) => applyTheme(doc, value), source);
  const { dataset } = doc.documentElement;
  const apply = (value) => {
    dataset.theme = value;
  };
  // A page that is written with a mode keeps it. `data-theme-start` says that the mode is the
  // visitor's choice, and what it was before there was one. A script in the head may set both.
  let stopAppearance;
  if (appearance && (!dataset.theme || dataset.themeStart)) {
    dataset.themeStart ??= asAppearance(undefined, source);
    apply(readAppearance(source));
    stopAppearance = watchAppearance(apply, source);
  }
  const targetWindow = doc.defaultView;
  function dispose() {
    stopWatching();
    stopAppearance?.();
    targetWindow?.removeEventListener('pagehide', onPageHide);
  }
  function onPageHide(event) {
    if (!event.persisted) dispose();
  }
  targetWindow?.addEventListener('pagehide', onPageHide);
  return dispose;
}
