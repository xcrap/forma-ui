import source from '../CHANGELOG.md?raw';

export type ChangeGroup = { title: string; items: string[] };
export type Release = {
  /** 0.2.0, or `next` for what npm does not have yet. */
  id: string;
  /** 2026-12-26, the day of the version. */
  day?: string;
  about: string[];
  groups: ChangeGroup[];
};

/**
 * CHANGELOG.md in parts, the newest version first. A version is `## 0.2.0 (2026-12-26)`, a group in
 * it `### New components`, and a change a point of a list. What came before npm is only in the file.
 */
export function releasesIn(text: string): Release[] {
  const releases: Release[] = [];
  for (const part of text.split(/^## /m).slice(1)) {
    const [heading, ...lines] = part.split('\n');
    const [, id, day] =
      /^(Next|\d+\.\d+\.\d+)(?: \((\d{4}-\d\d-\d\d)\))?$/.exec(heading.trim()) ?? [];
    if (!id) continue;
    const release: Release = { id: id.toLowerCase(), day, about: [], groups: [] };
    for (const line of lines) {
      const change = /^(?:\d+\.|-) (.+)/.exec(line)?.[1];
      if (line.startsWith('### ')) release.groups.push({ title: line.slice(4).trim(), items: [] });
      else if (change) {
        // A list without a heading above it.
        if (!release.groups.length) release.groups.push({ title: '', items: [] });
        release.groups.at(-1)!.items.push(change);
      } else if (line.trim()) release.about.push(line.trim());
    }
    if (release.groups.length) releases.push(release);
  }
  return releases;
}
export const releases = releasesIn(source);

/** The day in words, the same in every place. */
export const dayInWords = (day: string) =>
  new Date(day).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
