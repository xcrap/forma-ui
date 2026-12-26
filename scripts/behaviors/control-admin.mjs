import { build } from 'esbuild';
import { engine } from '../engine.mjs';
import { showExample } from '../catalog-browser.mjs';
import { patience } from '../patience.mjs';

/** A variant mounts when it comes near the window. */
async function variant({ page, example }, slug) {
  await showExample(page, slug);
  return example(slug);
}

/** One server for a form that somebody leaves and comes back to, with its script in the page. */
async function comeBack({ page: catalog, mode, expect, assert }) {
  const context = await catalog.context().browser().newContext({ reducedMotion: 'reduce' });
  const page = await context.newPage();
  page.setDefaultTimeout(patience);
  const { outputFiles } = await build({
    stdin: {
      contents:
        mode === 'HTML'
          ? `import { enhance, whenReady } from 'formafui';
             enhance();
             whenReady().then(() => document.documentElement.setAttribute('data-ready', ''));`
          : `import { StrictMode, useEffect } from 'react';
             import { createRoot } from 'react-dom/client';
             import { ActionBar, Button, FormField, Input } from 'formafui/react';
             const said = new URLSearchParams(location.search).get('changed');
             function Scene() {
               useEffect(() => document.documentElement.setAttribute('data-ready', ''), []);
               return <form method="post" action="/away.html">
                 <FormField label="Title"><Input name="title" defaultValue="Black sand" /></FormField>
                 <ActionBar show="changes" confirmLeave aria-label="Unsaved changes"
                   changed={said === null ? undefined : said === '' || Number(said)}
                   message={<><span data-part="count">0</span> unsaved changes</>}>
                   <Button type="submit">Save</Button>
                 </ActionBar>
               </form>;
             }
             createRoot(document.querySelector('main')).render(<StrictMode><Scene /></StrictMode>);`,
      loader: 'jsx',
      resolveDir: import.meta.dirname,
    },
    bundle: true,
    write: false,
    format: 'iife',
    jsx: 'automatic',
    define: { 'process.env.NODE_ENV': '"development"' },
  });
  const answer = (path, body, contentType = 'text/html') =>
    page.route(
      (url) => url.pathname === path,
      (route) => route.fulfill({ contentType, body: body(new URL(route.request().url())) }),
    );
  let title = 'Black sand';
  const fields = () => `<div data-fui="field"><label for="title">Title</label>
      <input id="title" name="title" data-fui="input" value="${title}" /></div>
    <label><input id="cover" type="checkbox" name="cover" data-fui="checkbox" />Cover</label>
    <div data-fui="tags-input"><label for="tags">Tags</label>
      <input id="tags" name="tags" data-fui="input" value="harbor,  lighthouse" /></div>
    <div data-fui="phone-input" data-country="PT"><label for="phone">Phone</label>
      <div data-part="phone-fields"><input id="phone" type="tel" name="phone" data-fui="input" />
      </div></div>
    <input type="hidden" name="token" value="${Math.random()}" />`;
  await answer('/bar.js', () => outputFiles[0].text, 'text/javascript');
  await answer('/away.html', () => '<!doctype html><title>Away</title><h1>Away</h1>');
  await answer(
    '/bar.html',
    ({ searchParams }) => `<!doctype html><html lang="en"><title>Scene</title>
      <link rel="icon" href="data:," /><link rel="stylesheet" href="/forma/styles/index.css" />
      <main>${
        mode === 'React'
          ? ''
          : `<form method="post" action="/away.html">${fields()}
        <div role="group" aria-label="Unsaved changes" data-show="changes" data-confirm-leave
          ${searchParams.has('changed') ? `data-changed="${searchParams.get('changed')}"` : ''}
          data-fui="action-bar">
          <p data-part="message"><span data-part="count">0</span> unsaved changes</p>
          <div data-part="actions"><button type="reset" data-fui="button">Discard</button>
            <button data-fui="button">Save</button></div>
        </div></form>`
      }</main>
      <a href="/away.html">Away</a><script src="/bar.js"></script></html>`,
  );
  const bar = page.locator('[data-fui="action-bar"]');
  const count = bar.locator('[data-part="count"]');
  const field = page.locator('[name="title"]');
  let asked = 0;
  page.on('dialog', (dialog) => {
    asked++;
    dialog.accept();
  });
  const ready = () => page.locator('html[data-ready]').waitFor();
  const open = async (query = '') => {
    await page.goto(new URL('/bar.html' + query, catalog.url()).href);
    await ready();
  };
  /** Says whether the page has asked. */
  const leave = async () => {
    asked = 0;
    await page.getByRole('link', { name: 'Away' }).click();
    await page.getByRole('heading', { name: 'Away' }).waitFor();
    return asked > 0;
  };
  const back = async () => {
    await page.goBack();
    await ready();
  };
  const tell = (type) => bar.evaluate((node, name) => node.dispatchEvent(new Event(name)), type);
  /** What it says once it has had the time to say something else. */
  const quiet = async () => {
    await page.evaluate(() => new Promise((resolve) => setTimeout(resolve, 100)));
    await expect(bar).toBeHidden();
  };
  try {
    // An answer of the server with what it has refused.
    await open('?changed');
    await expect(bar, 'it starts with changes').toBeVisible();
    await expect(count).toHaveText('1');
    assert.ok(await leave(), 'they can be lost');
    await open('?changed=3');
    await expect(count).toHaveText('3');
    await field.fill('Red sand');
    await expect(count, 'one of them').toHaveText('3');
    await tell('fui:saved');
    await expect(bar).toBeHidden();
    assert.equal(await leave(), false);
    await open('?changed=0');
    await quiet();
    if (mode === 'React') return;

    await open();
    await quiet();
    assert.equal(await leave(), false);
    await back();
    await quiet();

    await field.fill('Red sand');
    await page.locator('#cover').check();
    await page.locator('[data-fui="tags-input"] input:visible').last().fill('whales');
    await page.keyboard.press('Enter');
    await expect(count, 'three fields').toHaveText('3');
    for (const time of ['once', 'twice']) {
      assert.ok(await leave(), 'it asks, ' + time);
      await back();
      await expect(field, 'the browser brings it back').toHaveValue('Red sand');
      await expect(bar, 'and it is still not saved, ' + time).toBeVisible();
      await expect(count, 'the same three, ' + time).toHaveText('3');
    }
    await page.locator('#cover').uncheck();
    await expect(count, 'as it was before').toHaveText('2');
    // Safari keeps the number as it is on the screen, and not what a script writes as it goes.
    const phone = page.locator('#phone');
    await phone.fill('+34612345678');
    await phone.blur();
    await phone.evaluate((input) => {
      const { value } = input;
      addEventListener('pagehide', () => (input.value = value));
    });
    await leave();
    await back();
    const number = () =>
      page.evaluate(() => new FormData(document.querySelector('form')).get('phone'));
    await expect.poll(number, 'the number of the same country').toBe('+34612345678');
    await expect(count).toHaveText('3');
    await bar.getByRole('button', { name: 'Discard' }).click();
    await expect(bar).toBeHidden();
    await expect(field).toHaveValue('Black sand');
    assert.equal(await leave(), false);

    // The server did not take it. Then the same page has something else in it.
    await open();
    await field.fill('Red sand');
    await expect(bar).toBeVisible();
    await bar.getByRole('button', { name: 'Save' }).click();
    await page.getByRole('heading', { name: 'Away' }).waitFor();
    await back();
    await expect(bar).toBeVisible();
    title = 'Red sand';
    await page.reload();
    await ready();
    await expect(field).toHaveValue('Red sand');
    await quiet();

    // A page that the browser has kept goes on as it was.
    await field.fill('Gold sand');
    await expect(count).toHaveText('1');
    const again = await page.evaluate(() => {
      const form = document.querySelector('form');
      form.addEventListener('submit', (event) => setTimeout(() => event.preventDefault()));
      form.dispatchEvent(new SubmitEvent('submit', { bubbles: true, cancelable: true }));
      return new Promise((resolve) =>
        setTimeout(() => {
          for (const type of ['pagehide', 'pageshow'])
            window.dispatchEvent(new PageTransitionEvent(type, { persisted: true }));
          const event = new Event('beforeunload', { cancelable: true });
          window.dispatchEvent(event);
          resolve(event.defaultPrevented);
        }),
      );
    });
    assert.ok(again, 'and asks again, although the form was sent before');
    await expect(count).toHaveText('1');
  } finally {
    await context.close();
  }
}

export default {
  'action-bar': async (tools) => {
    const { expect, example } = tools;
    const form = example();
    const bar = form.locator('[data-fui="action-bar"]');
    const title = form.locator('[name="title"]');
    const cover = form.locator('[name="cover"]');
    await expect(bar).toBeHidden();
    // It has to know what the form held before it can tell a change.
    await expect(form.locator('[data-for="action-bar"]')).toBeAttached();

    await title.fill('Working the red sand');
    await expect(bar).toBeVisible();
    await expect(form.locator('[data-for="action-bar"]')).toHaveText('Unsaved changes');
    // Back to what it was by hand is no change.
    await title.fill('Working the black sand');
    await expect(bar).toBeHidden();

    await title.fill('Working the red sand');
    await cover.check();
    await title.focus();
    await bar.getByRole('button', { name: 'Discard' }).press('Enter');
    await expect(bar).toBeHidden();
    await expect(title).toHaveValue('Working the black sand');
    await expect(cover).not.toBeChecked();
    // The button with the focus is gone, so the focus is back in the form.
    await expect(title).toBeFocused();

    // After saving in the page, what is there now is the start.
    await title.fill('Working the red sand');
    await expect(bar).toBeVisible();
    await bar.evaluate((node) => node.dispatchEvent(new Event('fui:saved')));
    await expect(bar).toBeHidden();

    const table = await variant(tools, 'selected-rows');
    const actions = table.locator('[data-fui="action-bar"]');
    const rows = table.locator('tbody input');
    await expect(actions).toBeVisible();
    await expect(actions.locator('[data-part="count"]')).toHaveText('2');
    await rows.nth(2).check();
    await expect(actions.locator('[data-part="count"]')).toHaveText('3');
    await actions.getByRole('button', { name: 'Clear selection' }).click();
    await expect(actions).toBeHidden();
    await expect(rows.nth(0)).not.toBeChecked();
    await comeBack(tools);
  },

  'filter-bar': async (tools) => {
    const { page, expect } = tools;
    const frame = await variant(tools, 'over-a-list');
    const form = frame.locator('form');
    const rows = frame.locator('tbody > tr:visible');
    const clear = form.locator('> [data-part="clear"]');
    const more = form.locator('[data-part="more"]');
    const count = more.locator('> button [data-part="count"]');
    await expect(rows).toHaveCount(3);
    await expect(clear).toBeHidden();

    // A search applies itself after a pause, and at once with Enter.
    await form.locator('[name="q"]').fill('map');
    await expect(rows).toHaveCount(1);
    await expect(clear).toBeVisible();
    await form.locator('[name="q"]').fill('harbor');
    await form.locator('[name="q"]').press('Enter');
    await expect(rows).toHaveText([/Tide tables/]);
    // The number of rows is said, and an empty table says why.
    const said = frame.locator('[data-part="footer"]').getByRole('status');
    await expect(said).toHaveText('1 story');
    await form.locator('[name="q"]').fill('nothing like this');
    await expect(said).toHaveText('0 stories');
    await expect(rows).toHaveText([/No stories found/]);
    // In Safari only a key finds the focus on the button.
    if (engine === 'webkit') await clear.press('Enter');
    else await clear.click();
    await expect(rows).toHaveCount(3);
    await expect(clear).toBeHidden();
    await expect(form.locator('[name="q"]')).toBeFocused();

    // What is chosen in the panel waits for its button.
    await more.locator('> button').click();
    await more.locator('[name="cover"]').check();
    await expect(rows).toHaveCount(3);
    await page.keyboard.press('Escape');
    await expect(more.locator('[name="cover"]')).not.toBeChecked();
    await more.locator('> button').click();
    await more.locator('[name="photos"]').check();
    await more.getByRole('button', { name: 'Show stories' }).click();
    await expect(rows).toHaveCount(2);
    await expect(count).toHaveText('1');
    await expect(more.locator('[data-part="surface"]')).toBeHidden();
    // The button that empties the panel is gone after it, so the focus goes to the first filter.
    await more.locator('> button').click();
    await more.locator('[data-part="clear"]').press('Enter');
    await expect(more.locator('[data-part="clear"]')).toBeHidden();
    await expect(more.locator('[name="photos"]')).not.toBeChecked();
    await expect(more.locator('[name="cover"]')).toBeFocused();
  },
};
