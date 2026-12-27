import { readFile } from 'node:fs/promises';
import { dependencies, parts } from '../packages/tailwind/detect.mjs';
import { groups } from '../packages/tailwind/select.mjs';
import { notices } from './cli-environment.mjs';

// The same build inputs as fui. Keep the executable text in a data file, out
// of the catalog runtime and off the network until somebody opens the picker.
export async function downloadData() {
  const { stylesheet } = await import('./fui-css.mjs');
  const { javascript } = await import('./fui-javascript.mjs');
  const [{ rules, assets, names }, scripts, bootstrap] = await Promise.all([
    stylesheet(),
    javascript(),
    readFile('cli/src/bootstrap.txt', 'utf8'),
  ]);
  const components = [
    ...new Set([
      ...names,
      ...Object.keys(dependencies),
      ...Object.values(dependencies).flat(),
      ...Object.keys(scripts.entries),
      ...Object.values(parts),
    ]),
  ].sort();
  const files = await Promise.all(
    [...assets, ...notices].map(async (name) => [
      name,
      (await readFile('packages/core/' + name)).toString('base64'),
    ]),
  );
  return {
    components,
    rules,
    dependencies,
    groups,
    scripts,
    bootstrap: bootstrap.trimEnd(),
    files: Object.fromEntries(files),
  };
}

export function componentDownloads() {
  const fileName = 'component-downloads.json';
  return {
    name: 'forma-component-downloads',
    configureServer(server) {
      server.middlewares.use('/' + fileName, async (_request, response, next) => {
        try {
          response.setHeader('content-type', 'application/json');
          response.end(JSON.stringify(await downloadData()));
        } catch (error) {
          next(error);
        }
      });
    },
    async generateBundle() {
      this.emitFile({ type: 'asset', fileName, source: JSON.stringify(await downloadData()) });
    },
  };
}
