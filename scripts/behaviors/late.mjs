import { build } from 'esbuild';
import { only } from '../catalog-browser.mjs';

/*
  React takes over what is in a <Suspense> later than the component around it. Until then that part
  has to stay as the server has sent it, or React throws it away with everything that somebody has
  typed or ticked there. After that it works like any other. A difference that React finds is an
  error in the console, and fails the check by itself.
*/

const bundles = new Map();
const scenes = (env) => {
  if (!bundles.has(env))
    bundles.set(
      env,
      build({
        entryPoints: [new URL('late-scenes.jsx', import.meta.url).pathname],
        bundle: true,
        write: false,
        format: 'iife',
        jsx: 'automatic',
        logLevel: 'silent',
        define: { 'process.env.NODE_ENV': JSON.stringify(env) },
      }).then(({ outputFiles }) => outputFiles[0].text),
    );
  return bundles.get(env);
};

const wait = (page, time) =>
  page.evaluate((ms) => new Promise((done) => setTimeout(done, ms)), time);

/** `before` is what a person does while the part is late, and `after` what holds once it has come. */
const checkLate = (steps) =>
  only('React', async (tools) => {
    const { page, expect } = tools;
    for (const env of ['development', 'production']) {
      await page.addScriptTag({ content: await scenes(env) });
      for (const [name, { before, after }] of Object.entries(steps)) {
        await page.evaluate((name) => window.show(name), name);
        const scene = page.locator('#scene');
        await expect(scene.locator('[data-mounted]').first(), name).toBeAttached();
        // Longer than it takes to ask React for the first time.
        await wait(page, 450);
        expect(await page.evaluate(() => window.untouched()), name + ' is left alone').toBe(true);
        await before?.({ ...tools, scene });
        await page.evaluate(() => window.arrive());
        await after({ ...tools, scene });
      }
    }
  });

/** One of our components in another. It starts by itself. */
const nested = (id) => ({
  after: ({ scene, expect }) =>
    expect(scene.locator(`[data-fui="${id}"] [data-fui="${id}"]`)).toHaveAttribute(
      'data-mounted',
      '',
    ),
});
const typed = (after) => ({
  before: ({ scene }) => scene.locator('input:not([type="radio"])').fill('typed'),
  async after(tools) {
    await tools.expect(tools.scene.locator('[data-fui="input"]')).toHaveValue('typed');
    await after(tools);
  },
});

export default {
  table: checkLate({
    table: {
      before: ({ scene }) => scene.getByLabel('c', { exact: true }).check(),
      async after({ page, scene, expect }) {
        await expect(scene.locator('[data-part="grip"]')).toHaveCount(1);
        await expect(scene.getByLabel('c', { exact: true }), 'the tick is kept').toBeChecked();
        await scene.getByLabel('a', { exact: true }).check();
        expect(await page.evaluate(() => window.said.at(-1))).toEqual(['c', 'a']);
        await scene.getByRole('button', { name: 'Name' }).click();
        await expect(scene.locator('tbody tr').first()).toContainText('a');
      },
    },
    rows: {
      // The order waits for the rows, which would not be in their place for React.
      before: ({ scene }) => scene.getByRole('button', { name: 'Name' }).click(),
      async after({ scene, expect }) {
        await expect(scene.locator('tbody tr')).toHaveText(['a', 'b', 'c']);
        await expect(scene.locator('tbody :checked')).toHaveCount(1);
        await expect(scene.getByLabel('a', { exact: true }), 'as the page says').toBeChecked();
      },
    },
    cards: {
      after: ({ scene, expect }) =>
        // Nothing in the rows says that React has come, and nobody touches them.
        expect(scene.locator('td')).toHaveAttribute('data-label', 'Name'),
    },
  }),
  input: checkLate({
    clearable: typed(async ({ scene, expect }) => {
      await scene.locator('[data-part="clear"]').click();
      await expect(scene.locator('input')).toHaveValue('');
    }),
  }),
  radio: checkLate({
    counted: typed(({ scene, expect }) =>
      expect(scene.locator('[data-part="count"]')).toContainText('5/9'),
    ),
  }),
  field: checkLate({
    field: typed(async ({ page, scene, expect }) => {
      await scene.locator('input').press('End');
      await page.keyboard.type('s');
      await scene.locator('input').blur();
      await expect(scene.locator('[data-part="error"]')).toHaveCount(1);
    }),
    sent: {
      // Nothing can be written beside the field yet, only the focus says where it is.
      async before({ scene, expect }) {
        await scene.getByRole('button', { name: 'Send' }).click();
        await expect(scene.locator('input')).toBeFocused();
      },
      async after({ scene, expect }) {
        await expect(scene.locator('[data-part="error"]'), 'it says why now').toHaveCount(1);
        await expect(scene.locator('input')).toHaveAttribute('aria-invalid', 'true');
        await scene.locator('input').fill('a@b.pt');
        await expect(scene.locator('[data-part="error"]')).toHaveCount(0);
      },
    },
    choices: {
      before: ({ scene }) => scene.getByLabel('X').check(),
      async after({ scene, expect }) {
        await expect(scene.getByLabel('X')).toBeChecked();
        await expect(scene.getByLabel('All')).toHaveJSProperty('indeterminate', true);
      },
    },
    settings: {
      before: ({ scene }) => scene.getByRole('switch').check(),
      after: ({ scene, expect }) => expect(scene.getByRole('switch')).toBeChecked(),
    },
  }),
  'filter-bar': checkLate({
    filters: {
      before: ({ scene }) => scene.getByRole('searchbox').fill('sea'),
      async after({ scene, expect }) {
        await expect(scene.getByRole('searchbox')).toHaveValue('sea');
        await expect(scene.getByRole('button', { name: 'Clear', exact: true })).toBeVisible();
      },
    },
  }),
  sidebar: checkLate({
    sidebar: {
      async after({ scene, expect }) {
        const toggle = scene.getByRole('button', { name: 'Fold' });
        await expect(toggle).toHaveAttribute('aria-expanded', 'true');
        await toggle.click();
        await expect(toggle).toHaveAttribute('aria-expanded', 'false');
      },
    },
  }),
  dialog: checkLate({
    dialog: {
      before: ({ scene }) => scene.getByRole('button', { name: 'Open' }).click(),
      async after({ scene, expect }) {
        await scene.getByRole('button', { name: 'Done' }).click();
        await expect(scene.locator('dialog[open]')).toHaveCount(0);
      },
    },
  }),
  gallery: checkLate({
    gallery: {
      before: ({ scene }) => scene.getByLabel('Select c').check(),
      async after({ page, scene, expect }) {
        await expect(scene.locator('[data-part="handle"]')).toHaveCount(3);
        await expect(scene.getByLabel('Select c'), 'the tick is kept').toBeChecked();
        await expect(scene.locator('[name="order"]')).toHaveCount(3);
        await scene.getByLabel('Select a').check();
        expect(await page.evaluate(() => window.said.at(-1))).toEqual(['c', 'a', 'b']);
        await scene.getByRole('button', { name: 'Move c' }).press('ArrowRight');
        await expect.poll(() => page.evaluate(() => window.said.at(-1))).toEqual(['a', 'c', 'b']);
      },
    },
  }),
  tabs: checkLate({
    written: {
      async after({ scene, expect }) {
        await scene.getByRole('tab', { name: 'Y' }).click();
        await expect(scene.locator('#y')).toBeVisible();
      },
    },
    tabs: nested('tabs'),
  }),
  ...Object.fromEntries(
    'accordion dropdown popover context carousel resizable callout'
      .split(' ')
      .map((id) => [id, checkLate({ [id]: nested(id) })]),
  ),
};
