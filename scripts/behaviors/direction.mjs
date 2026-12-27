import { readFile } from 'node:fs/promises';
import { only } from '../catalog-browser.mjs';
import { patience } from '../patience.mjs';
import { swipe } from './control-surfaces.mjs';
import { plain as bare } from './standards.mjs';

/*
  Where text runs from right to left, the arrow keys and a finger go the other way. The code is the
  same in React, so one of the two is enough.
*/

const read = (path) => readFile(new URL('../../catalog/' + path, import.meta.url), 'utf8');
/** A page of its own that runs from right to left, once everything on it works. */
async function plain(page, body) {
  await bare(page, body, { root: 'dir="rtl"' });
  await page.evaluate(async () => (await import('/forma/src/index.js')).whenReady());
}

/**
 * How much of a picture differs from its mirror image, in per cent. `where` holds the same drawing
 * twice, first from left to right and then the other way.
 */
const notMirrored = async (page, where) => {
  const [one, other] = await Promise.all(
    [0, 1].map(async (index) =>
      (await page.locator(where).nth(index).screenshot()).toString('base64'),
    ),
  );
  return page.evaluate(
    async (sources) => {
      const [one, other] = await Promise.all(
        sources.map(async (source, index) => {
          const image = new Image();
          image.src = 'data:image/png;base64,' + source;
          await image.decode();
          const pen = new OffscreenCanvas(image.width, image.height).getContext('2d');
          if (index) pen.setTransform(-1, 0, 0, 1, image.width, 0);
          pen.drawImage(image, 0, 0);
          return pen.getImageData(0, 0, image.width, image.height).data;
        }),
      );
      if (one.length !== other.length) return 100;
      const wrong = one.filter((value, index) => Math.abs(value - other[index]) > 40);
      return (wrong.length / one.length) * 100;
    },
    [one, other],
  );
};
/** A drawing without words is the same from right to left, seen in a mirror. */
const mirrors =
  (markup) =>
  async ({ page, expect }) => {
    const box = (dir) =>
      // A line of whole pixels in every font, or one of the two would start between two of them.
      `<div class="box" dir="${dir}" style="padding:1rem;inline-size:10rem;line-height:1.5rem">` +
      `${markup}</div>`;
    await plain(page, box('ltr') + box('rtl'));
    await expect.poll(() => notMirrored(page, '.box')).toBeLessThan(0.1);
  };

const checks = {
  switch: mirrors(
    '<input type="checkbox" role="switch" data-fui="switch" aria-label="On" checked>',
  ),
  slider: mirrors(
    '<div data-fui="slider"><input type="range" value="20" aria-label="Volume"></div>',
  ),
  // A square in place of words, because Linux puts letters on whole pixels and then they are not quite
  // mirrored. At this size each width of the arrow is a whole number too.
  link: mirrors(
    '<a data-fui="link" data-external href="#a" aria-label="Away" style="font-size:200px">' +
      '<span style="display:inline-block;inline-size:8px;block-size:8px;background:red"></span></a>',
  ),

  tabs: async ({ page, expect }) => {
    await plain(page, await read('variants/tabs/underline-tabs.html'));
    const tabs = page.getByRole('tab');
    await tabs.first().focus();
    for (const [key, at] of [
      ['ArrowLeft', 1],
      ['ArrowLeft', 2],
      ['ArrowRight', 1],
      ['Home', 0],
    ]) {
      await page.keyboard.press(key);
      await expect(tabs.nth(at), key).toBeFocused();
      await expect(tabs.nth(at)).toHaveAttribute('aria-selected', 'true');
    }
  },

  calendar: async ({ page, expect }) => {
    await plain(
      page,
      `<div data-fui="calendar"><div data-part="fields"><div><label for="day">Day</label>
        <input data-fui="input" type="date" id="day" value="2026-08-12"></div></div>
        <div data-part="month"></div></div>`,
    );
    const day = (date) => page.locator(`[data-date="2026-08-${date}"]`);
    await day(12).focus();
    for (const [key, date] of [
      ['ArrowLeft', 13],
      ['ArrowRight', 12],
      ['ArrowRight', 11],
      ['ArrowDown', 18],
    ]) {
      await page.keyboard.press(key);
      await expect(day(date), key).toBeFocused();
    }
  },

  table: async ({ page, expect }) => {
    await plain(
      page,
      `<div data-fui="table-scroll"><table data-fui="table" data-resizable><thead><tr><th>Name</th>
        <th>Words</th><th>Note</th></tr></thead><tbody><tr><td>Ana</td><td>30</td><td>-</td></tr>
        </tbody></table></div>`,
    );
    const grip = page.getByRole('separator', { name: 'Words' });
    const width = () => grip.evaluate((node) => node.parentElement.getBoundingClientRect().width);
    await grip.focus();
    // Safari puts a column on whole pixels once it has a width of its own.
    const first = Math.round(await width());
    await page.keyboard.press('ArrowLeft');
    await expect.poll(width, 'the edge goes to the left').toBeCloseTo(first + 16, 0);
    await page.keyboard.press('ArrowRight');
    await expect.poll(width).toBeCloseTo(first, 0);
  },

  dropdown: async ({ page, expect }) => {
    await plain(page, await read('variants/dropdown/nested-menus.html'));
    const trigger = page.getByRole('button', { name: 'Story' }).first();
    await trigger.press('ArrowUp');
    const row = page.getByRole('menuitem', { name: 'Move to' });
    await expect(page.getByRole('menuitem').last(), 'ArrowUp starts at the end').toBeFocused();
    await row.focus();
    await page.keyboard.press('ArrowLeft');
    const inner = page.locator('[role="menu"] [role="menu"]:popover-open');
    await expect(inner).toHaveCount(1);
    await expect(inner.locator('[role^="menuitem"]').first()).toBeFocused();
    await page.keyboard.press('ArrowRight');
    await expect(inner).toHaveCount(0);
    await expect(row).toBeFocused();
  },

  dialog: async ({ page, expect }) => {
    // Only a screen that can be touched loads the script for a finger.
    await page.addInitScript(() =>
      Object.defineProperty(Navigator.prototype, 'maxTouchPoints', { get: () => 5 }),
    );
    await plain(page, await read('variants/dialog/side-sheet.html'));
    const dialog = page.locator('dialog').first();
    await page.getByRole('button', { name: 'Review issue' }).click();
    await expect(dialog).toBeVisible();
    // The end of a line is on the left here, and that is where a sheet comes from.
    const box = await dialog.boundingBox();
    expect(box.x).toBe(0);
    await swipe(dialog, { x: box.width * 0.6, rest: 150 });
    await expect(dialog).toBeVisible();
    // The script for the finger can still be on its way.
    await expect(async () => {
      await swipe(dialog, { x: box.width * -0.6, rest: 150 });
      await expect(dialog).toBeHidden({ timeout: 1000 });
    }).toPass({ timeout: patience });
  },
};

export const fixture = true;
export default Object.fromEntries(
  Object.entries(checks).map(([id, run]) => [id, only('HTML', run)]),
);
