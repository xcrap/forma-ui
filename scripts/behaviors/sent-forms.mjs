import { createServer } from 'node:http';
import { build } from 'esbuild';
import { engine } from '../engine.mjs';
import { patience } from '../patience.mjs';
import { only } from '../catalog-browser.mjs';
import { openForm } from './details.mjs';
import { plain } from './standards.mjs';

/*
  Somebody saves in the usual way, lands on another page and comes back. The page cannot know what
  became of the form, and does not ask. What the page itself comes with was saved. The rest was sent,
  and the Save bar says that until somebody changes it again. Each line here is one server.
*/

const first = { title: 'Black sand', price: '12.5', tags: 'harbor', cover: '', mood: 'calm' };
const empty = { title: '', price: '', tags: '', cover: '', mood: '' };
const red = (page) => page.locator('#title').fill('Red sand');
const each = async (page) => {
  await red(page);
  await page.locator('#price').fill('9.90');
  await page.locator('#cover').check();
  await page.locator('[data-part="draft"]').fill('whales');
  await page.keyboard.press('Enter');
};
const both = async (page) => {
  await red(page);
  await page.locator('#note').fill('Hello');
};
const keep = ({ sent, store }) => Object.assign(store, sent);

/**
 * `edit` is what somebody does, `answer` what the server does with it: an address to go to, or a
 * status. The browser still has the page of "/edit", and gets a new one of "/fresh". `want` is the
 * number of changes that are left, or "sent" where nobody can tell.
 */
const cases = {
  'taken, on the old page': { answer: (it) => keep(it) && '/list', want: 'sent' },
  'taken, each kind of field': { edit: each, answer: (it) => keep(it) && '/list', want: 'sent' },
  'taken, thanks without going on': { answer: (it) => keep(it) && 200, want: 'sent' },
  'taken, on a new page': { from: '/fresh', answer: (it) => keep(it) && '/list', want: 0 },
  'taken, each kind of field on a new page': {
    ...{ from: '/fresh', edit: each },
    answer: (it) => keep(it) && '/list',
    want: 0,
  },
  'taken, with a part that is not shown': {
    ...{ from: '/fresh', edit: both },
    answer: ({ sent, store }) => (store.title = sent.title) && '/list',
    want: 'sent',
  },
  'taken, for something new': { from: '/new', answer: () => '/item', want: 'sent' },
  'refused with the form': { answer: ({ sent }) => ({ again: sent }), want: 'sent' },
  'refused with an error': { answer: () => 500, want: 'sent' },
  'refused, on a new page': { from: '/fresh', answer: () => 500, want: 'sent' },
  'refused, somebody was faster': {
    from: '/fresh',
    answer: ({ store }) => (store.title = 'Blue sand') && 409,
    want: 'sent',
  },
  'the page says that it was refused': { from: '/refused', answer: () => 500, want: 1 },
  'left by a link': { link: true, want: 1 },
};

const field = (id, value, more = '') =>
  `<label>${id} <input id="${id}" name="${id}" data-fui="input" value="${value}" ${more} /></label>`;
const formOf = (values, origin, more = '') => `<!doctype html><html lang="en"><title>Scene</title>
  <link rel="icon" href="data:," /><link rel="stylesheet" href="${origin}/forma/styles/index.css" />
  <form method="post" action="/save"><input type="hidden" name="token" value="${Math.random()}" />
    <input type="hidden" id="mood" name="mood" value="${values.mood}" />
    ${field('title', values.title)}${field('price', values.price)}
    <label><input type="checkbox" id="cover" name="cover" data-fui="checkbox"
      ${values.cover ? 'checked' : ''} />Cover</label>
    <div data-fui="tags-input"><label for="tags">Tags</label>
      <input id="tags" name="tags" data-fui="input" value="${values.tags}" /></div>
    <label>Note <textarea id="note" name="note" data-fui="textarea"></textarea></label>
    <div role="group" aria-label="Changes" data-show="changes" data-confirm-leave
      data-fui="action-bar" ${more}>
      <p data-part="message"><span data-part="count">0</span> unsaved changes</p>
      <div data-part="actions"><button type="reset" data-fui="button">Discard</button>
        <button data-fui="button">Save</button></div></div></form>
  <a href="/list">Away</a><script src="/scene.js"></script></html>`;
const other = '<!doctype html><title>Next</title><h1>Next</h1>';

/** A server with one thing to edit. */
async function serve(origin, script) {
  const site = { store: { ...first } };
  const server = createServer(async (request, response) => {
    const { pathname } = new URL(request.url, 'http://localhost');
    const send = (status, body, type = 'text/html; charset=utf-8') => {
      const isOld = status === 200 && pathname !== '/fresh';
      const cached = { 'cache-control': isOld ? 'private, max-age=600' : 'no-store' };
      response.writeHead(status, { 'content-type': type, ...cached }).end(body);
    };
    const go = (location) => response.writeHead(303, { location }).end();
    if (request.method === 'POST') {
      let body = '';
      for await (const part of request) body += part;
      const all = new URLSearchParams(body);
      const sent = { cover: '', ...Object.fromEntries(all), tags: all.getAll('tags').join(', ') };
      const answer = await site.answer({ sent, store: site.store });
      if (typeof answer === 'string') return go(answer);
      if (answer.again) return send(422, formOf(answer.again, origin, 'data-changed'));
      return send(answer, other);
    }
    if (pathname === '/scene.js') return send(200, script, 'text/javascript');
    if (!['/edit', '/fresh', '/new', '/refused'].includes(pathname)) return send(200, other);
    const refused = pathname === '/refused' ? 'data-changed' : '';
    return send(200, formOf(pathname === '/new' ? empty : site.store, origin, refused));
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  return Object.assign(site, {
    origin: 'http://127.0.0.1:' + server.address().port,
    close: () => server.close() && server.closeAllConnections(),
  });
}

/** Without a place to keep anything, as with cookies switched off. */
const noStorage = () =>
  Object.defineProperty(window, 'sessionStorage', {
    get() {
      throw new DOMException('Not allowed', 'SecurityError');
    },
  });

async function scene({ page: catalog, expect }, blocked) {
  const { outputFiles } = await build({
    stdin: {
      contents: `import { enhance, whenReady } from 'formafui';
        enhance();
        whenReady().then(() => document.documentElement.setAttribute('data-ready', ''));`,
      resolveDir: import.meta.dirname,
    },
    bundle: true,
    write: false,
    format: 'iife',
  });
  const site = await serve(new URL(catalog.url()).origin, outputFiles[0].text);
  const context = await catalog.context().browser().newContext({ reducedMotion: 'reduce' });
  const page = await context.newPage();
  page.setDefaultTimeout(patience);
  if (blocked) await page.addInitScript(noStorage);
  const dialogs = { count: 0 };
  // What the page asks for by itself.
  const requests = [];
  page.on('request', (request) => {
    if (['xhr', 'fetch'].includes(request.resourceType())) requests.push(request.url());
  });
  page.on('dialog', (dialog) => {
    dialogs.count++;
    dialog.accept();
  });
  const bar = page.locator('[data-fui="action-bar"]');
  let visits = 0;
  const ready = () => page.locator('html[data-ready]').waitFor({ state: 'attached' });
  return {
    ...{ site, page, bar, ready, dialogs, requests },
    async open(from = '/edit') {
      site.store = { ...first };
      // Each time another address, so nothing comes from the time before.
      await page.goto(site.origin + from + '?' + ++visits);
      await ready();
      if (from !== '/refused') await expect(bar).toBeHidden();
    },
    async leave() {
      await page.getByRole('link', { name: 'Away' }).click();
      await page.getByRole('heading', { name: 'Next' }).waitFor();
    },
    async back() {
      await page.goBack();
      await ready();
    },
    /** It has had the time to say something else. */
    settled: () =>
      page.waitForFunction(() => {
        const now = document.querySelector('[data-fui="action-bar"]').outerHTML;
        if (window.last !== now) [window.last, window.since] = [now, performance.now()];
        return performance.now() - window.since > 600;
      }),
    look: () =>
      bar.evaluate((node) => {
        if (!node.checkVisibility()) return 0;
        const count = Number(node.querySelector('[data-part="count"]').textContent);
        return node.hasAttribute('data-sent') ? 'sent' : count;
      }),
    async close() {
      await context.close();
      site.close();
    },
  };
}

async function checkSent(tools) {
  const { expect } = tools;
  const { site, page, bar, dialogs, requests, ...rest } = await scene(tools);
  const { open, leave, back, settled, look, close } = rest;
  const title = page.locator('#title');
  const save = bar.getByRole('button', { name: 'Save' });
  const asks = async () => {
    dialogs.count = 0;
    await leave();
    return dialogs.count > 0;
  };
  try {
    for (const [name, { from = '/edit', edit = red, answer, link, want }] of Object.entries(
      cases,
    )) {
      await open(from);
      site.answer = answer;
      await edit(page);
      await expect(bar, name).toBeVisible();
      const at = page.url();
      if (link) expect(await asks(), name + ': it asks before a change is lost').toBe(true);
      else {
        dialogs.count = 0;
        await save.click();
        await page.waitForURL((url) => url.href !== at);
        expect(dialogs.count, name + ': the form goes without a question').toBe(0);
      }
      await back();
      await expect.poll(look, name).toBe(want);
      await settled();
      expect(await look(), name + ', and it stays').toBe(want);
      if (want === 'sent') {
        await expect(bar.getByText('Already sent')).toBeVisible();
        await expect(bar.getByText('unsaved changes')).toBeHidden();
        await expect(save).toBeVisible();
      }
      expect(await asks(), name + ': only what was not sent asks').toBe(want > 0);
    }

    // What was sent is a change again as soon as somebody writes something else, also the first
    // value: the server can have the other one by now.
    await open();
    site.answer = (it) => keep(it) && '/list';
    await red(page);
    await save.click();
    await page.getByRole('heading', { name: 'Next' }).waitFor();
    await back();
    await expect.poll(look).toBe('sent');
    for (const [value, want] of [
      ['Gold sand', 1],
      ['Red sand', 'sent'],
      ['Black sand', 1],
    ]) {
      await title.fill(value);
      await expect.poll(look, value).toBe(want);
    }
    expect(await asks(), 'the first value is not saved either').toBe(true);
    await back();
    await expect(title).toHaveValue('Black sand');
    await expect.poll(look, 'and it is still a change after that').toBe(1);
    await bar.getByRole('button', { name: 'Discard' }).click();
    await expect(bar).toBeHidden();

    // Somebody goes on writing until the answer comes. That did not go with the form.
    await open();
    const written = new Promise((resolve) => page.exposeFunction('written', resolve));
    site.answer = () => written.then(() => '/list');
    await red(page);
    await title.evaluate((input) =>
      input.form.addEventListener('submit', () =>
        setTimeout(() => {
          input.value = 'Gold sand';
          input.dispatchEvent(new Event('input', { bubbles: true }));
          setTimeout(window.written);
        }, 50),
      ),
    );
    await save.click();
    await page.getByRole('heading', { name: 'Next' }).waitFor();
    await back();
    await expect(title).toHaveValue('Gold sand');
    await expect.poll(look, 'written after the form had gone').toBe(1);

    // A page that the browser has kept, which no browser does here. So the form goes out, the page
    // stays because the server answers with nothing, and the events are made.
    await open();
    await red(page);
    await expect(bar).toBeVisible();
    site.answer = () => 204;
    const gone = page.waitForResponse((response) => response.request().method() === 'POST');
    await save.click();
    await gone;
    expect(await look(), 'nobody has left yet').toBe(1);
    await page.evaluate(() => {
      for (const type of ['pagehide', 'pageshow'])
        window.dispatchEvent(new PageTransitionEvent(type, { persisted: true }));
    });
    expect(await look(), 'a page that was kept').toBe('sent');
    await title.fill('Gold sand');
    await expect.poll(look).toBe(1);
    await bar.getByRole('button', { name: 'Discard' }).click();
    await expect(title).toHaveValue('Black sand');
    await expect(bar).toBeHidden();
    expect(requests, 'the page has asked for nothing by itself').toEqual([]);
  } finally {
    await close();
  }
}

/** What the page knows of its changes stays with the entry of the history. */
async function checkNotes(tools) {
  const { expect } = tools;
  const { site, page, bar, open, leave, back, ready, settled, look, close } = await scene(
    tools,
    true,
  );
  try {
    await open();
    await red(page);
    await expect(bar).toBeVisible();
    for (const time of ['once', 'twice']) {
      await leave();
      await back();
      await expect(page.locator('#title'), 'the browser brings it back').toHaveValue('Red sand');
      await expect.poll(look, 'without any storage, ' + time).toBe(1);
    }
    await bar.getByRole('button', { name: 'Discard' }).click();
    await expect(bar).toBeHidden();
    await leave();
    await back();
    await settled();
    expect(await look(), 'nothing is left of it').toBe(0);

    // Firefox brings hidden fields back after a reload, and all others begin anew.
    for (const saved of [false, true]) {
      await open();
      await page.locator('#title').focus();
      await page.evaluate(() => {
        document.querySelector('#mood').value = 'wild';
        document.querySelector('[data-fui="action-bar"]').dispatchEvent(new Event('fui:refresh'));
      });
      await expect(bar).toBeVisible();
      if (saved) site.store.mood = 'wild';
      await page.reload();
      await ready();
      const mood = page.locator('#mood');
      await expect(mood).toHaveValue(saved || engine === 'firefox' ? 'wild' : 'calm');
      // There nobody can tell whether the browser or the page has written it, so it stays a change.
      const want = engine === 'firefox' ? 1 : 0;
      await expect.poll(look, 'a hidden field, saved elsewhere: ' + saved).toBe(want);
      await settled();
      expect(await look()).toBe(want);
    }
  } finally {
    await close();
  }
}

const languages = [
  ['en', 'English'],
  ['pt', 'Português'],
  ['fr', 'Français'],
];
/** After saving in the page, Discard goes back to what was saved, and not to the first values. */
const kinds = {
  html: `<form><label>Title <input name="title" data-fui="input" value="One" /></label>
    <label>Text <textarea name="text" data-fui="textarea">One</textarea></label>
    <label><input type="checkbox" name="cover" data-fui="checkbox" />Cover</label>
    <div data-fui="select-menu"><select name="language" aria-label="Language" data-fui="select">${languages
      .map(([value, label]) => `<option value="${value}">${label}</option>`)
      .join('')}</select></div>
    <div data-fui="tags-input"><label for="tags">Tags</label>
      <input id="tags" name="tags" data-fui="input" value="One" /></div>
    <div data-fui="phone-input" data-country="PT"><label for="phone">Phone</label>
      <div data-part="phone-fields"><input id="phone" type="tel" name="phone" data-fui="input"
        value="+351912345678" /></div></div>
    <div data-fui="editor"><div data-part="document" role="textbox" aria-multiline="true"
      aria-label="Body" contenteditable="true"></div>
      <textarea name="body" data-part="value" hidden readonly>&lt;p&gt;One&lt;/p&gt;</textarea></div>
    <div role="group" aria-label="Changes" data-show="changes" data-fui="action-bar">
      <p data-part="message"><span data-part="count">0</span> unsaved changes</p>
      <div data-part="actions"><button type="reset" data-fui="button">Discard</button></div></div>
    </form>`,
  // The page has something to do at each reset, so it renders again before the browser is done.
  jsx: `const [turn, setTurn] = useState(0);
    const [held, setHeld] = useState('One');
    const [saved, setSaved] = useState('One');
    window.again = () => setTurn((turn) => turn + 1);
    window.keep = () => { setSaved(held); window.again(); };
    return <form data-turn={turn} onReset={() => { setHeld(saved); window.again(); }}>
      <Input name="title" aria-label="Title" defaultValue="One" />
      <Forma.Textarea name="text" aria-label="Text" defaultValue="One" />
      <Checkbox name="cover" aria-label="Cover" />
      <Forma.SelectMenu name="language" aria-label="Language" defaultValue="en"
        options={${JSON.stringify(languages.map(([value, label]) => ({ value, label })))}} />
      <Forma.TagsInput id="tags" name="tags" label="Tags" defaultValue={['One']} />
      <Forma.PhoneInput id="phone" name="phone" label="Phone" country="PT"
        defaultValue="+351912345678" />
      <Forma.Editor name="body" label="Body" defaultHTML="<p>One</p>" />
      <Input name="held" aria-label="Held" value={held}
        onChange={(event) => setHeld(event.target.value)} />
      <Forma.ActionBar show="changes" aria-label="Changes"
        message={<><span data-part="count">0</span> unsaved changes</>}>
        <Button type="reset">Discard</Button></Forma.ActionBar></form>;`,
};

async function checkSaved(tools) {
  const { page, mode, expect } = tools;
  await openForm(tools, kinds);
  const bar = page.locator('[data-fui="action-bar"]');
  const editor = page.locator('[contenteditable="true"]');
  await expect(page.locator('[data-fui="editor"][data-ready]')).toHaveCount(1);
  await expect(page.locator('[data-part="draft"]')).toHaveCount(1);
  const values = () =>
    page.evaluate(() => [...new FormData(document.querySelector('form'))].map(String));
  const faces = () =>
    page.evaluate(() => [
      document.querySelector('[data-fui="select-menu"] [data-part="trigger"]').innerText.trim(),
      document.querySelector('[data-fui="tags-input"] [data-part="pills"]').innerText.trim(),
      document.querySelector('[contenteditable]').innerText.trim(),
      document.querySelector('#phone').value,
    ]);
  const change = async (word, language, phone) => {
    for (const name of ['title', 'text', ...(mode === 'React' ? ['held'] : [])])
      await page.locator(`[name="${name}"]`).fill(word);
    await page.locator('[name="cover"]').setChecked(word === 'Two');
    await page.locator('select[name="language"]').evaluate((select, value) => {
      select.value = value;
      for (const type of ['input', 'change'])
        select.dispatchEvent(new Event(type, { bubbles: true }));
    }, language);
    await page.locator('[data-part="draft"]').fill(word);
    await page.keyboard.press('Enter');
    await page.locator('#phone').fill(phone);
    await page.keyboard.press('Tab');
    await editor.fill(word);
  };
  const count = bar.locator('[data-part="count"]');
  const all = mode === 'React' ? '8' : '7';
  await change('Two', 'pt', '+34612345678');
  await expect(count).toHaveText(all);
  const [saved, seen] = [await values(), await faces()];
  await page.evaluate(() => window.keep?.());
  await bar.evaluate((node) => node.dispatchEvent(new Event('fui:saved')));
  await expect(bar).toBeHidden();
  expect(await values(), 'saving changes nothing').toEqual(saved);

  await change('Three', 'fr', '+351913333444');
  await expect(count).toHaveText(all);
  await bar.getByRole('button', { name: 'Discard' }).click();
  await expect.poll(values, 'what was saved').toEqual(saved);
  await expect.poll(faces, 'and it shows').toEqual(seen);
  await expect(bar).toBeHidden();
  if (mode === 'HTML') return;
  await page.evaluate(() => window.again());
  await page.evaluate(() => new Promise((resolve) => setTimeout(resolve, 100)));
  expect(await values(), 'and React leaves it alone').toEqual(saved);
}

/** A file that was uploaded and saved belongs to the form. Only one that was not leaves with it. */
async function checkFiles({ page, expect }) {
  let index = 0;
  await page.route('**/upload-here', (route) =>
    route.fulfill({ contentType: 'text/plain', body: 'file-' + ++index }),
  );
  const upload = (id, more) => `<div data-fui="file-upload" data-upload-url="/upload-here">
    <label for="${id}">${id}</label><div data-part="dropzone"><strong>Add</strong>
      <input type="file" id="${id}" name="${id}" ${more} /></div>
    <ul role="list" data-part="files"></ul><div data-part="status" role="status"></div></div>`;
  await plain(
    page,
    `<form>${upload('many', 'multiple')}${upload('one', '')}
      <div role="group" aria-label="Changes" data-show="changes" data-fui="action-bar">
        <p data-part="message"><span data-part="count">0</span> unsaved changes</p>
        <div data-part="actions"><button type="reset" data-fui="button">Discard</button></div></div>
    </form>`,
  );
  const bar = page.locator('[data-fui="action-bar"]');
  const kept = (id) =>
    page.evaluate((id) => new FormData(document.forms[0]).getAll('uploaded-' + id), id);
  const add = (id, name) =>
    page
      .locator('#' + id)
      .setInputFiles({ name, mimeType: 'text/plain', buffer: Buffer.from('x') });
  await add('many', 'a.txt');
  await expect.poll(() => kept('many')).toEqual(['file-1']);
  await add('one', 'b.txt');
  await expect.poll(() => kept('one')).toEqual(['file-2']);
  await expect(bar.locator('[data-part="count"]')).toHaveText('2');
  await bar.evaluate((node) => node.dispatchEvent(new Event('fui:saved')));
  await expect(bar).toBeHidden();
  await add('many', 'c.txt');
  await expect.poll(() => kept('many')).toEqual(['file-1', 'file-3']);
  await expect(bar).toBeVisible();
  await bar.getByRole('button', { name: 'Discard' }).click();
  await expect.poll(() => kept('many'), 'only the last one goes').toEqual(['file-1']);
  await expect(bar).toBeHidden();
  expect(await kept('one'), 'and the other field keeps its file').toEqual(['file-2']);
  await add('one', 'd.txt');
  await expect.poll(() => kept('one'), 'one takes the place of the other').toEqual(['file-4']);
}

export const fixture = true;
export default {
  'file-upload': only('HTML', checkFiles),
  'action-bar': async (tools) => {
    await checkSaved(tools);
    if (tools.mode === 'React') return;
    await tools.page.goBack();
    await checkSent(tools);
    await checkNotes(tools);
  },
};
