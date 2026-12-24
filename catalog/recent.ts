/** The component pages opened last, the latest first. The search offers them before anything is typed. */
const key = 'forma-docs-recent';
const most = 4;

export function readRecent(): string[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(key) ?? '[]');
    return Array.isArray(saved) ? saved.filter((id) => typeof id === 'string') : [];
  } catch {
    return [];
  }
}
export function keepRecent(id: string) {
  try {
    // One more than is shown, because the page that is open is left out.
    const ids = [id, ...readRecent().filter((other) => other !== id)].slice(0, most + 1);
    localStorage.setItem(key, JSON.stringify(ids));
  } catch {
    // Without storage the search starts with its full list.
  }
}
