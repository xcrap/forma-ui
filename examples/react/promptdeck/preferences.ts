// The inert preview in the showcase always uses the original grid.
type Preference = 'theme' | 'layout' | 'collapsed';

export function preference(key: Preference) {
  try {
    if (window.self === window.top) return localStorage.getItem('fui-promptdeck-' + key);
  } catch {
    // The demo also works with browser storage blocked.
  }
}

export function remember(key: Preference, value: string) {
  try {
    localStorage.setItem('fui-promptdeck-' + key, value);
  } catch {
    // React keeps the current choice for this visit.
  }
}
