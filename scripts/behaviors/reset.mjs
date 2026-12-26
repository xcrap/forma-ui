import { build } from 'esbuild';
import { only } from '../catalog-browser.mjs';

/*
  A form reset in React, for every component that holds a value. The page decides a controlled one,
  so a reset leaves it alone, as React does with a controlled text. Any other goes back to what it
  started with. Either way what is seen, what is sent and what the page holds are the same.
*/

let bundle;
const scenes = () =>
  (bundle ??= build({
    entryPoints: [new URL('reset-scenes.jsx', import.meta.url).pathname],
    bundle: true,
    write: false,
    format: 'iife',
    jsx: 'automatic',
    logLevel: 'silent',
    define: { 'process.env.NODE_ENV': '"development"' },
  }).then(({ outputFiles }) => outputFiles[0].text));

/** The ways to reset a form, and what React hands the form for it. */
const button = { reset: (page) => page.locator('[type="reset"]').first().click() };
const script = { reset: (page) => page.evaluate(() => document.querySelector('form').reset()) };
// React resets a form by itself when its action has run.
const action = (does) => ({
  form: { action: does },
  reset: (page) => page.locator('#send').click(),
});

const checkReset = (id) =>
  only('React', async ({ page, expect }) => {
    await page.addScriptTag({ content: await scenes() });
    const look = () => page.evaluate(() => window.look());
    const names = await page.evaluate((id) => window.namesOf(id), id);
    for (const { name, modes, keeps, tells } of names) {
      /** Change it, reset the form, and compare what there is then with what there was before. */
      async function run(what, how, { form, reset }, expected) {
        await page.evaluate(
          ([id, name, how]) => window.show(id, name, how),
          [id, name, { ...how, ...form }],
        );
        const first = await look();
        await page.evaluate(() => window.change());
        const last = await look();
        expect(how.refuse || last.seen, name + ': the change is seen').not.toBe(first.seen);
        const resets = await page.evaluate(() => window.resets);
        await reset(page);
        await page.waitForFunction((before) => window.resets > before, resets);
        expect(await look(), [name, what].join(': ')).toEqual({
          calls: last.calls,
          ...expected(first, last),
        });
      }
      const toFirst = ({ calls, ...first }) => first;
      const toLast = (first, last) => last;

      for (const [way, reset] of Object.entries({ button, script, action: action('') }))
        for (const controlled of modes)
          await run(
            [controlled ? 'controlled' : 'uncontrolled', way].join(', '),
            { controlled },
            reset,
            controlled || keeps
              ? toLast
              : // The page has no state for it, only a copy of what it was told.
                (first, { state, calls }) =>
                  tells ? { ...first, calls: calls + 1 } : { ...first, state, calls },
          );
      for (const controlled of modes)
        await run('a reset that the page calls off', { controlled, prevent: true }, button, toLast);
      if (!modes.includes(true)) continue;
      const how = { controlled: true };
      await run('the page starts over, button', { ...how, onReset: true }, button, toFirst);
      await run('the page starts over, script', { ...how, onReset: true }, script, toFirst);
      await run('the action starts over', how, action('start over'), toFirst);
      await run('the page refuses the change', { ...how, refuse: true }, button, toFirst);
    }
  });

const ids =
  'input textarea checkbox radio switch segmented toggle rating slider select autocomplete pillbox ' +
  'tags-input calendar date-picker time-picker datetime-picker color-picker phone-input otp-input compare ' +
  'password-input number-input composer filter-bar pagination table gallery file-upload file-picker editor';
export default Object.fromEntries(ids.split(' ').map((id) => [id, checkReset(id)]));
