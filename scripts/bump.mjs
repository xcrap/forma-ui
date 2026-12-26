/*
  bun run bump patch       a fix: 0.1.0 becomes 0.1.1
  bun run bump minor       something new: 0.1.0 becomes 0.2.0
  bun run bump 1.0.0       any other step

  One plain number for the package, the fui command and the docs. It also closes the "Next" part of
  the changelog, with the day. Commit the result, then see RELEASE.md for the way to npm.
*/
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const { version } = JSON.parse(readFileSync('package.json', 'utf8'));
const [major, minor, patch] = version.split('.').map(Number);
const step = process.argv[2];
const next =
  { patch: `${major}.${minor}.${patch + 1}`, minor: `${major}.${minor + 1}.0` }[step] ?? step;
assert.match(next ?? '', /^\d+\.\d+\.\d+$/, 'Say patch, minor or a number such as 1.0.0');
const order = (value) => value.split('.').reduce((sum, part) => sum * 1e4 + Number(part), 0);
assert.ok(order(next) > order(version), `${next} is not newer than ${version}`);

const changes = {
  'package.json': [`"version": "${version}"`, `"formafui": "${version}"`],
  'packages/package.json': [`"version": "${version}"`],
  'cli/Cargo.toml': [`version = "${version}"`],
  'cli/Cargo.lock': [`name = "fui"\nversion = "${version}"`],
  'package-lock.json': [
    `"name": "forma-ui-workspace",\n  "version": "${version}"`,
    `"name": "forma-ui-workspace",\n      "version": "${version}"`,
    `"formafui": "${version}"`,
    `"name": "formafui",\n      "version": "${version}"`,
  ],
  'CHANGELOG.md': ['## Next\n'],
};
// The address for a page without a build step has the whole number. With @0.1 a browser that kept
// index.js would ask the next version for parts that only the old one has.
const address = `formafui@${version}/`;
for (const file of ['README.md', 'packages/README.md']) changes[file] = [address];
// The day by the clock of whoever publishes.
const today = new Date().toLocaleDateString('sv-SE');
// All or nothing: read and check every file before the first one is written.
const written = Object.entries(changes).map(([file, places]) => {
  let text = readFileSync(file, 'utf8');
  for (const place of places) {
    const times = text.split(place).length - 1;
    assert.ok(
      place === address ? times : times === 1,
      `${file} has ${times} times ${JSON.stringify(place)}`,
    );
    const now =
      file === 'CHANGELOG.md' ? `## ${next} (${today})\n` : place.replaceAll(version, next);
    text = text.replaceAll(place, () => now);
  }
  return [file, text];
});
for (const [file, text] of written) writeFileSync(file, text);
console.log(`${version} → ${next}`);
// The site and the data in the command say the number, too. Without this they keep the old one
// until the next build. What was published stays: dist/release has the number in its names.
const built = existsSync('dist') ? readdirSync('dist').filter((name) => name !== 'release') : [];
for (const path of [...built.map((name) => join('dist', name)), 'cli/generated'])
  rmSync(path, { recursive: true, force: true });
console.log(
  'Removed the site in dist and cli/generated, which had the old number. Build them again.',
);
