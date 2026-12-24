import { previewRoot, selectLanguage, showExample } from '../catalog-browser.mjs';

/** The height of an example and of the names under a chart, and the width of the fields. */
const sizes = (content) =>
  content.evaluate(async (node) => {
    await node.ownerDocument.fonts.ready;
    const parts = node.querySelectorAll(
      '[data-part="legend"], input[data-ui="input"], [data-layout="button"]',
    );
    return [node, ...parts].map((part) => {
      const { width, height } = part.getBoundingClientRect();
      return part === node || part.matches('[data-part]') ? height : width;
    });
  });

async function keepsItsSize(page, expect, assert) {
  const example = (slug) => previewRoot(page.locator(`[data-doc-example="${slug}"]`), 'HTML');
  const arrived = Promise.withResolvers();
  const parts = new Set();
  await page.route('**/forma/src/parts/*.js', async (route) => {
    parts.add(route.request().url());
    await arrived.promise;
    await route.continue();
  });
  await page.reload();
  const examples = page.locator('[data-doc-example]');
  await expect(examples.first()).toBeVisible();
  const slugs = await examples.evaluateAll((sections) =>
    sections.map((section) => section.dataset.docExample),
  );
  const early = new Map();
  for (const slug of slugs) {
    await showExample(page, slug);
    await expect(example(slug)).toBeVisible();
    early.set(slug, await sizes(example(slug)));
  }
  assert.ok(parts.size, 'The code of the component comes by itself');
  arrived.resolve();
  for (const [slug, before] of early) {
    await example(slug).evaluate(async () => {
      const { whenReady } = await import('/forma/src/index.js');
      await whenReady();
    });
    const after = await sizes(example(slug));
    const moved = before.some((size, index) => Math.abs(size - after[index]) > 1);
    assert.ok(!moved, `${slug} is ${before} before its code has come and ${after} after`);
  }
}

/**
 * enhance() loads the code of these with the first one on the page. Until it is there the example
 * has the size that it has afterwards, so nothing around it moves. React has the code at once.
 */
async function comesLate({ page, mode, expect, assert }) {
  if (mode === 'React') return;
  await keepsItsSize(page, expect, assert);
  // For a finger many parts are taller.
  const phone = await page
    .context()
    .browser()
    .newPage({
      viewport: { width: 390, height: 844 },
      reducedMotion: 'reduce',
      hasTouch: true,
      isMobile: true,
    });
  try {
    phone.setDefaultTimeout(6000);
    await phone.goto(page.url());
    await selectLanguage(phone, mode);
    await keepsItsSize(phone, expect, assert);
  } finally {
    await phone.close();
  }
}

export default Object.fromEntries(
  [
    'calendar',
    'carousel',
    'chart',
    'color-picker',
    'command',
    'date-picker',
    'datetime-picker',
    'file-upload',
    'heatmap',
    'kanban',
    'time-picker',
    'tree',
  ].map((id) => [id, comesLate]),
);
