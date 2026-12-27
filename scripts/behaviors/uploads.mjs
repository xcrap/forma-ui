// Files that go to the server in parts, and files that the page changes first. The server is the one
// of the docs, with somebody in front of it who loses connections, answers late and says no.

import { createHash } from 'node:crypto';
import { createReadStream, rmSync } from 'node:fs';
import { mkdtemp, readdir, readFile, utimes, writeFile } from 'node:fs/promises';
import { createServer, request as forward } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PassThrough } from 'node:stream';
import { patience } from '../patience.mjs';
import { openForm } from './details.mjs';
import { checkLanding } from './gallery.mjs';

const store = await mkdtemp(join(tmpdir(), 'forma-uploads-'));
process.on('exit', () => rmSync(store, { recursive: true, force: true }));
// The expiry scene ages 400 files while the other language is still uploading.
// Give each server its own cleanup queue and disk so a sweep cannot see half an edit.
const servers = {};
const previous = process.env.UPLOADS;
try {
  for (const mode of ['HTML', 'React']) {
    const folder = join(store, mode);
    process.env.UPLOADS = folder;
    const { uploads, uploaded } = await import('../../examples/servers/uploads.mjs?' + mode);
    servers[mode] = { folder, uploads, uploaded };
  }
} finally {
  if (previous === undefined) delete process.env.UPLOADS;
  else process.env.UPLOADS = previous;
}

// The local server usually receives each part in milliseconds. Keep the full patience for a busy machine.
const progress = (expect, read) => expect.poll(read, { intervals: [10, 20, 40, 100, 250] });

const art = new URL('../../examples/html/art/', import.meta.url);
const photo = async (name) => ({
  name: name + '.webp',
  mimeType: 'image/webp',
  buffer: await readFile(new URL(name + '.webp', art)),
});
/** A small file that the server takes for a PDF document. */
const paper = (name, size = 2000) => ({
  name,
  mimeType: 'application/pdf',
  buffer: Buffer.concat([Buffer.from('%PDF-1.4 ' + name), Buffer.alloc(size, name)]),
});
const sha = (data) => createHash('sha256').update(data).digest('hex');
async function shaOf(file) {
  const hash = createHash('sha256');
  for await (const piece of createReadStream(file)) hash.update(piece);
  return hash.digest('hex');
}

/**
 * The server, and what it was asked. `rule` gets each request with how many of its method came
 * before, and says what goes wrong with it: `cut` in the middle of its bytes, `mute` after the work is
 * done, `twice`, a number for a status, a function that answers, or a promise that the answer waits
 * for.
 */
async function serverFor(page, site, { folder, uploads }) {
  const seen = [];
  const state = { rule: () => {}, seen, most: 0 };
  let open = 0;
  async function take(request, response) {
    const { method, headers, url, socket } = request;
    const entry = {
      method,
      headers,
      url,
      before: seen.filter((one) => one.method === method).length,
    };
    seen.push(entry);
    const fault = await state.rule(entry);
    if (typeof fault === 'function') return fault(request, response);
    if (typeof fault === 'number') {
      request.resume();
      response.writeHead(fault, { 'Content-Type': 'text/plain', ...state.headers });
      return response.end(state.words);
    }
    if (fault === 'cut') {
      if (request.destroyed) return;
      const part = Object.assign(new PassThrough(), { method, headers, url });
      part.on('error', () => {});
      request.on('close', () => part.destroy(new Error('cut')));
      let left = Number(headers['content-length'] ?? 0) / 2;
      request.on('data', (piece) => {
        if (left <= 0) return;
        part.write(piece.subarray(0, left));
        left -= piece.length;
        if (left > 0) return;
        socket.destroy();
      });
      if (!left) return socket.destroy();
      return uploads(part, response);
    }
    if (fault === 'mute' || fault === 'twice') {
      const chunks = [];
      for await (const piece of request) chunks.push(piece);
      const again = () =>
        Object.assign(new PassThrough().end(Buffer.concat(chunks)), { method, headers, url });
      const nobody = { writeHead() {}, end() {}, destroy() {} };
      await uploads(again(), nobody);
      return fault === 'twice' ? uploads(again(), response) : socket.destroy();
    }
    return uploads(request, response);
  }
  const server = createServer(async (request, response) => {
    if (request.url.startsWith('/uploads')) {
      state.most = Math.max(state.most, ++open);
      // A paused or interrupted request ends at the socket. The server may
      // still be closing its file when the browser starts a replacement.
      response.once('close', () => open--);
      return take(request, response);
    }
    // Everything else is the site itself.
    const { method, headers, url } = request;
    const { hostname, port } = site;
    request.pipe(
      forward({ hostname, port, path: url, method, headers }, (reply) => {
        response.writeHead(reply.statusCode, reply.headers);
        reply.pipe(response);
      }),
    );
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  state.origin = 'http://127.0.0.1:' + server.address().port;
  // Each scene is a person of its own, with an empty folder.
  const person = Math.random().toString(36).slice(2);
  state.folder = join(folder, sha(person));
  await page.context().addCookies([{ name: 'session', value: person, url: state.origin }]);
  await page.goto(state.origin + '/forma/LICENSE');
  state.close = () => {
    server.closeAllConnections();
    return new Promise((resolve) => server.close(resolve));
  };
  state.count = (method) => seen.filter((one) => one.method === method).length;
  state.files = async () =>
    (await readdir(state.folder).catch(() => [])).filter((name) => !name.endsWith('.json'));
  return state;
}

const zone = (attributes, input, rows = '') => `<div data-fui="file-upload" ${attributes}>
  <label for="files">Files</label><div data-part="dropzone"><strong>Add files</strong>
  <input type="file" id="files" name="papers" ${input} /></div>
  <ul role="list" data-part="files">${rows}</ul><div data-part="status" role="status"></div></div>`;
const save = '<button>Save</button>';
const saveIn = '<Button type="submit">Save</Button>';

/** A form with an upload in it. It says what it sends, and stays on the page. */
async function open(tools, { html = '', jsx = '', input = 'multiple', rows = '', more = '' }) {
  const { page } = tools;
  const scene = await openForm(
    tools,
    {
      html: `<form>${zone('data-upload-url="/uploads" data-resumable ' + html, input, rows)}${more}${save}</form>`,
      jsx: `return <form><Forma.FileUpload id="files" name="papers" label="Files" multiple
        uploadUrl="/uploads" resumable ${jsx} />${saveIn}</form>;`,
    },
    () => {
      window.sent = [];
      addEventListener('submit', (event) => {
        event.preventDefault();
        const pairs = Array.from(new FormData(event.target), ([name, value]) =>
          [name, typeof value === 'string' ? value : value.name].join('='),
        );
        window.sent.push(pairs);
      });
    },
  );
  const files = page.locator('[data-part="files"]');
  return {
    ...scene,
    input: page.locator('#files'),
    rows: files.locator(':scope > li'),
    row: (name) => files.locator(':scope > li').filter({ hasText: name }),
    done: files.locator(':scope > li[data-state="done"]'),
    status: page.locator('[data-fui="file-upload"] > [data-part="status"]'),
    summary: page.locator('[data-part="summary"]'),
    sent: () => page.evaluate(() => window.sent),
    ids: () =>
      page.evaluate(() => new FormData(document.querySelector('form')).getAll('uploaded-papers')),
  };
}

/** Connections that break in every way there is, and a file that arrives whole all the same. */
async function losesNothing(tools, server) {
  const { page, expect } = tools;
  const file = await photo('horizon');
  const parts = { html: 'data-part-size="4000"', jsx: 'partSize={4000}' };
  const { input, row, done, ids } = await open(tools, parts);
  // What a reader sees of it, looked at each time it changes.
  await page.evaluate(() => {
    window.shown = [];
    const look = () => {
      const bar = document.querySelector('li > progress');
      const small = document.querySelector('li > small');
      if (bar) window.shown.push([bar.value, small.textContent]);
    };
    new MutationObserver(look).observe(document.querySelector('[data-part="files"]'), {
      subtree: true,
      childList: true,
      characterData: true,
    });
  });
  // Advance only the retry backoff. Each upload, connection loss, HEAD and PATCH still
  // goes over HTTP, and every change to the progress bar is observed as it happens.
  await page.clock.install();
  async function finish(name) {
    const item = row(name);
    await progress(expect, async () => {
      const [state, text] = await item.evaluate((node) => [
        node.dataset.state,
        node.querySelector('small')?.textContent,
      ]);
      if (text === 'Trying again…') await page.clock.fastForward(2_000);
      return state;
    }).toBe('done');
  }
  const plan = { PATCH: ['cut', 'twice', 503, undefined, 'mute', 429], HEAD: [undefined, 'cut'] };
  server.rule = ({ method, before }) => plan[method]?.[before];
  await input.setInputFiles([file]);
  await finish('horizon.webp');
  await expect(row('horizon.webp')).toHaveAttribute('data-state', 'done');
  const [id] = await ids();
  expect(await shaOf(join(server.folder, id)), 'every byte is there once').toBe(sha(file.buffer));
  const shown = await page.evaluate(() => window.shown);
  const bars = shown.map(([value]) => value);
  expect(bars, 'the bar never goes back').toEqual(bars.toSorted((a, b) => a - b));
  expect(shown.map(([, text]) => text)).toContain('Trying again…');
  expect(
    shown.map(([, text]) => text),
    'it is whole when the server says so',
  ).not.toContain('100%');
  await expect(done.locator('progress')).toHaveCount(0);
  // Nothing of it stays behind in the browser.
  expect(await page.evaluate(() => Object.keys(localStorage))).toEqual([]);

  // The last answer is lost. The server is asked for it again, and has the file only once.
  const last = server.count('PATCH') + 4;
  server.rule = ({ method, before }) => method === 'PATCH' && before === last && 'mute';
  await input.setInputFiles([{ ...(await photo('sunset')) }]);
  await finish('sunset.webp');
  await expect(done).toHaveCount(2);
  expect((await server.files()).sort()).toEqual((await ids()).sort());

  // Parts that come from somewhere else, twice or too early, change nothing.
  server.rule = () => {};
  const strays = await page.evaluate(async (id) => {
    const send = (offset) =>
      fetch('/uploads?id=' + id, {
        method: 'PATCH',
        headers: { 'Tus-Resumable': '1.0.0', 'Upload-Offset': offset },
        body: 'stray',
      }).then(({ status }) => status);
    return [await send('0'), await send('999999')];
  }, id);
  expect(strays).toEqual([409, 409]);
  expect(await shaOf(join(server.folder, id))).toBe(sha(file.buffer));
}

/** Pause, reload, choose it again: it goes on where it was. A file that was changed starts anew. */
async function goesOn(tools, server) {
  const { page, expect } = tools;
  const folder = await mkdtemp(join(store, 'disk-'));
  const path = join(folder, 'log.pdf');
  const { buffer } = paper('log.pdf', 30_000);
  await writeFile(path, buffer);
  const parts = { html: 'data-part-size="5000"', jsx: 'partSize={5000}' };
  const offsets = () =>
    server.seen
      .filter(({ method }) => method === 'PATCH')
      .map(({ headers }) => headers['upload-offset']);
  let free = Promise.withResolvers();
  server.rule = ({ method, before }) => method === 'PATCH' && before === 2 && free.promise;

  let scene = await open(tools, parts);
  await scene.input.setInputFiles(path);
  await progress(expect, () => server.count('PATCH')).toBe(3);
  const pause = page.getByRole('button', { name: 'Pause log.pdf' });
  await pause.focus();
  await page.keyboard.press('Enter');
  await expect(scene.row('log.pdf')).toHaveAttribute('data-state', 'paused');
  const on = page.getByRole('button', { name: 'Continue log.pdf' });
  await expect(on, 'the focus stays on the button').toBeFocused();
  free.resolve('cut');

  // The page is left, and opened again.
  server.rule = () => {};
  scene = await open(tools, parts);
  await scene.input.setInputFiles(path);
  await expect(scene.done).toHaveCount(1);
  const [id] = await scene.ids();
  expect(await shaOf(join(server.folder, id))).toBe(sha(buffer));
  expect(server.count('POST'), 'the same upload').toBe(1);
  expect(offsets().filter((offset) => offset === '0')).toHaveLength(1);

  // It is saved again while it goes: what is there is not mixed with it.
  free = Promise.withResolvers();
  const from = server.count('PATCH');
  server.rule = ({ method, before }) => method === 'PATCH' && before === from + 1 && free.promise;
  await writeFile(path, Buffer.concat([buffer, Buffer.alloc(20_000, 'b')]));
  await utimes(path, new Date(), new Date(Date.now() - 60_000));
  await scene.input.setInputFiles(path);
  await progress(expect, () => server.count('PATCH')).toBe(from + 2);
  await writeFile(path, Buffer.concat([buffer, Buffer.alloc(9_000, 'c')]));
  free.resolve();
  const changed = scene.rows.last();
  await expect(changed).toHaveAttribute('data-state', 'error');
  await expect(changed).toContainText('Changed since you chose it');
  await changed.getByRole('button', { name: 'Remove log.pdf' }).click();
  await expect.poll(async () => (await server.files()).length, 'the server drops the rest').toBe(1);

  // After a week the address is not worth a question: the server has thrown the rest away.
  free = Promise.withResolvers();
  const next = server.count('PATCH');
  server.rule = ({ method, before }) => method === 'PATCH' && before === next + 1 && free.promise;
  await writeFile(path, Buffer.concat([buffer, Buffer.alloc(9_000, 'd')]));
  scene = await open(tools, parts);
  await scene.input.setInputFiles(path);
  await progress(expect, () => server.count('PATCH')).toBe(next + 2);
  await page.evaluate(() => {
    for (const [name, text] of Object.entries(localStorage)) {
      const kept = JSON.parse(text);
      localStorage.setItem(name, JSON.stringify({ ...kept, at: kept.at - 8 * 86_400_000 }));
    }
  });
  const asked = server.count('HEAD');
  const made = server.count('POST');
  scene = await open(tools, parts);
  free.resolve('cut');
  server.rule = () => {};
  await scene.input.setInputFiles(path);
  await expect(scene.done).toHaveCount(1);
  expect([server.count('HEAD'), server.count('POST')], 'it starts anew').toEqual([asked, made + 1]);
}

/** No connection for a while, a server that says no, and one that is not there. */
async function saysWhy(tools, server) {
  const { page, expect } = tools;
  const { input, row, rows, done, ids } = await open(tools, {
    html: `data-upload-headers='{"X-CSRF-Token":"t-1"}'`,
    jsx: `uploadHeaders={() => ({ 'X-CSRF-Token': 't-1' })}`,
  });
  await page.context().setOffline(true);
  await input.setInputFiles([paper('minutes.pdf')]);
  await expect(row('minutes.pdf')).toContainText('Offline');
  await page.context().setOffline(false);
  await expect(done).toHaveCount(1);
  expect(server.seen.every(({ headers }) => headers['x-csrf-token'] === 't-1')).toBe(true);

  // The sentence of the server, for a file that is not what it says.
  await page.evaluate(() => {
    window.said = [];
    Element.prototype.ariaNotify = (words) => window.said.push(words);
  });
  const said = () => page.evaluate(() => window.said);
  const sentence = 'photo.webp: Only photographs, MP4 films and PDF documents.';
  await input.setInputFiles([
    { name: 'photo.webp', mimeType: 'image/webp', buffer: Buffer.from('no') },
  ]);
  await expect(row('photo.webp')).toHaveAttribute('data-state', 'error');
  await expect(row('photo.webp')).toContainText('Only photographs, MP4 films and PDF documents.');
  const retry = page.getByRole('button', { name: 'Retry photo.webp' });
  await expect.poll(said).toContain(sentence);
  await retry.focus();
  await page.keyboard.press('Enter');
  await expect
    .poll(async () => (await said()).filter((words) => words === sentence))
    .toHaveLength(2);
  await expect(retry, 'the focus is where the button was').toBeFocused();
  await page.getByRole('button', { name: 'Remove photo.webp' }).click();
  await expect(rows).toHaveCount(1);

  // A limit in front of the server: smaller parts get through.
  server.rule = ({ headers }) => Number(headers['content-length']) > 300_000 && 413;
  await input.setInputFiles([paper('atlas.pdf', 900_000)]);
  await expect(done).toHaveCount(2);
  const [, atlas] = await ids();
  expect(await shaOf(join(server.folder, atlas))).toBe(sha(paper('atlas.pdf', 900_000).buffer));

  // Nobody is there for more than a minute. Then a person decides.
  server.rule = () => 503;
  await page.clock.install();
  await input.setInputFiles([paper('letter.pdf')]);
  await expect(row('letter.pdf')).toContainText('Trying again…');
  for (let step = 0; step < 7; step++) {
    const before = server.count('POST');
    await page.clock.fastForward(40_000);
    if (step < 6) await expect.poll(() => server.count('POST')).toBeGreaterThan(before);
  }
  await expect(row('letter.pdf')).toContainText('The server does not answer');
  server.rule = () => {};
  await page.getByRole('button', { name: 'Retry letter.pdf' }).click();
  await expect(done).toHaveCount(3);

  // The server can name the time to come back. It means its own clock, which is another one here.
  const asked = server.count('POST');
  server.headers = {
    Date: 'Mon, 04 May 2026 10:00:00 GMT',
    'Retry-After': 'Mon, 04 May 2026 10:05:00 GMT',
  };
  server.rule = ({ method, before }) => method === 'POST' && before === asked && 503;
  await input.setInputFiles([paper('note.pdf')]);
  await expect(row('note.pdf')).toContainText('Trying again…');
  await page.clock.fastForward(240_000);
  await page.waitForTimeout(500);
  expect(server.count('POST'), 'not before that').toBe(asked + 1);
  await page.clock.fastForward(90_000);
  await expect(done).toHaveCount(4);
}

/** A file in one request ends when nothing moves any more, however long it takes until then. */
async function endsInSilence(tools, server) {
  const { page, expect } = tools;
  await openForm(tools, {
    html: `<form>${zone('data-upload-url="/uploads"', 'multiple')}</form>`,
    jsx: `return <form><Forma.FileUpload id="files" name="papers" label="Files" multiple
      uploadUrl="/uploads" /></form>;`,
  });
  await page.evaluate(() => {
    window.heard = 0;
    const { send } = XMLHttpRequest.prototype;
    XMLHttpRequest.prototype.send = function (body) {
      this.addEventListener('progress', () => window.heard++);
      return send.call(this, body);
    };
  });
  await page.clock.install();
  const row = page.locator('[data-part="files"] > li');
  server.rule = () => new Promise(() => {});
  // Let the browser read the full file from disk instead of encoding it in the automation protocol.
  const path = join(await mkdtemp(join(store, 'disk-')), 'map.pdf');
  await writeFile(path, paper('map.pdf', 20_000_000).buffer);
  await page.locator('#files').setInputFiles(path);
  await expect.poll(() => server.count('POST')).toBe(1);
  await page.clock.fastForward(100_000);
  await expect(row).toHaveAttribute('data-state', 'uploading');
  await page.clock.fastForward(130_000);
  await expect(row).toContainText('The server does not answer');
  // The next answer takes five minutes, and comes in pieces.
  let answer;
  server.rule = () => (request, response) => {
    request.resume();
    request.on('end', () => {
      response.writeHead(201, {
        'Content-Type': 'text/plain',
        'X-Content-Type-Options': 'nosniff',
      });
      answer = response;
    });
  };
  await page.getByRole('button', { name: 'Retry map.pdf' }).click();
  await progress(expect, () => Boolean(answer)).toBe(true);
  for (const piece of ['m', 'a', 'p']) {
    const heard = await page.evaluate(() => window.heard);
    answer.write(piece);
    await progress(expect, () => page.evaluate(() => window.heard)).toBeGreaterThan(heard);
    await page.clock.fastForward(100_000);
  }
  await expect(row).toHaveAttribute('data-state', 'uploading');
  answer.end();
  await expect(row).toHaveAttribute('data-state', 'done');
  await expect(page.locator('input[name="uploaded-papers"]')).toHaveValue('map');
}

/** The server has the whole file and needs long for its answer, or never gives one. */
async function waitsForTheAnswer(tools, server) {
  const { page, expect } = tools;
  await openForm(tools, {
    html: `<form>${zone('data-upload-url="/uploads"', 'multiple')}</form>`,
    jsx: `return <form><Forma.FileUpload id="files" name="papers" label="Files" multiple
      uploadUrl="/uploads" /></form>;`,
  });
  let answer;
  server.rule = () => (request, response) => {
    request.resume();
    request.on('end', () => (answer = response));
  };
  await page.clock.install();
  const row = (name) => page.locator('[data-part="files"] > li').filter({ hasText: name + '.pdf' });
  const send = async (name) => {
    answer = undefined;
    await page.locator('#files').setInputFiles([paper(name + '.pdf', 200_000)]);
    await progress(expect, () => Boolean(answer)).toBe(true);
    await expect(row(name)).toContainText('Waiting for the server…');
  };
  await send('film');
  for (let minute = 0; minute < 9; minute++) await page.clock.fastForward(60_000);
  await expect(row('film')).toHaveAttribute('data-state', 'uploading');
  answer.end('film');
  await expect(row('film')).toHaveAttribute('data-state', 'done');
  await expect(page.locator('input[name="uploaded-papers"]')).toHaveValue('film');

  await send('lost');
  await page.clock.fastForward(590_000);
  await expect(row('lost')).toHaveAttribute('data-state', 'uploading');
  await page.clock.fastForward(20_000);
  await expect(row('lost')).toContainText('The server does not answer');
  await expect(page.getByRole('button', { name: 'Retry lost.pdf' })).toBeVisible();
  expect(
    server.seen.map(({ method }) => method),
    'nothing else is sent',
  ).toEqual(['POST', 'POST']);
}

/** The form waits for its files, and goes by itself. */
async function formWaits(tools, server) {
  const { page, expect } = tools;
  const scene = await open(tools, { html: 'data-sortable', jsx: 'sortable' });
  const { input, row, status, sent } = scene;
  const button = scene.save;
  let free = Promise.withResolvers();
  server.rule = ({ headers }) =>
    atob(headers['upload-metadata']?.match(/filename ([^,]*)/)?.[1] ?? '') === 'slow.pdf' &&
    free.promise;
  await input.setInputFiles([paper('slow.pdf'), paper('quick.pdf')]);
  await expect(row('quick.pdf')).toHaveAttribute('data-state', 'done');
  // The order can be changed while they go.
  await row('slow.pdf').locator('[data-part="handle"]').focus();
  await page.keyboard.press('End');
  await expect(scene.rows.last()).toContainText('slow.pdf');
  await button.click();
  // Somebody who is in a hurry changes nothing.
  await button.click({ force: true });
  await expect(status).toHaveText('This is sent as soon as slow.pdf is ready.');
  await expect(button).toHaveAttribute('aria-busy', 'true');
  expect(await sent()).toEqual([]);
  // The browser would ask before this page goes.
  const asks = () =>
    page.evaluate(() => !dispatchEvent(new Event('beforeunload', { cancelable: true })));
  expect(await asks()).toBe(true);
  free.resolve();
  await expect.poll(sent).toHaveLength(1);
  const [pairs] = await sent();
  expect(pairs).toEqual((await scene.ids()).map((id) => 'uploaded-papers=' + id));
  expect(pairs).toHaveLength(2);
  await expect(button).not.toHaveAttribute('aria-busy');
  await expect(status).toHaveText('');
  expect(await asks()).toBe(false);

  // One that is paused does not go by itself, so the form does not wait for it.
  free = Promise.withResolvers();
  await page.evaluate(() => (window.sent = []));
  const slow = { ...paper('slow.pdf', 3000) };
  await input.setInputFiles([slow]);
  await page.getByRole('button', { name: 'Pause slow.pdf' }).click();
  await button.click();
  await expect(status).toHaveText('Not sent yet: slow.pdf is not uploaded.');
  await expect(page.getByRole('button', { name: 'Continue slow.pdf' })).toBeFocused();
  await expect(button).not.toHaveAttribute('aria-busy');
  // Without it there is nothing to wait for.
  await page.getByRole('button', { name: 'Remove slow.pdf' }).last().click();
  await button.click();
  await expect.poll(sent).toHaveLength(1);
  free.resolve();

  // A reset takes everything back, also what is on its way.
  free = Promise.withResolvers();
  await input.setInputFiles([slow]);
  await button.click();
  await page.evaluate(() => document.querySelector('form').reset());
  await expect(scene.rows).toHaveCount(0);
  await expect(button).not.toHaveAttribute('aria-busy');
  free.resolve();
  expect(await scene.ids()).toEqual([]);
  expect(await sent(), 'nothing was sent by that').toHaveLength(1);
}

/** A hundred small files, a few at a time, with one line and few words for all of them. */
async function many(tools, server) {
  const { page, expect } = tools;
  const { input, done, summary, ids } = await open(tools, {
    html: 'data-parallel="4"',
    jsx: 'parallel={4}',
  });
  await page.evaluate(() => {
    window.said = [];
    Element.prototype.ariaNotify = (words) => window.said.push(words);
  });
  const names = Array.from({ length: 100 }, (_, index) => `page-${index + 1}.pdf`);
  let number = 0;
  server.rule = ({ method }) => method === 'POST' && ++number % 9 === 0 && 'cut';
  await input.setInputFiles(names.map((name) => paper(name)));
  await expect(summary.locator('[data-part="count"]')).toHaveText(/^\d+ of 100 uploaded$/);
  await summary.getByRole('button', { name: 'Pause all' }).click();
  await expect(page.locator('li[data-state="uploading"], li[data-state="waiting"]')).toHaveCount(0);
  await summary.getByRole('button', { name: 'Continue all' }).click();
  await expect(done).toHaveCount(100);
  await expect(summary).toContainText('100 files uploaded');
  await expect(summary.locator('progress')).toBeHidden();
  expect(server.most, 'a few at a time').toBeLessThanOrEqual(5);
  const all = await ids();
  expect(new Set(all).size).toBe(100);
  const stored = await Promise.all(all.map((id) => readFile(join(server.folder, id), 'latin1')));
  expect(
    stored.map((text) => text.match(/page-\d+\.pdf/)[0]),
    'in the order of the list',
  ).toEqual(names);
  await expect
    .poll(() => page.evaluate(() => window.said))
    .toEqual(['Uploading 100 files.', '100 files uploaded']);
}

/** One file of 200 MB, made in memory. */
async function large(tools, server) {
  const { page, expect } = tools;
  const { done, ids } = await open(tools, {});
  const wanted = await page.evaluate(async () => {
    const bytes = new Uint8Array(200_000_000);
    for (let at = 0; at < bytes.length; at += 997) bytes[at] = at;
    bytes.set(new TextEncoder().encode('0000ftypmp42'));
    const transfer = new DataTransfer();
    transfer.items.add(new File([bytes], 'crossing.mp4', { type: 'video/mp4', lastModified: 1 }));
    const input = document.querySelector('#files');
    input.files = transfer.files;
    input.dispatchEvent(new Event('change', { bubbles: true }));
    const hash = await crypto.subtle.digest('SHA-256', bytes);
    return Array.from(new Uint8Array(hash), (byte) => byte.toString(16).padStart(2, '0')).join('');
  });
  await expect(done).toHaveCount(1, { timeout: 3 * patience });
  const [id] = await ids();
  expect(await shaOf(join(server.folder, id))).toBe(wanted);
  expect(server.count('PATCH')).toBe(Math.ceil(200_000_000 / (5 * 1024 * 1024)));
}

const twice = `new Promise((resolve) => setTimeout(resolve, 20)).then(() => {
  if (file.name === 'spam.pdf') throw new Error('No spam, please.');
  if (file.name === 'broken.pdf') null.field;
  if (file.name.startsWith('stuck')) return new Promise(() => {});
  if (file.name !== 'small.pdf') return new File([file.slice(0, 1000)], 'short-' + file.name, { type: file.type });
})`;
const listen = `<script>
  addEventListener('fui:transform', ({ detail: { file, respondWith } }) => {
    respondWith(() => { window.running = (window.running ?? 0) + 1;
      window.peak = Math.max(window.peak ?? 0, window.running);
      return ${twice}.finally(() => window.running--); });
  });
</script>`;

/** The page changes files first: shorter ones, one that stays, one that it refuses. */
async function changesFirst(tools, server) {
  const { page, expect } = tools;
  const transform = `transform={(file) => { window.running = (window.running ?? 0) + 1;
    window.peak = Math.max(window.peak ?? 0, window.running); return ${twice}.finally(() => window.running--); }}`;
  // Its own fault is told to the developer, and is not a sentence for the reader.
  await page.addInitScript(() => {
    window.reportError = (error) => (window.reported ??= []).push(String(error));
  });
  const limits = { html: 'data-max-size="1500"', jsx: `maxSize={1500} ${transform}`, more: listen };
  const { input, rows, row, done, status, ids, save: button, sent } = await open(tools, limits);
  await input.setInputFiles([
    paper('a.pdf', 5000),
    paper('spam.pdf'),
    paper('b.pdf', 5000),
    paper('broken.pdf'),
    paper('small.pdf', 100),
    paper('c.pdf', 5000),
  ]);
  await button.click();
  await expect.poll(sent, 'the form waits for the work too').toHaveLength(1);
  await expect(done).toHaveCount(4);
  await expect(rows.locator('[data-part="name"]')).toHaveText([
    'short-a.pdf',
    'short-b.pdf',
    'small.pdf',
    'short-c.pdf',
  ]);
  expect((await sent())[0]).toEqual((await ids()).map((id) => 'uploaded-papers=' + id));
  const [first] = await ids();
  expect((await readFile(join(server.folder, first))).length).toBe(1000);
  await expect(row('short-a.pdf').locator('small')).toHaveText('1 kB');
  expect(await page.evaluate(() => window.peak), 'two at a time').toBe(2);
  expect(await page.evaluate(() => window.reported)).toHaveLength(1);

  // The limit counts for what comes out, and what is refused says so.
  await input.setInputFiles([paper('spam.pdf')]);
  await expect(status).toHaveText('No spam, please.');
  await expect(done).toHaveCount(4);

  // Work that never ends holds nobody up, once its files are taken away.
  await input.setInputFiles([paper('stuck-1.pdf', 100), paper('stuck-2.pdf', 100)]);
  for (const name of ['stuck-1.pdf', 'stuck-2.pdf']) {
    await expect(row(name)).toHaveAttribute('data-state', 'preparing');
    await page.getByRole('button', { name: 'Remove ' + name }).click();
  }
  await input.setInputFiles([paper('last.pdf', 100)]);
  await expect(done).toHaveCount(5);
}

/** Without an address the form itself sends the changed file. */
async function changesForTheForm(tools) {
  const { page, expect } = tools;
  const { save: button } = await openForm(
    tools,
    {
      html: `<form>${zone('', 'multiple')}${listen}${save}</form>`,
      jsx: `return <form><Forma.FileUpload id="files" name="papers" label="Files" multiple
        transform={(file) => ${twice}} />${saveIn}</form>;`,
    },
    () =>
      addEventListener('submit', (event) => {
        event.preventDefault();
        window.sent = new FormData(event.target)
          .getAll('papers')
          .map((file) => [file.name, file.size]);
      }),
  );
  await page.locator('#files').setInputFiles([paper('a.pdf', 5000), paper('small.pdf', 100)]);
  await button.click();
  await expect
    .poll(() => page.evaluate(() => window.sent))
    .toEqual([
      ['short-a.pdf', 1000],
      ['small.pdf', paper('small.pdf', 100).buffer.length],
    ]);
}

/** Tiles with pictures: a limit, an order, a cover, and one file that takes the place of another. */
async function photographs(tools, server) {
  const { page, expect } = tools;
  const scene = await open(tools, {
    html: `data-layout="grid" data-preview-images data-sortable data-max-files="4"
      data-order-name="order" data-first-label="Cover"`,
    jsx: `layout="grid" previewImages sortable maxFiles={4} orderName="order" firstLabel="Cover"
      items={[{ value: 'dawn', name: 'Dawn', src: '/examples/html/art/dawn.webp' }]}`,
    rows: `<li data-part="file" data-value="dawn"><img src="/examples/html/art/dawn.webp" alt="" />
      <span data-part="name"><span>Dawn</span></span></li>`,
    input: 'multiple accept="image/webp"',
  });
  const { input, rows, done, status } = scene;
  await page.evaluate(trackPreviews);
  const names = ['horizon', 'sunset', 'dusk', 'night'];
  await input.setInputFiles(await Promise.all(names.map(photo)));
  await expect(done).toHaveCount(3);
  await expect(status).toContainText('night.webp was left out');
  const order = () =>
    page.evaluate(() => new FormData(document.querySelector('form')).getAll('order'));
  const before = await order();
  expect(before[0]).toBe('dawn');
  const handle = rows.last().locator('[data-part="handle"]');
  await handle.focus();
  await page.keyboard.press('Home');
  expect(await order()).toEqual([before[3], ...before.slice(0, 3)]);
  await expect(rows.first()).toHaveAttribute('data-badge', 'Cover');
  await expect(rows.first().locator('img')).toHaveJSProperty('complete', true);
  await checkLanding(tools, rows);
  expect(await order()).toEqual([before[2], before[3], ...before.slice(0, 2)]);
  await rows.first().locator('[data-part="handle"]').focus();
  await page.keyboard.press('End');
  expect(await order()).toEqual([before[3], ...before.slice(0, 3)]);
  // One that was sent from here goes when somebody removes it, in React as well.
  await rows.first().locator('[data-part="remove"]').click({ force: true });
  await expect(rows).toHaveCount(3);
  expect(await order()).toEqual(before.slice(0, 3));
  await expect.poll(() => page.evaluate(() => window.pictures.size)).toBe(2);
  await page.locator('form').evaluate((node) => node.reset());
  await expect.poll(() => page.evaluate(() => window.pictures.size)).toBe(0);
  expect(server.count('DELETE'), 'the page may have saved it already').toBe(0);
}

// Count only URLs the upload owns, even after the server takes over a file.
function trackPreviews() {
  const create = URL.createObjectURL;
  const revoke = URL.revokeObjectURL;
  window.pictures = new Map();
  URL.createObjectURL = (blob) => {
    const url = create(blob);
    if (/^(video|image)\//.test(blob.type)) window.pictures.set(url, blob.type);
    return url;
  };
  URL.revokeObjectURL = (url) => {
    window.pictures.delete(url);
    revoke(url);
  };
}

/** A finger can choose a local clip or a stored picture without turning on dragging. */
async function mediaCover(tools) {
  const { page, expect } = tools;
  const stored =
    '<li data-part="file" data-value="dawn"><img src="/examples/html/art/dawn.webp" alt="" /><span data-part="name">Dawn</span></li>';
  const labels =
    'data-layout="grid" data-order-name="order" data-first-label="Cover" data-make-first-label="Make cover"';
  const { form } = await openForm(
    tools,
    {
      html: `<form>${zone(labels, 'multiple', stored)}</form>`,
      jsx: `return <form><Forma.FileUpload id="files" name="papers" label="Files" multiple
      layout="grid" orderName="order" firstLabel="Cover" makeFirstLabel="Make cover"
      items={[{value:'dawn',name:'Dawn',src:'/examples/html/art/dawn.webp'}]} /></form>;`,
    },
    trackPreviews,
  );
  await form.evaluate((node) => {
    window.sorted = [];
    node.addEventListener('fui:sort', ({ detail }) => {
      window.sorted.push(detail.order.map((item) => item.name ?? item));
    });
  });
  const input = page.locator('#files');
  const clips = form.locator('li[data-kind="video"]');
  const order = () => form.evaluate((node) => new FormData(node).getAll('order'));
  const names = () =>
    form.evaluate((node) => new FormData(node).getAll('papers').map((file) => file.name));
  const live = () => page.evaluate(() => Array.from(window.pictures.values()).sort());
  const clip = {
    name: 'waves.webm',
    mimeType: 'video/webm',
    buffer: await readFile(new URL('crossing.webm', art)),
  };
  await input.setInputFiles([await photo('sunset'), clip]);
  await expect(form.locator('[data-part="handle"]')).toHaveCount(0);
  await expect(clips.locator('img')).toHaveJSProperty('naturalWidth', 480);
  await expect(clips.locator('[data-part="duration"]')).toHaveAccessibleName('Video, 0:06');
  await expect.poll(live).toEqual(['image/jpeg', 'image/webp']);
  const make = form.getByRole('button', { name: 'Make cover waves.webm' });
  await expect(make).toHaveCSS('opacity', '1');
  // The action stays clear of the video mark, including with a translated label in RTL.
  await clips.scrollIntoViewIfNeeded();
  const layout = await clips.evaluate((tile) => {
    const button = tile.querySelector('[data-part="first"]');
    const label = button.firstElementChild;
    const time = tile.querySelector('[data-part="duration"]');
    const remove = tile.querySelector('[data-part="remove"]');
    const box = tile.getBoundingClientRect();
    const check = () => {
      const [action, duration, cross] = [button, time, remove].map((el) =>
        el.getBoundingClientRect(),
      );
      const gap = Math.max(action.left - duration.right, duration.left - action.right);
      const inset = Math.min(action.left, duration.left) - box.left;
      // The rounded corners of the picture must not clip the 44px touch targets.
      const hits = [4, 43].every((distance) => {
        const start = box.left + distance;
        const end = box.right - distance;
        const rtl = tile.dir === 'rtl';
        const near = (x, y) => document.elementFromPoint(x, y)?.closest('button');
        return (
          near(rtl ? end : start, box.bottom - distance) === button &&
          near(rtl ? start : end, box.top + distance) === remove
        );
      });
      return (
        hits &&
        gap > 0 &&
        inset >= 11.5 &&
        box.top + 11.5 <= cross.top &&
        action.top >= cross.bottom &&
        label.scrollWidth <= label.clientWidth &&
        label.scrollHeight <= label.clientHeight
      );
    };
    const text = label.textContent;
    const fits = check();
    tile.dir = 'rtl';
    label.textContent = 'Définir comme couverture';
    const long = check();
    label.textContent = text;
    tile.removeAttribute('dir');
    return { fits, long };
  });
  expect(layout).toEqual({ fits: true, long: true });
  await make.tap();
  await expect.poll(order).toEqual(['file', 'dawn', 'file']);
  await expect.poll(names).toEqual(['waves.webm', 'sunset.webp']);
  expect(await page.evaluate(() => window.sorted)).toEqual([['waves.webm', 'dawn', 'sunset.webp']]);
  await form.getByRole('button', { name: 'Make cover Dawn' }).tap();
  await expect.poll(order).toEqual(['dawn', 'file', 'file']);

  // A file that cannot be decoded keeps its icon, its place and its original contents.
  await input.setInputFiles({ ...clip, name: 'broken.webm', buffer: Buffer.from('broken') });
  await expect(clips.last().locator('[data-icon="video"]')).toBeVisible();
  await expect.poll(live).toEqual(['image/jpeg', 'image/webp']);
  await expect.poll(names).toEqual(['waves.webm', 'sunset.webp', 'broken.webm']);
  await form.getByRole('button', { name: 'Remove waves.webm' }).tap();
  await expect.poll(live).toEqual(['image/webp']);
  await input.setInputFiles([clip, { ...clip, name: 'two.webm' }, { ...clip, name: 'three.webm' }]);
  await form.evaluate((node) => node.reset());
  await expect.poll(live).toEqual([]);
  await expect.poll(order).toEqual(['dawn']);
}

/** A React page that keeps the files in its own state, and draws while they are on their way. */
async function drawnAgain(tools, server) {
  const { page, mode, expect } = tools;
  if (mode === 'HTML') return;
  const free = Promise.withResolvers();
  server.rule = ({ method, before }) => method === 'PATCH' && before === 1 && free.promise;
  const { form } = await openForm(tools, {
    jsx: `const [items, setItems] = useState([]);
      const [, render] = useState(0);
      window.render = () => render((times) => times + 1);
      const read = (form) => {
        if (form && items.length)
          window.atCommit ??= form.querySelectorAll('[data-part="files"] > li').length;
      };
      return <form ref={read}><Forma.FileUpload id="files" name="papers" label="Files" multiple items={items}
        uploadUrl="/uploads" resumable partSize={1000}
        transform={async (file) => new File([file], 'my-' + file.name, { type: file.type })}
        onUploaded={(value, { name }) => setItems((all) => [...all, { value, name }])}
        onItemRemove={(gone) => setItems((all) => all.filter(({ value }) => value !== gone))}
        />${saveIn}</form>;`,
  });
  const rows = form.locator('[data-part="files"] > li');
  const ids = () =>
    page.evaluate(() => new FormData(document.querySelector('form')).getAll('uploaded-papers'));
  await expect(rows).toHaveCount(0);
  expect(await ids()).toEqual([]);
  await page.locator('#files').setInputFiles([paper('one.pdf')]);
  await page.evaluate(() => window.render());
  await progress(expect, () => server.count('PATCH')).toBe(2);
  await page.evaluate(() => window.render());
  await expect(rows).toHaveAttribute('data-state', 'uploading');
  await expect(rows.locator('progress')).toHaveCount(1);
  free.resolve();
  await expect(form.locator('[data-part="files"] > li[data-part="file"]')).toHaveCount(1);
  expect(await page.evaluate(() => window.atCommit), 'one row when the page reads it').toBe(1);
  await expect(rows, 'the page draws it now').toHaveCount(1);
  await expect(rows).not.toHaveAttribute('data-state');
  expect(await ids()).toEqual([await rows.getAttribute('data-value')]);
  await page.locator('#files').setInputFiles([paper('two.pdf')]);
  await expect(rows.locator('[data-part="name"]')).toHaveText(['my-one.pdf', 'my-two.pdf']);
  await expect.poll(ids).toHaveLength(2);
  expect((await server.files()).sort()).toEqual((await ids()).sort());
  await page.getByRole('button', { name: 'Remove my-one.pdf' }).click();
  await expect(rows.locator('[data-part="name"]')).toHaveText(['my-two.pdf']);
  await expect.poll(ids).toHaveLength(1);
  await page.getByRole('button', { name: 'Remove my-two.pdf' }).click();
  await expect(rows).toHaveCount(0);
  await expect.poll(ids).toEqual([]);
}

/** The server is on another origin, with cookies of its own. */
async function elsewhere(tools, server) {
  const { page, expect } = tools;
  const other = server.origin.replace('127.0.0.1', 'localhost');
  await page.context().addCookies([{ name: 'session', value: 'somebody', url: other }]);
  const allow = {
    'Access-Control-Allow-Origin': server.origin,
    'Access-Control-Allow-Credentials': 'true',
    'Access-Control-Allow-Methods': 'POST, HEAD, PATCH, DELETE',
    'Access-Control-Allow-Headers':
      'Tus-Resumable, Upload-Length, Upload-Metadata, Upload-Offset, Content-Type',
    'Access-Control-Expose-Headers': 'Location, Upload-Offset, Upload-Length',
  };
  await page.route(other + '/**', async (route) => {
    if (route.request().method() === 'OPTIONS')
      return route.fulfill({ status: 204, headers: allow });
    const reply = await route.fetch();
    await route.fulfill({ response: reply, headers: { ...reply.headers(), ...allow } });
  });
  const scene = await openForm(tools, {
    html: `<form>${zone(`data-upload-url="${other}/uploads" data-resumable data-with-credentials data-part-size="1000"`, '')}${save}</form>`,
    jsx: `return <form><Forma.FileUpload id="files" name="papers" label="Files" resumable withCredentials
      partSize={1000} uploadUrl="${other}/uploads" />${saveIn}</form>;`,
  });
  await page.evaluate(() => {
    const { send } = XMLHttpRequest.prototype;
    window.cookies = [];
    XMLHttpRequest.prototype.send = function (body) {
      window.cookies.push(this.withCredentials);
      return send.call(this, body);
    };
  });
  const done = scene.form.locator('li[data-state="done"]');
  await page.locator('#files').setInputFiles([paper('one.pdf')]);
  await expect(done).toHaveCount(1);
  const cookies = await page.evaluate(() => window.cookies);
  expect(cookies.length).toBeGreaterThan(1);
  expect(cookies, 'the cookies of the other server go with it').not.toContain(false);
  // Without `multiple` the next one takes its place.
  await page.locator('#files').setInputFiles([paper('two.pdf')]);
  await expect(done).toContainText('two.pdf');
  await expect(scene.form.locator('[data-part="files"] > li')).toHaveCount(1);
  await page.unrouteAll({ behavior: 'ignoreErrors' });
}

/** One file: a new one takes the place of the one from the server, which comes back without it. */
async function takesThePlace(tools, server) {
  const { page, expect } = tools;
  server.rule = () => (request, response) => {
    request.resume();
    request.on('end', () => response.end('new-' + server.seen.length));
  };
  const row = `<li data-part="file" data-value="old.pdf"><span data-part="name">old.pdf</span>
    <button type="button" data-part="remove" aria-label="Remove old.pdf">×</button></li>`;
  const scene = {
    html: `<form>${zone('data-upload-url="/uploads" data-max-size="9000"', 'required', row)}
      <button type="reset">Reset</button>${save}</form>`,
    jsx: `const [items, setItems] = useState([{ value: 'old.pdf', name: 'old.pdf' }]);
      return <form><Forma.FileUpload id="files" name="papers" label="Files" uploadUrl="/uploads"
        maxSize={9000} required items={items}
        onItemRemove={(value) => setItems(items.filter((item) => item.value !== value))} />
        <button type="reset">Reset</button>${saveIn}</form>;`,
  };
  const names = page.locator('[data-part="files"] > li:visible [data-part="name"]');
  const input = page.locator('#files');
  const remove = (name) => page.getByRole('button', { name: 'Remove ' + name }).click();
  const sent = () =>
    page.evaluate(() => {
      const data = new FormData(document.querySelector('form'));
      return [data.get('papers').name, ...data.getAll('uploaded-papers')];
    });
  const isOld = async (when) => {
    await expect(names, when).toHaveText(['old.pdf']);
    expect(await sent(), when).toEqual(['', 'old.pdf']);
    await expect(input, when).toHaveJSProperty('required', false);
  };
  await openForm(tools, scene);
  await isOld('at first');
  await input.setInputFiles([paper('new.pdf')]);
  await expect(page.locator('li[data-state="done"]')).toHaveCount(1);
  await expect(names).toHaveText(['new.pdf']);
  const [first, ...values] = await sent();
  expect([first, values.length]).toEqual(['', 1]);
  expect(values, 'the form sends one file').not.toContain('old.pdf');
  await remove('new.pdf');
  await isOld('without the new one');
  await expect(page.getByRole('button', { name: 'Remove old.pdf' })).toBeFocused();
  await input.setInputFiles([paper('new.pdf')]);
  await expect(page.locator('li[data-state="done"]')).toHaveCount(1);
  await page.getByRole('button', { name: 'Reset' }).click();
  await isOld('after a reset');
  await input.setInputFiles([paper('large.pdf', 9900)]);
  await expect(page.locator('[data-part="status"]')).toContainText('large.pdf');
  await isOld('after a refused one');

  // One that goes with the form.
  await openForm(tools, {
    html: scene.html.replace('data-upload-url="/uploads"', ''),
    jsx: scene.jsx.replace('uploadUrl="/uploads"', ''),
  });
  await input.setInputFiles([paper('new.pdf')]);
  await expect(names).toHaveText(['new.pdf']);
  expect(await sent()).toEqual(['new.pdf']);
  await remove('new.pdf');
  await isOld('without the one of the form');
  await remove('old.pdf');
  await expect(names).toHaveCount(0);
  await expect(input, 'now there is none').toHaveJSProperty('required', true);
}

/** A browser that keeps nothing still goes on where a file has stopped, as long as the page is open. */
async function goesOnFromMemory(tools, server) {
  const { page, expect } = tools;
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new DOMException('Blocked', 'SecurityError');
      },
    });
  });
  const free = Promise.withResolvers();
  server.rule = ({ method, before }) => method === 'PATCH' && before === 3 && free.promise;
  const scene = await open(tools, { html: 'data-part-size="1000"', jsx: 'partSize={1000}' });
  const file = paper('log.pdf', 8000);
  await scene.input.setInputFiles([file]);
  await progress(expect, () => server.count('PATCH')).toBe(4);
  await page.getByRole('button', { name: 'Pause log.pdf' }).click();
  free.resolve('cut');
  await page.getByRole('button', { name: 'Continue log.pdf' }).click();
  await expect(scene.done).toHaveCount(1);
  expect(server.count('POST'), 'the same upload').toBe(1);
  const [id] = await scene.ids();
  expect(await shaOf(join(server.folder, id))).toBe(sha(file.buffer));
}

/** Work of the page that never ends: the others go past it, and somebody can see it and take it away. */
async function goesPastSlowWork(tools) {
  const { page, expect } = tools;
  const transform = `transform={(file) => ${twice}}`;
  const scene = await open(tools, { jsx: transform, more: listen });
  const { input, row, done, status, sent, ids } = scene;
  await page.clock.install();
  await input.setInputFiles([
    paper('stuck-1.pdf', 100),
    paper('stuck-2.pdf', 100),
    paper('small.pdf', 100),
  ]);
  await scene.save.click();
  await expect(status).toHaveText('This is sent as soon as 3 files are ready.');
  await page.clock.fastForward(20_000);
  await expect(row('stuck-1.pdf')).toContainText('Preparing…');
  await expect(done).toHaveCount(0);
  await page.clock.fastForward(20_000);
  await page.clock.resume();
  await expect(done, 'it does not wait behind them').toHaveCount(1);
  for (const name of ['stuck-1.pdf', 'stuck-2.pdf'])
    await expect(row(name)).toContainText('Takes longer than usual');
  await expect(status).toHaveText(
    '2 files take longer than usual. Remove them to go on without them.',
  );
  expect(await sent(), 'nothing goes without somebody knowing').toEqual([]);
  await page.getByRole('button', { name: 'Remove stuck-1.pdf' }).click();
  await expect(status).toHaveText(
    'stuck-2.pdf takes longer than usual. Remove it to go on without it.',
  );
  await page.getByRole('button', { name: 'Remove stuck-2.pdf' }).click();
  await expect.poll(sent).toHaveLength(1);
  expect((await sent())[0]).toEqual((await ids()).map((id) => 'uploaded-papers=' + id));

  // The other way round: it takes long already when somebody sends the form, and is told why.
  await input.setInputFiles([paper('stuck-3.pdf', 100)]);
  await expect(row('stuck-3.pdf')).toContainText('Preparing…');
  await page.clock.fastForward(40_000);
  await expect(row('stuck-3.pdf')).toContainText('Takes longer than usual');
  await expect(status, 'only read out until then').toHaveAttribute('data-quiet', '');
  await scene.save.click();
  await expect(status).not.toHaveAttribute('data-quiet');
  await expect(status).toHaveText(
    'stuck-3.pdf takes longer than usual. Remove it to go on without it.',
  );
}

/** The code that sends in parts does not arrive, once. The form does not wait for it for ever. */
async function comesLate({ page, mode, expect }, server) {
  // The other scenes are one script, which has everything in it.
  if (mode === 'React') return;
  let left = 1;
  await page.route(/\/upload-queue[^/]*\.js$/, (route) =>
    left-- > 0 ? route.abort() : route.fallback(),
  );
  const url = server.origin + '/late.html';
  await page.route(url, (route) =>
    route.fulfill({
      contentType: 'text/html; charset=utf-8',
      body: `<!doctype html><main><form>${zone('data-upload-url="/uploads" data-resumable', '')}</form></main>
        <script type="module">window.reportError = () => {};
        import('/forma/src/index.js').then(({ enhance }) => enhance());</script>`,
    }),
  );
  await page.goto(url);
  await expect(page.locator('[data-fui="file-upload"]')).toHaveAttribute('data-enhanced', '');
  await expect.poll(() => left).toBe(0);
  await page.locator('#files').setInputFiles([paper('late.pdf')]);
  await expect(page.locator('li[data-state="done"]')).toHaveCount(1);
}

/** The server of the guide alone: what a form may take from it, and whether old files make room. */
async function givesOnlyWhatItChecked({ page, assert, mode }, server) {
  const { uploads, uploaded } = servers[mode];
  const [{ value }] = await page.context().cookies(server.origin);
  const headers = { 'tus-resumable': '1.0.0', cookie: 'session=' + value };
  const start = async (size) => {
    const reply = await fetch(server.origin + '/uploads', {
      method: 'POST',
      headers: { ...headers, 'upload-length': String(size) },
    });
    return { status: reply.status, url: reply.headers.get('location') };
  };
  const send = (url, data) =>
    fetch(server.origin + url, {
      method: 'PATCH',
      headers: { ...headers, 'upload-offset': '0' },
      body: data,
    });
  const idOf = (url) => url.split('id=')[1];
  const { buffer } = paper('plan.pdf');
  const good = await start(buffer.length);
  assert.equal(await uploaded({ headers }, idOf(good.url)), undefined, 'not there yet');
  assert.equal(await (await send(good.url, buffer)).text(), idOf(good.url));
  assert.equal((await uploaded({ headers }, idOf(good.url))).type, 'application/pdf');
  const other = { headers: { cookie: 'session=somebody' } };
  assert.equal(await uploaded(other, idOf(good.url)), undefined, 'of somebody else');

  // The last byte is there, and the connection goes before anybody looks at the file.
  const html = Buffer.from('<!doctype html><title>Not a photograph</title>');
  const bad = await start(html.length);
  const cut = Object.assign(new PassThrough(), {
    method: 'PATCH',
    url: bad.url,
    headers: { ...headers, 'upload-offset': '0' },
  });
  const nobody = { writeHead() {}, end() {}, destroy() {} };
  const over = uploads(cut, nobody);
  cut.write(html);
  const file = join(server.folder, idOf(bad.url));
  while ((await readFile(file)).length < html.length) await new Promise((go) => setTimeout(go, 5));
  cut.destroy(new Error('cut'));
  await over;
  assert.equal(await uploaded({ headers }, idOf(bad.url)), undefined, 'whole, but never checked');

  // Two hundred that nobody finished are the most, until they are a week old.
  // Two slots are already taken. Race the final requests for the remaining
  // places and prove that none of them can take the count above the limit.
  const statuses = [];
  for (let batch = 0; batch < 25; batch++) {
    const replies = await Promise.all(Array.from({ length: 8 }, () => start(9)));
    statuses.push(...replies.map(({ status }) => status));
  }
  assert.equal(statuses.filter((status) => status === 201).length, 198);
  assert.equal(statuses.filter((status) => status === 403).length, 2);
  assert.equal((await start(9)).status, 403);
  assert.equal((await server.files()).length, 200);
  const long = new Date(Date.now() - 8 * 24 * 60 * 60 * 1000);
  for (const name of await readdir(server.folder))
    await utimes(join(server.folder, name), long, long);
  assert.equal((await start(9)).status, 201);
  assert.equal((await server.files()).length, 1);
}

const scenes = {
  givesOnlyWhatItChecked,
  losesNothing,
  goesOn,
  goesOnFromMemory,
  comesLate,
  saysWhy,
  endsInSilence,
  waitsForTheAnswer,
  formWaits,
  many,
  large,
  changesFirst,
  changesForTheForm,
  goesPastSlowWork,
  photographs,
  mediaCover,
  drawnAgain,
  elsewhere,
  takesThePlace,
};

export const fixture = true;

export default {
  async 'file-upload'(tools) {
    const { page } = tools;
    // A server that says no is a line in the console of any browser.
    const site = new URL(page.url());
    for (const [name, run] of Object.entries(scenes)) {
      // SCENE=many,large runs only these, while somebody works on them.
      if (process.env.SCENE && !process.env.SCENE.split(',').includes(name)) continue;
      const own = await page
        .context()
        .browser()
        .newContext({
          reducedMotion: 'reduce',
          ...(name === 'mediaCover' && { hasTouch: true, viewport: { width: 320, height: 844 } }),
        });
      const tab = await own.newPage();
      tab.setDefaultTimeout(patience);
      const faults = [];
      tab.on('pageerror', (error) => faults.push(error.message));
      const server = await serverFor(tab, site, servers[tools.mode]);
      try {
        await run({ ...tools, page: tab }, server);
        tools.assert.deepEqual(faults, []);
      } catch (error) {
        error.message = name + ': ' + error.message;
        throw error;
      } finally {
        await own.close();
        await server.close();
      }
    }
  },
};
