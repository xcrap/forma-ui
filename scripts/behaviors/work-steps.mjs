import { openDocument, runScene } from '../behavior-fixture.mjs';
import { inChromium } from '../engine.mjs';
import { patience } from '../patience.mjs';
import { silent } from './standards.mjs';

/*
  The steps of an assistant and its answer. In both modes the page has `app.set()`, which changes the
  state, the steps and the line, and `app.answer()`, which hands over a stream that the check feeds.
  `app.ended` tells how it ended. A screen reader is a list of what it was told.
*/

const invoices = { id: 'read', label: 'Read the invoices', state: 'done', detail: '14 invoices' };
const bank = (state, label = 'Look in the bank?') => ({ id: 'bank', label, state });
const question = 'I can only read there.';

const row = ({ id, label, state, detail, steps }) =>
  `<li data-id="${id}"${state ? ` data-state="${state}"` : ''}><span data-part="label">${label}</span>` +
  (detail ? ` <small>${detail}</small>` : '') +
  (steps ? `<ol role="list">${steps.map(row).join('')}</ol>` : '') +
  '</li>';
const ask = (say = (word) => word) => `<form data-part="ask" method="post"><p>${say(question)}</p>
  <button type="submit" name="bank" value="yes">Allow</button>
  <button type="submit" name="bank" value="no">Not now</button></form>`;
const markup = ({ state, line = '', steps, answer = '', open = state !== 'done' }) => `
  <section id="work" data-fui="work-steps" data-state="${state}" aria-label="Costs">
    ${steps ? `<details${open ? ' open' : ''}><summary><span data-part="label">${line}</span></summary><ol role="list">${steps.map(row).join('')}</ol></details>` : ''}
    ${ask()}
    <div data-part="answer" data-fui="text" data-layout="article">${answer}</div>
  </section>`;
const jsx = (first) => `
  const [own, change] = useState(${JSON.stringify({ line: '', ...first })});
  const [answer, setAnswer] = useState(own.answer && <p>{own.answer.replace(/<.*?>/g, '')}</p>);
  useEffect(() => {
    app.set = (more) => change((old) => ({ ...old, ...more }));
    app.show = setAnswer;
  }, []);
  return <WorkSteps key={own.key} id="work" aria-label="Costs" state={own.state} label={own.line || undefined}
    steps={own.steps} open={own.isOpen} defaultOpen={own.open}
    onOpenChange={(open, { reason }) => app.opened.push([open, reason])}
    ask={<><p>${question}</p><button type="submit" value="yes">Allow</button>
      <button type="submit" value="no">Not now</button></>}
    onReply={(value) => app.replied.push(value)}
    answer={answer} onAnswerEnd={(end) => (app.ended = end.error ? [end.reason, end.error.message] : end.reason)}
    parts={own.isBusy === undefined ? undefined : { answer: { 'aria-busy': own.isBusy } }} />;`;

/** What the page knows before any component is there. */
const prepare = (isActive) => {
  window.heard = [];
  Element.prototype.ariaNotify = (words) => window.heard.push(words);
  Object.defineProperty(navigator, 'userActivation', { value: { hasBeenActive: isActive } });
  window.app = { opened: [], replied: [] };
  /** A stream that goes on when the check says so. */
  app.stream = () => {
    const waiting = [];
    let wake = () => {};
    const add = (piece) => {
      waiting.push(piece);
      wake();
    };
    return {
      add,
      async *[Symbol.asyncIterator]() {
        try {
          for (;;) {
            while (!waiting.length) await new Promise((done) => (wake = done));
            const piece = waiting.shift();
            if (piece === app.end) return;
            if (piece instanceof Error) throw piece;
            yield piece;
          }
        } finally {
          app.released = true;
        }
      },
    };
  };
  app.end = Symbol();
};
/** In HTML this is the app. */
const plainApp = () => {
  const root = document.querySelector('#work');
  const list = root.querySelector('ol');
  app.set = ({ state, line, steps, isBusy }) => {
    if (line !== undefined) root.querySelector('summary [data-part="label"]').textContent = line;
    for (const { id, label, state, detail } of steps ?? []) {
      let row = list.querySelector(`[data-id="${id}"]`);
      if (!row) {
        row = document.createElement('li');
        row.dataset.id = id;
        row.append(Object.assign(document.createElement('span'), { textContent: label }));
        row.firstChild.dataset.part = 'label';
        list.append(row);
      }
      const words = row.querySelector('[data-part="label"]');
      if (words.textContent !== label) words.textContent = label;
      if (state) row.dataset.state = state;
      if (detail && !row.querySelector('small'))
        row.append(Object.assign(document.createElement('small'), { textContent: detail }));
    }
    if (state) root.dataset.state = state;
    if (isBusy !== undefined)
      root.querySelector('[data-part="answer"]').setAttribute('aria-busy', isBusy);
  };
  root.addEventListener('fui:open-change', ({ detail: { open, reason } }) =>
    app.opened.push([open, reason]),
  );
  root.addEventListener('submit', (event) => {
    event.preventDefault();
    app.replied.push(event.submitter.value);
  });
};

async function open(
  { page, mode, origin, expect },
  first,
  { motion = 'reduce', active = true } = {},
) {
  await page.emulateMedia({ reducedMotion: motion });
  await openDocument(
    page,
    `<!doctype html><html lang="en" data-fui="page"><title>Scene</title>
      <meta name="viewport" content="width=device-width" /><link rel="icon" href="data:," />
      <link rel="stylesheet" href="/forma/styles/index.css" />
      <main style="box-sizing: border-box; inline-size: min(100%, 32rem); padding: 3rem 1rem">${mode === 'HTML' ? markup(first) : ''}</main>`,
    { origin: page.url() === 'about:blank' ? origin : undefined },
  );
  await page.evaluate(prepare, active);
  if (mode === 'HTML') await page.evaluate(plainApp);
  await runScene(
    page,
    mode,
    mode === 'HTML'
      ? `import { enhance } from 'formafui'; window.stopAll = enhance();`
      : `import { StrictMode, useEffect, useState } from 'react';
         import { createRoot } from 'react-dom/client';
         import { SourceMark, WorkSteps } from 'formafui/react';
         app.mark = <SourceMark count={1} name="bank account" href="#bank" content="Two payments" />;
         function Scene() { ${jsx(first)} }
         window.root = createRoot(document.querySelector('main'));
         root.render(<StrictMode><Scene /></StrictMode>);`,
  );
  // Its own line is there once its code is.
  const root = page.locator('#work');
  await expect(root).toHaveAttribute('data-mounted', '');
  return root;
}
/** Hands over a stream, in the same moment as the changes that come with it. */
const answer = (page, mode, pieces = [], more = undefined) =>
  page.evaluate(
    async ([mode, pieces, more]) => {
      window.feed = app.stream();
      for (const piece of pieces) feed.add(piece);
      const { pour } = await import('/forma/src/pour.js');
      if (more) app.set(more);
      if (mode === 'React') return app.show(feed);
      const box = document.querySelector('#work [data-part="answer"]');
      const card = document.createElement('template');
      card.innerHTML = `<span data-fui="hover-card" data-tap="open" data-position="top"><a data-part="source" href="#bank"
        aria-label="Source 1: bank account" aria-describedby="card">1</a><span id="card" popover="hint"
        data-part="surface">Two payments</span></span>`;
      app.mark = card.content.firstChild;
      app.life = new AbortController();
      pour(box, feed, { signal: app.life.signal }).then(
        (end) => (app.ended = end),
        ({ message }) => (app.ended = ['failed', message]),
      );
    },
    [mode, pieces, more],
  );
const set = (page, more) => page.evaluate((more) => app.set(more), more);
const heard = (page) => page.evaluate(() => heard.splice(0));
const ended = (page) => page.evaluate(() => app.ended);

/** From the first step to the last word, as a visitor sees and hears it. */
async function checkWay(tools) {
  const { page, mode, expect } = tools;
  for (const motion of ['no-preference', 'reduce']) {
    const working = { state: 'working', steps: [{ ...invoices, state: 'working' }] };
    const root = await open(tools, working, { motion });
    const line = root.locator('summary');
    const details = root.locator('details');
    const box = root.locator('[data-part="answer"]');
    await expect(line).toHaveText(/^Working/);
    expect(await heard(page)).toEqual(['Working']);
    await expect(root.getByRole('button')).toHaveCount(0);

    await set(page, { state: 'waiting', steps: [invoices, bank('waiting')] });
    await expect(line).toHaveText(/^Waiting for you/);
    await expect(root.getByRole('listitem')).toHaveText([
      /Read the invoices\s*Done\s*14 invoices/,
      /Look in the bank\?\s*Waiting for you/,
    ]);
    await expect.poll(() => heard(page)).toEqual(['Look in the bank? ' + question]);
    const allow = root.getByRole('button', { name: 'Allow' });
    const isKey = motion === 'reduce';
    if (isKey) await allow.press('Enter');
    else await allow.click();
    expect(await page.evaluate(() => app.replied)).toEqual(['yes']);

    await set(page, { state: 'working', steps: [invoices, bank('working', 'Looking there')] });
    await expect(root.getByRole('button')).toHaveCount(0);
    // In Safari a click leaves no focus on a button.
    if (isKey || inChromium) await expect(line, 'the focus is not lost').toBeFocused();
    await expect.poll(() => heard(page)).toEqual(['Working']);
    await page.evaluate(() => document.activeElement.blur());

    // Everything that the page does happens in one moment: the words wait for the fold.
    await answer(page, mode, ['April cost more. ', 'The rent was paid '], {
      state: 'done',
      line: 'Worked for 12 seconds',
      steps: [invoices, bank('done', 'Looked there')],
    });
    await expect(details).not.toHaveAttribute('open');
    await expect(line).toHaveText(/^Worked for 12 seconds/);
    await expect(box).toHaveAttribute('aria-busy', 'true');
    await expect(box).toContainText('April cost more. The rent was paid');
    const placeOf = () =>
      box
        .locator('p')
        .first()
        .evaluate((node) => node.getBoundingClientRect().top + scrollY);
    const place = await placeOf();
    await page.evaluate(() => {
      for (const piece of ['twice', app.mark, '.\n', '\nAsk <b>them</b> for ', 'it.', app.end])
        feed.add(piece);
    });
    await expect.poll(() => ended(page)).toBe('done');
    await expect(box).not.toHaveAttribute('aria-busy');
    expect(await placeOf(), 'no word has moved').toBeCloseTo(place, 0);
    await expect(box.locator('p')).toHaveText([
      /^April cost more\. The rent was paid twice1?.*\.$/,
      'Ask <b>them</b> for it.',
    ]);
    expect(await box.locator('b').count(), 'text is never markup').toBe(0);
    expect(await box.locator('p > span:not([data-fui])').count(), 'plain text at the end').toBe(0);
    await expect(box.getByRole('link')).toHaveAccessibleName('Source 1: bank account');
    await expect(box).not.toHaveAttribute('data-state');
    expect(await heard(page), 'and never its words').toEqual(['Answer ready']);
    await expect.poll(() => page.evaluate(() => app.opened.map(([open]) => open))).toEqual([false]);

    // The same place answers the next question.
    await set(page, { state: 'working', line: '', steps: [bank('working', 'Looking again')] });
    await expect(details).toHaveAttribute('open', '');
    await expect.poll(() => heard(page)).toEqual(['Working']);
  }
}

/** Half way, by the state, by a signal, or because the stream breaks. */
async function checkEnds(tools) {
  const { page, mode, expect } = tools;
  const ways = {
    state: [() => set(page, { state: 'stopped', line: '' }), 'stopped', ['Stopped']],
    fault: [() => page.evaluate(() => feed.add(new Error('Lost'))), ['failed', 'Lost'], []],
    ...(mode === 'HTML' && {
      signal: [() => page.evaluate(() => app.life.abort()), 'stopped', []],
    }),
  };
  for (const [name, [stop, end, words]] of Object.entries(ways)) {
    const root = await open(tools, { state: 'done', line: 'Worked', steps: [invoices] });
    const box = root.locator('[data-part="answer"]');
    await answer(page, mode, ['These words are here to stay. ', 'And']);
    await expect(box).toContainText('here to stay.');
    await heard(page);
    await stop();
    await expect.poll(() => ended(page), name).toEqual(end);
    await expect(box).not.toHaveAttribute('aria-busy');
    await expect(box).toHaveAttribute('data-state', name === 'fault' ? 'failed' : 'stopped');
    await expect(box).toContainText('here to stay.');
    await page.evaluate(() => feed.add(' Nobody waits for this.'));
    await expect.poll(() => page.evaluate(() => app.released), 'it lets go').toBe(true);
    await expect(box).not.toContainText('Nobody');
    expect(await heard(page), name).toEqual(words);
  }
}

/** The next answer comes before the last one is quite over. Each one is heard once. */
async function checkNext(tools) {
  const { page, mode, expect } = tools;
  const first = { state: 'done', line: 'Worked', steps: [invoices] };
  const root = await open(tools, first, { motion: 'no-preference' });
  const box = root.locator('[data-part="answer"]');
  const busy = () => box.getAttribute('aria-busy');
  await answer(page, mode, ['The first one. ', 'And']);
  await expect(box).toContainText('The first one.');
  // While the last words fade in, or in the middle of them.
  for (const [name, end] of [
    ['over', () => page.evaluate(() => feed.add(app.end))],
    ['cut', () => {}],
  ]) {
    await end();
    await page.evaluate(() => new Promise((done) => setTimeout(done, 200)));
    await heard(page);
    await answer(page, mode, [`The one after ${name}. `, 'And']);
    await expect(box).toContainText('after ' + name);
    await page.evaluate(() => new Promise((done) => setTimeout(done, 700)));
    expect([await busy(), await heard(page)], name).toEqual(['true', []]);
  }
  await page.evaluate(() => feed.add(app.end));
  await expect.poll(() => heard(page)).toEqual(['Answer ready']);
  expect(await busy()).toBeNull();
  if (mode === 'HTML') return;

  // The words of the page in place of a stream have not failed with it, and are not stopped.
  for (const [end, state] of [
    [() => page.evaluate(() => feed.add(new Error('Lost'))), 'failed'],
    [() => {}, null],
  ]) {
    await answer(page, mode, ['These words go. ']);
    await expect(box).toContainText('These words');
    await end();
    if (state) await expect(box).toHaveAttribute('data-state', state);
    await heard(page);
    await page.evaluate(() => app.show('Words of the page'));
    await expect(box).toHaveText('Words of the page');
    await expect.poll(() => heard(page)).toEqual(['Answer ready']);
    await expect(box).not.toHaveAttribute('data-state');
  }
  // An answer that is over is no news when its message is drawn again.
  await answer(page, mode, ['Here to stay.']);
  await page.evaluate(() => feed.add(app.end));
  await expect.poll(() => heard(page)).toEqual(['Answer ready']);
  await set(page, { key: 2 });
  await expect(box).toHaveText('Here to stay.');
  await page.evaluate(() => new Promise((done) => setTimeout(done, 300)));
  expect(await heard(page)).toEqual([]);
}

/** A vowel sign or a mark never stands without its letter, also when it comes later. */
async function checkLetters(tools) {
  const { page, mode, expect } = tools;
  const root = await open(tools, { state: 'done', line: 'Worked', steps: [invoices] });
  const box = root.locator('[data-part="answer"]');
  await page.evaluate(() => {
    window.alone = [];
    new MutationObserver(() => {
      for (const group of document.querySelectorAll('[data-part="answer"] span'))
        if (/^\p{M}/u.test(group.textContent)) alone.push(group.textContent);
    }).observe(document.querySelector('#work'), { childList: true, subtree: true });
  });
  const words =
    'ค่าใช้จ่ายของเดือนเมษายนสูงกว่าเดือนก่อน' + 'がぎぐげござじずぜぞだぢづでど'.normalize('NFD');
  for (const pieces of [[words], [...words]]) {
    await answer(page, mode, pieces);
    await page.evaluate(() => feed.add(app.end));
    await expect(box).not.toHaveAttribute('aria-busy');
    await expect(box).toHaveText(words);
  }
  expect(await page.evaluate(() => alone)).toEqual([]);
}

/** The one line: what it says while it is folded, and who decides that it is. */
async function checkLine(tools) {
  const { page, mode, expect } = tools;
  const steps = [invoices, bank('working', 'Looking there')];
  const root = await open(tools, { state: 'working', steps }, { motion: 'no-preference' });
  const line = root.locator('summary');
  const details = root.locator('details');
  // How high it is in the moment in which it folds, and a while later.
  await details.evaluate((node) => {
    window.heights = [];
    const look = () => heights.push(node.offsetHeight);
    node.addEventListener('toggle', () => look(setTimeout(look, 600)), { once: true });
  });
  await line.focus();
  await page.keyboard.press('Enter');
  await expect(details).not.toHaveAttribute('open');
  await expect.poll(() => page.evaluate(() => heights.length)).toBe(2);
  expect(await page.evaluate(() => heights[0] - heights[1]), 'a key moves nothing').toBe(0);
  await expect(line.getByText('Looking there')).toBeVisible();
  await expect(line.getByText('Working'), 'the step in place of the word').toBeHidden();
  await set(page, { steps: [invoices, bank('working', 'Reading it')] });
  await expect(line.getByText('Reading it')).toBeVisible();
  await page.keyboard.press('Space');
  await expect(details).toHaveAttribute('open', '');
  await expect(line.getByText('Working')).toBeVisible();
  await expect
    .poll(() => page.evaluate(() => app.opened))
    .toEqual([
      [false, 'trigger'],
      [true, 'trigger'],
    ]);
  // Who has opened it wants to read it.
  await set(page, { state: 'done', line: 'Worked', steps: [invoices, bank('done')] });
  await expect(line).toHaveText(/^Worked/);
  await page.evaluate(() => new Promise((done) => setTimeout(done, 900)));
  await expect(details).toHaveAttribute('open', '');

  // Who goes into the steps before they fold stays in them.
  await page.evaluate(() => document.activeElement.blur());
  await set(page, { state: 'working', steps });
  await expect(line).toHaveText(/^Worked/);
  await set(page, { state: 'done', steps: [invoices, bank('done')] });
  await expect(root).toHaveAttribute('data-folding', '');
  await root
    .getByRole('listitem')
    .first()
    .evaluate((row) => {
      row.tabIndex = -1;
      row.focus();
    });
  await expect(root).not.toHaveAttribute('data-folding');
  await expect(details).toHaveAttribute('open', '');
  await expect(root.getByRole('listitem').first()).toBeFocused();

  // The app can keep it open as well.
  await open(tools, { state: 'working', steps, ...(mode === 'React' && { isOpen: true }) });
  if (mode === 'HTML')
    await page.evaluate(() =>
      document.addEventListener('fui:before-open-change', (event) => event.preventDefault()),
    );
  await set(page, { state: 'done', steps: [invoices, bank('done')] });
  await page.evaluate(() => new Promise((done) => setTimeout(done, 900)));
  await expect(details).toHaveAttribute('open', '');
  if (mode === 'React') {
    expect(await page.evaluate(() => app.opened), 'it was asked').toEqual([[false, undefined]]);
    await set(page, { isOpen: false });
    await expect(details).not.toHaveAttribute('open');
  }
}

/** Other answers: without steps, from a renderer of the app, and one that came with the page. */
async function checkAnswers(tools) {
  const { page, mode, expect } = tools;
  const own = '<p>It is there already.</p>';
  let root = await open(tools, { state: 'done', answer: own });
  await expect(root.locator('details')).toHaveCount(0);
  await expect(root.locator('[data-part="answer"]')).toHaveText('It is there already.');
  expect(await heard(page), 'what came with the page is no news').toEqual([]);
  await answer(page, mode, ['A new one.', page.end]);
  await page.evaluate(() => feed.add(app.end));
  await expect(root.locator('[data-part="answer"]')).toHaveText('A new one.');
  await expect.poll(() => heard(page)).toEqual(['Answer ready']);

  // A renderer of its own puts in what it likes, as often as it likes.
  root = await open(tools, { state: 'done', steps: [], line: 'Thought about it', isBusy: true });
  await expect(root.locator('summary')).toBeVisible();
  await set(page, { isBusy: true });
  for (const words of ['One', 'One two', 'One two three'])
    await page.evaluate(
      ([mode, words]) => {
        if (mode === 'React') return app.show(words);
        document.querySelector('#work [data-part="answer"]').textContent = words;
      },
      [mode, words],
    );
  await expect(root.locator('[data-part="answer"]')).toHaveText('One two three');
  expect(await heard(page)).toEqual([]);
  await set(page, { isBusy: false });
  await expect.poll(() => heard(page)).toEqual(['Answer ready']);

  // Steps that are there from the start are read with the page.
  await open(tools, { state: 'waiting', steps: [bank('waiting')] }, { active: false });
  expect(await heard(page)).toEqual([]);
}

/** Long words, many steps, large text and the other direction. */
async function checkPlaces(tools) {
  const { page, expect } = tools;
  const long = 'Compared every single one of them with the same month of the year before ';
  const many = Array.from({ length: 30 }, (_, index) => ({
    id: index,
    label: index % 7 ? `Step ${index}` : long + 'https://example.com/' + 'x'.repeat(60),
    state: index < 28 ? 'done' : index === 28 ? 'failed' : undefined,
    detail: index % 3 ? undefined : '€1,180 more',
    steps: index === 2 ? [{ id: 'a', label: long, state: 'done' }] : undefined,
  }));
  const window = page.viewportSize();
  await page.setViewportSize({ width: 320, height: 640 });
  const root = await open(tools, { state: 'failed', steps: many, line: long });
  const shape = () =>
    page.evaluate(() => {
      const section = document.querySelector('#work').getBoundingClientRect();
      const summary = document.querySelector('#work summary').getBoundingClientRect();
      const row = document.querySelector('#work li');
      const words = row.querySelector('[data-part="label"]').getBoundingClientRect();
      const isLeft = words.left - section.left > section.right - words.right;
      return {
        over: document.documentElement.scrollWidth - innerWidth,
        isIn: summary.right <= section.right + 0.5 && summary.left >= section.left - 0.5,
        // The room for the mark.
        room: Math.round(isLeft ? words.left - section.left : section.right - words.right) >= 20,
      };
    });
  const right = { over: 0, isIn: true, room: true };
  expect(await shape()).toEqual(right);
  await page.evaluate(() => (document.documentElement.style.fontSize = '200%'));
  expect(await shape(), 'with large text').toEqual(right);
  await page.evaluate(() => (document.documentElement.dir = 'rtl'));
  expect(await shape(), 'from right to left').toEqual(right);
  await page.evaluate(() => (document.documentElement.style.fontSize = ''));
  await expect(root.getByRole('listitem').last()).toHaveText(/Not started/);
  await expect(root.getByText('Could not finish', { exact: true })).toHaveCount(1);
  await root.locator('details').evaluate((node) => (node.open = false));
  expect(await shape(), 'the line alone').toEqual(right);
  await page.setViewportSize(window);
}

/** With less motion nothing goes anywhere. */
async function checkStill(tools) {
  const { page, expect } = tools;
  const root = await open(tools, { state: 'working', steps: [{ ...invoices, state: 'working' }] });
  await page.evaluate(() => {
    window.moved = new Set();
    const look = () => {
      for (const { effect } of document.getAnimations())
        for (const frame of effect.getKeyframes())
          for (const name of ['scale', 'translate', 'rotate', 'transform', 'blockSize', 'height'])
            if (name in frame && effect.getTiming().duration > 1) moved.add(name);
      requestAnimationFrame(look);
    };
    look();
  });
  await set(page, { state: 'waiting', steps: [invoices, bank('waiting')] });
  await expect(root.getByRole('button')).toHaveCount(2);
  await set(page, { state: 'done', steps: [invoices, bank('done')] });
  await expect(root.locator('details')).not.toHaveAttribute('open');
  expect(await page.evaluate(() => [...moved])).toEqual([]);
}

/** A finger finds the line and the mark. The first tap shows the source, the next one goes there. */
async function checkTouch(tools) {
  const context = await tools.page
    .context()
    .browser()
    .newContext({ viewport: { width: 390, height: 700 }, hasTouch: true, isMobile: inChromium });
  const phone = await context.newPage();
  phone.setDefaultTimeout(patience);
  try {
    const { expect, mode } = tools;
    const more = { ...tools, page: phone, origin: new URL(tools.page.url()).origin };
    const root = await open(more, { state: 'done', line: 'Worked', steps: [invoices] });
    await answer(phone, mode, ['It was paid twice, on 1 and on 3 April']);
    await phone.evaluate(() => {
      for (const piece of [app.mark, '.', app.end]) feed.add(piece);
    });
    await expect.poll(() => ended(phone)).toBe('done');
    const mark = root.getByRole('link');
    const card = root.locator('[data-part="surface"]');
    const missed = (locator, reach) =>
      locator.evaluate((node, reach) => {
        const { x, y, width, height } = node.getBoundingClientRect();
        const middle = [x + width / 2, y + height / 2];
        const spots = [-reach, 0, reach].flatMap((dx) => [-reach, 0, reach].map((dy) => [dx, dy]));
        return spots.filter(
          ([dx, dy]) => !node.contains(document.elementFromPoint(middle[0] + dx, middle[1] + dy)),
        );
      }, reach);
    await mark.evaluate((node) => node.scrollIntoView({ block: 'center' }));
    // Of two side by side, a finger finds the one that it is on.
    await mark.evaluate((node) => node.parentElement.after(node.parentElement.cloneNode(true)));
    expect(await missed(mark.first(), 5), 'the first of two').toEqual([]);
    expect(await missed(mark.last(), 5), 'the second of two').toEqual([]);
    await mark.last().evaluate((node) => node.parentElement.remove());
    expect(await missed(root.locator('summary'), 21), 'the line').toEqual([]);
    expect(await missed(mark, 21), 'the mark').toEqual([]);
    await mark.tap();
    await expect(card).toBeVisible();
    expect(new URL(phone.url()).hash, 'the first tap only shows it').toBe('');
    await card.tap();
    await expect(card).toBeVisible();
    await phone.touchscreen.tap(200, 600);
    await expect(card).toBeHidden();
    await mark.tap();
    await expect(card).toBeVisible();
    await mark.tap();
    await expect.poll(() => new URL(phone.url()).hash).toBe('#bank');
    await expect(card).toBeHidden();
    await root.locator('summary').tap();
    await expect(root.getByRole('listitem')).toBeVisible();
  } finally {
    await context.close();
  }
}

/** HTML only: nothing of it stays behind, and without a script all of it can be read and sent. */
async function checkTidy(tools) {
  const { page, expect } = tools;
  const steps = [{ ...invoices, steps: [{ id: 'mail', label: 'Mail', state: 'done' }] }];
  const first = { state: 'waiting', line: 'Waiting', steps: [...steps, bank('waiting')] };
  await open(tools, first);
  const left = await page.evaluate(() => {
    stopAll();
    return document.querySelector('main').innerHTML;
  });
  const plain = await page.evaluate((html) => {
    const box = document.createElement('div');
    box.innerHTML = html;
    return box.innerHTML;
  }, markup(first));
  expect(left).toBe(plain);

  await silent(page, markup(first), async (tab) => {
    await expect(tab.getByRole('button', { name: 'Allow' })).toBeVisible();
    await expect(tab.getByText('Look in the bank?')).toBeVisible();
    // The ticks are drawn, and the step that waits has a light around its dot instead.
    const marks = await tab.locator('li').evaluateAll((all) =>
      all.map((row) => {
        const tick = getComputedStyle(row.querySelector('[data-part="label"]'), '::after');
        return [tick.clipPath, Number(getComputedStyle(row, '::before').opacity) > 0];
      }),
    );
    const [done] = marks[0];
    expect(marks.map(([tick, light]) => [tick === done, light])).toEqual([
      [true, false],
      [true, false],
      [false, true],
    ]);
  });
}

/** React only: the server writes what the page shows, and the page takes it over as it is. */
async function checkServer({ page, expect }) {
  await openDocument(page, '<!doctype html><title>Server</title><body></body>');
  await runScene(
    page,
    'React',
    `import { StrictMode } from 'react';
     import { renderToString } from 'react-dom/server.browser';
     import { hydrateRoot } from 'react-dom/client';
     import { SourceMark, WorkSteps } from 'formafui/react';
     async function* never() { yield 'Later'; }
     const stream = never();
     const steps = [{ id: 1, label: 'Read it', state: 'done', detail: '3 pages' }, { id: 2, label: 'Sent it' }];
     const Scene = () => <StrictMode>
       <WorkSteps id="a" state="working" steps={steps} answer={stream} />
       <WorkSteps id="b" state="done" label="Worked" steps={steps} answer={<p>Here<SourceMark count={1} name="Book" content="Page 3" /></p>} />
       <WorkSteps id="c" state="waiting" steps={steps} ask={<p>May I?</p>} defaultOpen={false} />
     </StrictMode>;
     const host = document.createElement('div');
     host.innerHTML = renderToString(<Scene />);
     document.body.replaceChildren(host);
     window.said = [];
     console.error = (...words) => window.said.push(words.join(' '));
     window.start = () => hydrateRoot(host, <Scene />, {
       onRecoverableError: (fault) => window.said.push(String(fault)),
     });`,
  );
  const shape = () =>
    page
      .locator('[data-fui="work-steps"]')
      .evaluateAll((all) =>
        all.map((root) => [
          root.dataset.state,
          root.querySelector('details').open,
          root.querySelector('summary [data-part="label"]').textContent,
          [...root.querySelectorAll('li [data-part="state"]')]
            .map((node) => node.textContent)
            .join(),
          root.querySelector('form')?.textContent,
        ]),
      );
  const before = await shape();
  expect(before).toEqual([
    ['working', true, 'Working', 'Done,Not started', undefined],
    ['done', false, 'Worked', 'Done,Not started', undefined],
    ['waiting', false, 'Waiting for you', 'Done,Not started', 'May I?'],
  ]);
  await page.evaluate(() => window.start());
  await expect(page.locator('#a [data-part="answer"]')).toHaveText('Later');
  await expect(page.locator('[data-fui="work-steps"][data-mounted]')).toHaveCount(3);
  expect(await shape()).toEqual(before);
  expect(await page.evaluate(() => window.said)).toEqual([]);
  // Without a link the mark is a button, and its card comes and goes with each click.
  const mark = page.locator('#b button');
  const card = page.locator('#b [data-part="surface"]');
  await expect(mark).toHaveAccessibleName('Source 1: Book');
  await mark.click();
  await expect(card).toBeVisible();
  await page.mouse.move(2, 2);
  await expect(card).toBeVisible();
  await mark.click();
  await expect(card).toBeHidden();
  // A key shows it too, and only Escape takes away what the focus has opened.
  await mark.focus();
  for (let press = 0; press < 2; press++) {
    await page.keyboard.press('Enter');
    await expect(card).toBeVisible();
  }
  await page.keyboard.press('Escape');
  await expect(card).toBeHidden();
}

export const fixture = ['work-steps'];
export default {
  'work-steps': async (tools) => {
    const checks = [
      checkWay,
      checkEnds,
      checkNext,
      checkLetters,
      checkLine,
      checkAnswers,
      checkPlaces,
      checkStill,
      checkTouch,
    ];
    for (const check of [...checks, tools.mode === 'HTML' ? checkTidy : checkServer])
      await check(tools);
  },
};
