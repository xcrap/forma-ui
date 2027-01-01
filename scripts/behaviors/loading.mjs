import { patience } from '../patience.mjs';
import { only, previewRoot, selectLanguage, showExample } from '../catalog-browser.mjs';

/**
 * The height of an example and of the names under a chart, and the width of the fields. Of a native
 * date with a text in front of it, that is the text.
 */
const sizes = (content) =>
  content.evaluate(async (node) => {
    // Not fonts.ready, which waits in Safari for the code that is held back here. The layout asks
    // for the fonts.
    node.getBoundingClientRect();
    const fonts = Array.from(node.ownerDocument.fonts).filter((font) => font.status === 'loading');
    await Promise.all(fonts.map((font) => font.loaded));
    const parts = node.querySelectorAll(
      '[data-part="legend"], input[data-fui="input"]:not([data-behind]), [data-layout="button"]',
    );
    return [node, ...parts].map((part) => {
      const { width, height } = part.getBoundingClientRect();
      return part === node || part.matches('[data-part]:not(input)') ? height : width;
    });
  });

async function keepsItsSize(page, expect, assert) {
  const example = (slug) => previewRoot(page.locator(`[data-doc-example="${slug}"]`), 'HTML');
  const arrived = Promise.withResolvers();
  const parts = new Set();
  // Not the part that index.js needs itself.
  await page.route(/\/forma\/src\/parts\/(?!shared-)/, async (route) => {
    parts.add(route.request().url());
    await arrived.promise;
    await route.continue();
  });
  await page.reload({ waitUntil: 'domcontentloaded' });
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
    phone.setDefaultTimeout(patience);
    await phone.goto(page.url());
    await selectLanguage(phone, mode);
    await keepsItsSize(phone, expect, assert);
  } finally {
    await phone.close();
  }
}

/** The button of the palette works while the code of the palette is on its way. */
async function opensEarly(tools) {
  await comesLate(tools);
  const { page, expect } = tools;
  const arrived = Promise.withResolvers();
  await page.route(/\/forma\/src\/parts\/(?!shared-)/, async (route) => {
    await arrived.promise;
    await route.continue();
  });
  await page.reload({ waitUntil: 'domcontentloaded' });
  await showExample(page, 'overview');
  const root = previewRoot(page.locator('[data-doc-example="overview"]'), 'HTML');
  const palette = root.locator('dialog');
  // The iframe exists before its entry script runs. Wait for the eager opener,
  // while deliberately keeping the palette module blocked until after typing.
  await expect(root.locator('[data-fui="command"]')).toHaveAttribute('data-mounted', '');
  await root.locator('[data-command-open]').click();
  await expect(palette).toBeVisible();
  await page.keyboard.type('board');
  arrived.resolve();
  await expect(palette.getByRole('option')).toHaveCount(1);
}

const late = Object.fromEntries(
  [
    'calendar',
    'card-stack',
    'carousel',
    'chart',
    'color-picker',
    'date-picker',
    'datetime-picker',
    'dial',
    'file-upload',
    'gallery',
    'heatmap',
    'hold-button',
    'kanban',
    'contents-rail',
    'knob',
    'live-activity',
    'navbar',
    'ruler',
    'signature',
    'slider',
    'swipe-list',
    'time-picker',
    'tree',
    'week-planner',
    'wheel',
    'work-steps',
  ].map((id) => [id, only('HTML', comesLate)]),
);
export default { ...late, command: only('HTML', opensEarly) };
