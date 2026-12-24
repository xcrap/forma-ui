import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium, expect } from '@playwright/test';
import { build, preview } from 'vite';

const workspace = fileURLToPath(new URL('../', import.meta.url));
const consumer = await mkdtemp(join(tmpdir(), 'forma-consumer-'));
const publicDir = join(consumer, 'public');
const moduleDir = join(workspace, 'node_modules');
const run = (command, args, cwd) => execFileSync(command, args, { cwd, encoding: 'utf8' });

let server;
let browser;
try {
  await cp(join(workspace, 'scripts/package-consumer'), consumer, { recursive: true });
  await mkdir(publicDir);
  await cp(join(consumer, 'native.html'), join(publicDir, 'native.html'));
  const peerPackages = ['react', 'react-dom', '@types/react'];
  const dependencies = {};
  for (const name of peerPackages) {
    const installed = JSON.parse(await readFile(join(moduleDir, name, 'package.json'), 'utf8'));
    dependencies[name] = installed.version;
  }
  await writeFile(
    join(consumer, 'package.json'),
    JSON.stringify({ private: true, type: 'module', dependencies }),
  );
  const packages = JSON.parse(
    run(
      'npm',
      [
        'pack',
        '--json',
        '--pack-destination',
        consumer,
        '--workspace',
        '@forma-ui/core',
        '--workspace',
        '@forma-ui/react',
      ],
      workspace,
    ),
  );
  run(
    'npm',
    [
      'install',
      '--no-audit',
      '--no-fund',
      '--prefer-offline',
      ...packages.map(({ filename }) => './' + filename),
    ],
    consumer,
  );
  await cp(join(consumer, 'node_modules/@forma-ui/core'), join(publicDir, 'forma'), {
    recursive: true,
  });

  const importsOf = async (name) => {
    const css = await readFile(join(publicDir, 'forma/styles', name), 'utf8');
    return Array.from(css.matchAll(/@import '\.\/(.+?)'/g), (match) => match[1]);
  };
  assert.deepEqual(
    await importsOf('index.css'),
    [
      ...(await importsOf('base.css')),
      'workspace.css',
      'inputs.css',
      'insights.css',
      'surfaces.css',
      'action-bar.css',
    ],
    'index.css is base.css and the files that can be left out, in that order',
  );

  const tsconfig = {
    compilerOptions: {
      target: 'ES2022',
      module: 'NodeNext',
      jsx: 'react-jsx',
      strict: true,
      noEmit: true,
    },
    files: ['types.tsx'],
  };
  await writeFile(join(consumer, 'tsconfig.json'), JSON.stringify(tsconfig));
  run(join(moduleDir, '.bin/tsc'), ['-p', 'tsconfig.json'], consumer);

  const ssr = run(process.execPath, ['server.mjs'], consumer);
  assert.match(ssr, /data-ui="tabs"/);
  assert.match(ssr, /role="tabpanel"/);
  await writeFile(join(consumer, 'index.html'), ssr);
  const config = { root: consumer, configFile: false, logLevel: 'warn' };
  await build(config);
  server = await preview({ ...config, preview: { host: '127.0.0.1', port: 0 } });
  const port = server.httpServer.address().port;
  browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL || undefined });
  const page = await browser.newPage();
  const failures = [];
  page.on('pageerror', (error) => failures.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') failures.push(message.text());
  });

  for (const path of ['/native.html', '/']) {
    await page.goto(`http://127.0.0.1:${port}${path}`);
    const button = page.getByRole('button', { name: 'Open review' });
    await expect(button).toHaveCSS('display', 'inline-flex');
    await button.click();
    await expect(page.getByRole('dialog', { name: 'Review article' })).toBeVisible();
    await page.getByRole('button', { name: 'Finished' }).click();
    await expect(button).toBeFocused();
  }
  await page.getByRole('tab', { name: 'Draft' }).focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('tabpanel', { name: 'History' })).toHaveText('Version history');
  const proof = page.getByRole('tab', { name: 'Proof', exact: true });
  const notes = page.getByRole('tab', { name: 'Notes', exact: true });
  await notes.click();
  await expect(proof).toHaveAttribute('aria-selected', 'true');
  await page.getByRole('button', { name: 'Unlock view' }).click();
  await proof.focus();
  await page.keyboard.press('ArrowDown');
  await expect(notes).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('tabpanel', { name: 'Notes' })).toHaveText('Review notes');
  await page.getByRole('button', { name: 'Return to proof' }).click();
  await expect(proof).toHaveAttribute('aria-selected', 'true');
  await page.getByLabel('Cover image').setInputFiles({
    name: 'cover.png',
    mimeType: 'image/png',
    buffer: Buffer.from([1]),
  });
  await expect(page.locator('[data-file-list]')).toContainText('cover.png');
  assert.deepEqual(failures, []);
  console.log(
    'Packed HTML and React packages passed native, SSR, hydration, type and interaction checks.',
  );
} finally {
  await browser?.close();
  if (server)
    await new Promise((resolve, reject) =>
      server.httpServer.close((error) => (error ? reject(error) : resolve())),
    );
  await rm(consumer, { recursive: true, force: true });
}
