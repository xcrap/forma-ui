import { readFileSync } from 'node:fs';
import { strict as assert } from 'node:assert';
import { assemble } from '../catalog/components/download.ts';

// Use exactly the selectors and chunks the binary embedded. The download and
// native build may label their files differently but must agree on every rule.
export function checkDownloads(build) {
  const data = JSON.parse(readFileSync('cli/generated/library.json', 'utf8'));
  const modules = readFileSync('cli/generated/modules.bin');
  data.bootstrap = readFileSync('cli/src/bootstrap.txt', 'utf8').trimEnd();
  for (const chunk of Object.values(data.scripts.chunks)) {
    chunk.code = modules.subarray(...chunk.code).toString();
  }
  const body = (text) =>
    text.replace(/^\/\*![^*]+\*\/\s*(?:\/\* build [\da-f]+ \*\/\s*)?/, '').trimEnd();
  for (const selected of [
    ['button'],
    ['dialog', 'button'],
    ['gallery', 'file-upload', 'tabs', 'copy'],
    data.components,
  ]) {
    const zip = assemble(data, selected);
    const local = build(selected);
    for (const kind of ['css', 'js']) {
      assert.ok(
        body(local[kind]) === body(zip[kind]),
        'Browser and CLI ' + kind + ' differ for ' + selected.join(', '),
      );
    }
  }
}
