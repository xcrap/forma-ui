import { execFileSync } from 'node:child_process';
import {
  chmod,
  copyFile,
  lstat,
  mkdir,
  mkdtemp,
  readFile,
  rename,
  rm,
  writeFile,
} from 'node:fs/promises';
import { homedir } from 'node:os';
import { basename, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { dependencies, parts } from '../packages/tailwind/detect.mjs';
import { groups } from '../packages/tailwind/select.mjs';
import { cliTarget, releaseEnv, rustHost, notices, releaseBinary } from './cli-environment.mjs';
import { stylesheet } from './fui-css.mjs';
import { javascript } from './fui-javascript.mjs';
import { agentCatalog } from './agent-catalog.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
process.chdir(root);
const install = process.argv.includes('--install');
if (install && cliTarget && cliTarget !== rustHost())
  throw new Error('Install a build for this machine');
const folder = resolve('cli/generated');
await mkdir(folder, { recursive: true });
// Cargo tracks the modification time of every include_bytes! and include_str! file.
async function embed(name, data) {
  const file = join(folder, name);
  const old = await readFile(file).catch((error) => {
    if (error.code !== 'ENOENT') throw error;
  });
  const bytes = Buffer.from(data);
  if (!old?.equals(bytes)) await writeFile(file, bytes);
}

const { version } = JSON.parse(await readFile('package.json', 'utf8'));
const manifest = await readFile('cli/Cargo.toml', 'utf8');
if (!manifest.includes('\nversion = "' + version + '"')) throw new Error('Update the CLI version');
const [{ rules, assets, names, knownParts }, scripts, catalog] = await Promise.all([
  stylesheet(),
  javascript(),
  agentCatalog(),
]);
// Keep the docs separate from the build graph. A normal build never decodes examples.
await embed('catalog.json.gz', gzipSync(JSON.stringify(catalog), { level: 9 }));
// Search only needs the reference names and the spelling of fields in examples.
// Keep the punctuation allowed by single() in catalog.rs. After the last dot,
// spelling checks look for a whole name, never for a phrase or its location.
function forSearch({ names, tokens, examples, api, keyboard, parts, uses, text, ...entry }) {
  return {
    ...entry,
    names: [...(names ?? []), ...tokens.map((token) => token.name)],
    examples: examples.map(({ id, name, url, keywords, html = '', react = '' }) => {
      const fields = new Set((html + ' ' + react).match(/[\w:[\]-]+/g));
      return { id, name, url, keywords, fields: [...fields].join(' ') + '\n' };
    }),
  };
}
const search = {
  ...catalog,
  components: catalog.components.map(forSearch),
  patterns: catalog.patterns.map(forSearch),
  guides: catalog.guides.map(forSearch),
};
await embed('search.json.gz', gzipSync(JSON.stringify(search), { level: 9 }));
const { schemaVersion, buildId } = catalog;
await embed(
  'info.json',
  JSON.stringify({
    schemaVersion,
    buildId,
    version: catalog.version,
    componentCount: catalog.components.length,
    exampleCount: catalog.components.reduce((count, item) => count + item.examples.length, 0),
  }),
);
for (const component of catalog.components) {
  for (const { html } of component.examples) {
    for (const [, name] of html.matchAll(/\bdata-part=["']([\w-]+)["']/g)) knownParts.add(name);
  }
}
const drawn = await readFile('packages/core/src/essentials/assets/icons.css', 'utf8');
const components = [
  ...new Set([
    ...names,
    ...Object.keys(dependencies),
    ...Object.values(dependencies).flat(),
    ...Object.keys(scripts.entries),
    ...Object.values(parts),
  ]),
].sort();
const data = {
  components,
  dependencies,
  parts,
  groups,
  rules,
  scripts,
  knownParts: [...knownParts].sort(),
  icons: Array.from(drawn.matchAll(/\[data-icon='([\w-]+)'\]/g), ([, name]) => name).sort(),
};
// The scanner only needs graph edges. Copy selected module bodies straight from the binary.
const bodies = [];
let offset = 0;
for (const chunk of Object.values(scripts.chunks)) {
  const body = Buffer.from(chunk.code);
  bodies.push(body);
  chunk.code = [offset, offset + body.length];
  offset += body.length;
}
await embed('modules.bin', Buffer.concat(bodies));
await embed('library.json', JSON.stringify(data));
const included = [...assets, ...notices];
const definitions = included.map(
  (name) => `("${name}",include_bytes!("../../packages/core/${name}") as &[u8]),`,
);
await embed('assets.rs', '&[\n' + definitions.join('\n') + '\n]\n');
if (process.argv.includes('--prepare')) process.exit(0);
const args = ['build', '--release', '--locked', '--manifest-path', 'cli/Cargo.toml'];
if (cliTarget) args.push('--target', cliTarget);
execFileSync(process.env.CARGO || 'cargo', args, { stdio: 'inherit', env: releaseEnv });
const executable = releaseBinary();
const name = basename(executable);
console.log('Built ' + executable);
if (install) {
  const destination = join(homedir(), '.local', 'bin');
  await mkdir(destination, { recursive: true });
  const path = join(destination, name);
  const old = await lstat(path).catch((error) => {
    if (error.code !== 'ENOENT') throw error;
  });
  if (old && (!old.isFile() || !(await readFile(path)).includes('Forma UI | generated by fui'))) {
    throw new Error(
      'Another program already uses ' + path + '. Choose a different location for ' + executable,
    );
  }
  const staging = await mkdtemp(join(destination, '.fui-'));
  const temp = join(staging, name);
  try {
    await copyFile(executable, temp);
    await chmod(temp, 0o755);
    await rename(temp, path);
  } finally {
    await rm(staging, { recursive: true, force: true });
  }
  console.log('Installed ' + path);
}
