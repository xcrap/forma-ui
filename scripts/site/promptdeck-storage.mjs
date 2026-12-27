import assert from 'node:assert/strict';
import { buffer } from 'node:stream/consumers';
import { expect, patience } from '../patience.mjs';

const home = 'examples/react/promptdeck/';
const button = (page, name) => page.getByRole('button', { name, exact: true });
const navigate = (page, name) => page.getByRole('navigation').getByRole('link', { name }).click();
const title = 'Brand Voice Architect';
const image = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
);
const file = { name: 'new.png', mimeType: 'image/png', buffer: image };
const loaded = (picture) => expect.poll(() => picture.evaluate((img) => img.naturalWidth)).toBe(1);
const field = (page, name) => page.getByLabel(name, { exact: true });
async function menu(page, action) {
  await button(page, 'Options for ' + title).click();
  await page.getByRole('menuitem', { name: action }).click();
}

// Read independently of the React tree and any cached object URLs.
async function saved(page) {
  return page.evaluate(
    (title) =>
      new Promise((resolve, reject) => {
        const open = indexedDB.open('fui-promptdeck');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const db = open.result;
          const store = db.transaction('library').objectStore('library');
          const read = store.get('prompts');
          read.onsuccess = () => {
            const prompt = read.result.prompts.find((p) => p.title === title);
            if (!prompt?.media.length) return resolve(null);
            const item = store.get(prompt.media[0]);
            item.onsuccess = () =>
              resolve({
                body: prompt.body,
                notes: prompt.notes,
                trashed: !!prompt.trashed,
                bytes: [...new Uint8Array(item.result?.bytes)],
              });
          };
          db.close();
        };
      }),
    title,
  );
}

async function conflicts({ open }) {
  // All changes deliberately have the same timestamp.
  const a = await open(home, { reducedMotion: 'reduce', now: new Date() });
  const b = await a.context().newPage();
  b.setDefaultTimeout(patience);
  await b.goto(a.url());
  for (const page of [a, b]) await menu(page, 'Edit prompt');
  await field(a, 'Prompt').fill('Current body');
  await a.locator('input[type=file]').setInputFiles(file);
  await field(b, 'Notes').fill('Unsaved draft');
  await button(a, 'Save changes').click();
  await expect(a.getByRole('dialog')).toHaveCount(0);
  await button(b, 'Save changes').click();
  await expect(b.getByRole('alert')).toContainText('another tab');
  await expect(field(b, 'Notes')).toHaveValue('Unsaved draft');
  const current = { body: 'Current body', notes: '', trashed: false, bytes: [...image] };
  assert.deepEqual(await saved(a), current);

  await b.reload();
  await navigate(b, 'Settings');
  await button(b, 'Reset demo').click();
  await menu(a, 'Move to Trash');
  await expect(button(a, title)).toHaveCount(0);
  await button(b.getByRole('alertdialog'), 'Reset demo').click();
  await expect(b.getByRole('alertdialog')).toContainText('another tab');
  await navigate(a, 'Trash');

  // Restoring and then moving the same prompt to Trash again cannot revive
  // a previous confirmation, even with an identical trashed timestamp.
  for (const again of [false, true]) {
    await b.reload();
    await navigate(b, 'Trash');
    await menu(b, 'Delete forever');
    await button(a, 'Restore').click();
    await expect(button(a, title)).toHaveCount(0);
    if (again) {
      await navigate(a, /^All prompts/);
      await menu(a, 'Move to Trash');
      await expect(button(a, title)).toHaveCount(0);
    }
    await button(b.getByRole('alertdialog'), 'Delete forever').click();
    await expect(b.getByRole('alertdialog')).toContainText('another tab');
    assert.deepEqual(await saved(a), { ...current, trashed: again });
    if (!again) {
      await navigate(a, /^All prompts/);
      await menu(a, 'Move to Trash');
      await expect(button(a, title)).toHaveCount(0);
      await navigate(a, 'Trash');
    }
  }
}

async function blocked({ open }) {
  const page = await open(home, { reducedMotion: 'reduce' }, [
    () => {
      Object.defineProperty(window, 'indexedDB', {
        get() {
          throw new DOMException('Blocked', 'SecurityError');
        },
      });
    },
  ]);
  await expect(page.getByText('Browser storage is blocked.', { exact: false })).toBeVisible();
  await button(page, 'New prompt').click();
  await field(page, 'Title').fill('Temporary');
  await field(page, 'Prompt').fill('Only here');
  await page.locator('input[type=file]').setInputFiles(file);
  await button(page, 'Save prompt').click();
  await expect(page.getByText('Prompt saved until you reload or close this page')).toBeVisible();
  await button(page, 'Temporary').click();
  await loaded(page.getByAltText(file.name));
  await page.keyboard.press('Escape');
  await navigate(page, 'Settings');
  await expect(page.getByRole('dialog')).toContainText('Sample data, kept until you reload.');
  await page.reload();
  await expect(button(page, title)).toBeVisible();
  await expect(button(page, 'Temporary')).toHaveCount(0);

  // An unsupported codec gets the text layout, without a play icon over the type label.
  await menu(page, 'Edit prompt');
  await page.locator('input[type=file]').setInputFiles({
    name: 'clip.mov',
    mimeType: 'video/quicktime',
    buffer: Buffer.from('unsupported'),
  });
  await button(page, 'Save changes').click();
  await page
    .locator('label')
    .filter({ has: page.getByRole('radio', { name: 'List view' }) })
    .click();
  const card = page.locator('.cards.list .card.note').filter({ has: button(page, title) });
  await expect(card.locator('.kind-badge')).toBeVisible();
  await expect(card.locator('.play')).toHaveCount(0);
  const download = page.waitForEvent('download');
  await menu(page, 'Download video');
  assert.equal((await download).suggestedFilename(), 'clip.mov');
}

async function deferred({ open }) {
  const page = await open(home, { reducedMotion: 'reduce' });
  await menu(page, 'Edit prompt');
  await page.locator('input[type=file]').setInputFiles(file);
  await button(page, 'Save changes').click();
  await menu(page, 'Move to Trash');
  await expect(button(page, title)).toHaveCount(0);
  await page.addInitScript(() => {
    window.reads = [];
    const read = IDBObjectStore.prototype.get;
    IDBObjectStore.prototype.get = function (key) {
      if (this.name === 'library') window.reads.push(key);
      return read.call(this, key);
    };
  });
  await page.reload();
  await expect(button(page, 'Alpine Dreamscape')).toBeVisible();
  assert.deepEqual(await page.evaluate(() => window.reads), ['prompts']);
  await navigate(page, 'Trash');
  const cover = page
    .getByRole('article')
    .filter({ has: button(page, title) })
    .locator('[data-part="cover"] img');
  await loaded(cover);
  await button(page, 'Restore').click();
  await navigate(page, /^All prompts/);
  await loaded(cover);
  const originals = () =>
    page.evaluate(() =>
      window.reads.filter((key) => key !== 'prompts' && !key.startsWith('preview:')),
    );
  assert.deepEqual(await originals(), []);
  const download = page.waitForEvent('download');
  await menu(page, 'Download image');
  const item = await download;
  assert.equal(item.suggestedFilename(), file.name);
  assert.deepEqual(await buffer(await item.createReadStream()), image);
  assert.equal((await originals()).length, 1);
  // Removing the derived image reproduces the previous database format.
  // Upgrade it from the original once and reuse the result after another reload.
  const [id] = await originals();
  await page.evaluate(
    (id) =>
      new Promise((resolve, reject) => {
        const open = indexedDB.open('fui-promptdeck');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const db = open.result;
          const tx = db.transaction('library', 'readwrite');
          tx.objectStore('library').delete('preview:' + id);
          tx.oncomplete = () => resolve();
          tx.onabort = () => reject(tx.error);
          db.close();
        };
      }),
    id,
  );
  // Open the viewer before the migration finishes, then edit after the
  // library has the preview. The editor must show the real file and name.
  await page.addInitScript(() => {
    const decode = HTMLImageElement.prototype.decode;
    HTMLImageElement.prototype.decode = async function () {
      if (this.src.startsWith('blob:')) {
        HTMLImageElement.prototype.decode = decode;
        await new Promise((resolve) => (window.finishPreview = resolve));
      }
      return decode.call(this);
    };
  });
  await page.reload();
  await page.waitForFunction(() => !!window.finishPreview);
  assert.deepEqual(await originals(), [id]);
  await button(page, title).click();
  await loaded(page.getByAltText(file.name));
  await page.evaluate(() => window.finishPreview());
  const card = page.locator('.card').filter({ hasText: title });
  await loaded(card.locator('[data-part="cover"] img'));
  await button(page, 'Edit').click();
  const row = page.locator('[data-fui="file-upload"] [data-part="files"] > li');
  await expect(row).toContainText(file.name);
  await loaded(row.locator('img'));
  assert.deepEqual(await originals(), [id, id]);
  await page.reload();
  await loaded(cover);
  assert.deepEqual(await originals(), []);

  // An incomplete old library should still show the good files. Leaving
  // while one decodes must stop the queue before it opens the next one.
  await page.evaluate(
    (id) =>
      new Promise((resolve, reject) => {
        const open = indexedDB.open('fui-promptdeck');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const db = open.result;
          const tx = db.transaction('library', 'readwrite');
          const store = tx.objectStore('library');
          const read = store.get('prompts');
          read.onsuccess = () => {
            const prompt = read.result.prompts.find((p) => p.media.includes(id));
            prompt.media.push('missing', 'next');
            store.put(read.result, 'prompts');
          };
          const copy = store.get(id);
          copy.onsuccess = () => store.put({ ...copy.result, name: 'next.png' }, 'next');
          store.delete('preview:' + id);
          tx.oncomplete = () => resolve();
          tx.onabort = () => reject(tx.error);
          db.close();
        };
      }),
    id,
  );
  await page.reload();
  await page.waitForFunction(() => !!window.finishPreview);
  await navigate(page, 'Trash');
  await expect(page.getByRole('heading', { name: 'Trash', exact: true })).toBeVisible();
  await page.evaluate(
    () =>
      new Promise((resolve) => {
        const revoke = URL.revokeObjectURL;
        URL.revokeObjectURL = (url) => {
          URL.revokeObjectURL = revoke;
          revoke(url);
          resolve();
        };
        window.finishPreview();
      }),
  );
  assert.deepEqual(await originals(), [id]);
  await navigate(page, /^All prompts/);
  await loaded(cover);
  assert.deepEqual(await originals(), [id, id, 'missing', 'next']);
  await menu(page, 'Edit prompt');
  await expect(row.locator('[data-part="name"]')).toHaveText([
    file.name,
    'Missing attachment',
    'next.png',
  ]);
  await button(page, 'Cancel').click();
  await button(page, title).click();
  const viewer = page.getByRole('dialog');
  await expect(viewer.getByRole('alert')).toContainText('That attachment no longer exists.');
  await loaded(viewer.getByAltText(file.name));
  await button(viewer, 'next.png').click();
  await loaded(viewer.getByAltText('next.png'));
}

export const storage = {
  'showcase-promptdeck-conflicts': conflicts,
  'showcase-promptdeck-blocked': blocked,
  'showcase-promptdeck-deferred': deferred,
};
