/** Optional, browser-native theme preferences for the catalog and HTML demo. */
export const defaultTheme = Object.freeze({
  accent: 'graphite',
  radius: 8,
  spacing: 4,
  height: 40,
});

export const dimensions = Object.freeze({
  radius: { label: 'Corner radius', min: 0, max: 20 },
  spacing: { label: 'Spacing unit', min: 2, max: 8 },
  height: { label: 'Control height', min: 32, max: 56 },
});

// Each palette supplies a foreground, surface and focus color for both appearances.
export const accents = Object.freeze({
  graphite: {
    label: 'Graphite',
    light: ['#1d1d20', '#ffffff', '#f0f0f2', '#63636f'],
    dark: ['#e4e4e7', '#18181b', '#2a2a2e', '#d4d4d9'],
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

const colorProperties = ['--ui-accent', '--ui-on-accent', '--ui-accent-soft', '--ui-focus'];
const storageKey = 'forma-theme-settings-v1';
const changeEvent = 'forma:theme-settings';
const appearanceKey = 'forma-theme';
const appearanceEvent = 'forma:appearance';
const styleSelector = 'style[data-forma-theme-settings]';

export function normalizeTheme(input) {
  const theme = { ...defaultTheme };
  if (!input || typeof input !== 'object') return theme;
  if (typeof input.accent === 'string' && Object.hasOwn(accents, input.accent))
    theme.accent = input.accent;
  for (const [key, { min, max }] of Object.entries(dimensions)) {
    if (Number.isInteger(input[key]) && input[key] >= min && input[key] <= max)
      theme[key] = input[key];
  }
  return theme;
}

function decode(serialized) {
  try {
    return normalizeTheme(JSON.parse(serialized));
  } catch {
    return { ...defaultTheme };
  }
}

export function readTheme(source = window) {
  const active = source.document.querySelector(styleSelector);
  if (active) return decode(active.dataset.formaThemeSettings);
  try {
    return decode(source.localStorage.getItem(storageKey));
  } catch {
    return { ...defaultTheme };
  }
}

export function themeCss(input) {
  const theme = normalizeTheme(input);
  const palette = accents[theme.accent];
  const lengths = [
    ['--ui-radius', theme.radius],
    ['--ui-space-unit', theme.spacing],
    ['--ui-control-height', theme.height],
  ]
    .map(([name, px]) => `  ${name}: ${px / 16}rem;`)
    .join('\n');
  const colors = (mode) =>
    colorProperties.map((name, i) => `  ${name}: ${palette[mode][i]};`).join('\n');
  const dark = colors('dark');
  return (
    `:root {\n${lengths}\n}\n\n` +
    `:root, [data-theme="light"], [data-theme="system"] {\n${colors('light')}\n}\n\n` +
    `[data-theme="dark"] {\n${dark}\n}\n\n` +
    `@media (prefers-color-scheme: dark) {\n  [data-theme="system"] {\n${dark.replace(/^/gm, '  ')}\n  }\n}`
  );
}

function isDefault(preferences) {
  return Object.keys(defaultTheme).every((key) => defaultTheme[key] === preferences[key]);
}

function applyTheme(doc, preferences) {
  let style = doc.querySelector(styleSelector);
  if (!style) {
    style = doc.createElement('style');
    doc.head.append(style);
  }
  style.dataset.formaThemeSettings = JSON.stringify(preferences);
  // At the factory defaults the underlying app stylesheet remains authoritative.
  const css = isDefault(preferences) ? '' : themeCss(preferences);
  if (style.textContent !== css) style.textContent = css;
}

export function saveTheme(input, source = window) {
  const preferences = normalizeTheme(input);
  try {
    if (isDefault(preferences)) source.localStorage.removeItem(storageKey);
    else source.localStorage.setItem(storageKey, JSON.stringify(preferences));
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
  source.addEventListener(changeEvent, changedHere);
  source.addEventListener('storage', changedElsewhere);
  return () => {
    source.removeEventListener(changeEvent, changedHere);
    source.removeEventListener('storage', changedElsewhere);
  };
}

const asAppearance = (value) => (appearances.includes(value) ? value : 'light');

/** The saved choice of light, dark or system. Light when nothing is saved. */
export function readAppearance(source = window) {
  try {
    return asAppearance(source.localStorage.getItem(appearanceKey));
  } catch {
    return 'light';
  }
}

export function saveAppearance(value, source = window) {
  const appearance = asAppearance(value);
  try {
    source.localStorage.setItem(appearanceKey, appearance);
  } catch {
    // The choice still applies to the open page when storage is unavailable.
  }
  source.dispatchEvent(new CustomEvent(appearanceEvent, { detail: appearance }));
}

export function watchAppearance(callback, source = window) {
  const changedHere = (event) => callback(asAppearance(event.detail));
  const changedElsewhere = (event) => {
    if (event.key === appearanceKey || event.key === null) callback(asAppearance(event.newValue));
  };
  source.addEventListener(appearanceEvent, changedHere);
  source.addEventListener('storage', changedElsewhere);
  return () => {
    source.removeEventListener(appearanceEvent, changedHere);
    source.removeEventListener('storage', changedElsewhere);
  };
}

/** Subscribe a document to its own preferences or those of a same-origin host window. */
export function syncTheme(doc = document, source = window, { appearance = true } = {}) {
  applyTheme(doc, readTheme(source));
  const stopWatching = watchTheme((value) => applyTheme(doc, value), source);
  const apply = (value) => {
    doc.documentElement.dataset.theme = value;
  };
  // A catalog that sets its own mode retains ownership; a standalone sample restores it.
  let stopAppearance;
  if (appearance && !doc.documentElement.hasAttribute('data-theme')) {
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
