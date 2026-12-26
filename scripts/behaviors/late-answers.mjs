// A page that keeps the cards itself, and draws a move only when its server has answered.

import { mount, said } from './react.mjs';
import { plain } from './standards.mjs';

const lane = (id, cards = []) =>
  `<section data-lane="${id}"><header><h3>${id}</h3></header><div data-part="cards">` +
  cards
    .map(
      (card) =>
        `<article data-card="${card}"><strong data-part="title">${card}</strong><button type="button" data-move="next" aria-label="Next">x</button></article>`,
    )
    .join('') +
  '</div></section>';
const inHtml = `<div role="region" aria-label="Plan" data-fui="kanban"><div data-part="lanes">
  ${lane('a', ['1', '2', '3'])}${lane('b')}${lane('c')}</div>
  <span role="status" data-part="announcement"></span></div>
  <script>
    window.answers = [];
    document.addEventListener('fui:kanban-move', (event) => {
      event.preventDefault();
      const { card, to } = event.detail;
      answers.push(() => document.querySelector('[data-lane="' + to + '"] [data-part="cards"]')
        .append(document.querySelector('[data-card="' + card + '"]')));
    });
  </script>`;
const inReact = (onCardsChange) => `
  const [cards, setCards] = useState(['1', '2', '3'].map((id) => ({ id, title: id, lane: 'a' })));
  return <Kanban label="Plan" lanes={['a', 'b', 'c'].map((id) => ({ id, title: id }))} cards={cards}
    onCardsChange={${onCardsChange}} />;`;

/** Two cards, the second before the first is there. Both arrive, and both are said. */
async function movesTwo({ page, mode, expect }) {
  if (mode === 'HTML') await plain(page, inHtml);
  else
    await mount(
      { page },
      inReact(`async (next) => {
        await new Promise((resolve) => answers.push(resolve));
        setCards(next);
      }`),
      'window.answers = [];',
    );
  const card = (id, lane) => page.locator(`[data-lane="${lane}"] [data-card="${id}"]`);
  await page.evaluate(() => {
    window.spoken = [];
    const status = document.querySelector('[data-part="announcement"]');
    new MutationObserver(() => window.spoken.push(status.textContent)).observe(status, {
      childList: true,
    });
  });
  for (const id of ['1', '2']) await card(id, 'a').locator('[data-move="next"]').click();
  await expect(card('1', 'a'), 'the page has not answered').toHaveCount(1);
  for (const id of ['1', '2']) {
    await page.evaluate(() => window.answers.shift()());
    await expect(card(id, 'b')).toHaveCount(1);
  }
  await expect(page.locator('[data-lane="b"] [data-part="title"]')).toHaveText(['1', '2']);
  await expect(page.locator('[data-lane="a"] [data-part="title"]')).toHaveText(['3']);
  const spoken = await page.evaluate(() => window.spoken.join('\n'));
  for (const id of ['1', '2']) expect(spoken, 'both are said').toMatch(new RegExp('^' + id, 'm'));
}

/** What the page has refused, at once or later, is not in the list that it gets with the next move. */
async function forgetsWhatWasRefused({ page, mode, expect }) {
  if (mode === 'HTML') return;
  const full = `next.filter(({ lane }) => lane === 'b').length > 1`;
  const tell = `said.push(next.map(({ id, lane }) => id + lane).toSorted().join(' '))`;
  for (const answer of [
    `(next) => { ${tell}; if (!(${full})) setCards(next); }`,
    `async (next) => { ${tell}; await null; if (!(${full})) setCards(next); }`,
  ]) {
    await mount({ page }, inReact(answer));
    for (const id of ['1', '2']) {
      await page.locator(`[data-card="${id}"] [data-move="next"]`).click();
      await expect.poll(async () => (await said(page)).length).toBe(Number(id));
    }
    await expect(page.locator('[data-lane="b"] [data-card]')).toHaveCount(1);
    await page.locator('[data-card="1"] [data-move="next"]').click();
    await expect(page.locator('[data-lane="c"] [data-card]')).toHaveCount(1);
    expect(await said(page)).toEqual(['1b 2a 3a', '1b 2b 3a', '1c 2a 3a']);
  }
}

/** What the third move starts from, while the page still works on the ones before it. */
async function startsFromTheLast({ page, mode, expect }) {
  if (mode === 'HTML') return;
  const scene = (body) =>
    mount(
      { page },
      `const [cards, setCards] = useState(['1', '2', '3'].map((id) => ({ id, title: id, lane: 'a' })));
       window.setCards = (change) => setCards(change);
       return <Kanban label="Plan" lanes={['a', 'b', 'c'].map((id) => ({ id, title: id }))} cards={cards}
         onCardsChange={async (next) => { said.push(next.map(({ id, lane }) => id + lane).toSorted().join(' '));
           const yes = await new Promise((resolve) => answers.push(resolve)); ${body} }} />;`,
      'window.answers = [];',
    );
  const next = (id) => page.locator(`[data-card="${id}"] [data-move="next"]`).click();
  const answer = (at, yes) => page.evaluate(([at, yes]) => window.answers[at](yes), [at, yes]);
  const inLane = (lane) => page.locator(`[data-lane="${lane}"] [data-part="title"]`);
  const last = async () => (await said(page)).at(-1);

  // The first is there, and the second still on its way.
  await scene('if (yes) setCards(next);');
  await next('1');
  await next('2');
  await answer(0, true);
  await expect(inLane('b')).toHaveText(['1']);
  await next('3');
  expect(await last()).toBe('1b 2b 3b');
  await answer(1, true);
  await answer(2, true);
  await expect(inLane('b')).toHaveText(['1', '2', '3']);

  // One that fails is a no, and the page hears of its fault.
  await scene(`if (!yes) throw new Error('No server'); setCards(next);`);
  await page.evaluate(() => {
    window.faults = [];
    addEventListener('unhandledrejection', (event) => {
      event.preventDefault();
      window.faults.push(event.reason.message);
    });
  });
  await next('1');
  await answer(0, false);
  await expect.poll(() => page.evaluate(() => window.faults)).toEqual(['No server']);
  await next('2');
  expect(await last(), 'without the one that failed').toBe('1a 2b 3a');
  await answer(1, true);
  await expect(inLane('b')).toHaveText(['2']);

  // Somebody else has moved a card. What the page shows now wins.
  await scene('if (yes) setCards(next);');
  await next('1');
  await page.evaluate(() =>
    window.setCards((cards) =>
      cards.map((card) => (card.id === '3' ? { ...card, lane: 'c' } : card)),
    ),
  );
  await expect(inLane('c')).toHaveText(['3']);
  await next('2');
  expect(await last()).toBe('1a 2b 3c');
}

export const fixture = true;
export default {
  async kanban(tools) {
    await movesTwo(tools);
    await forgetsWhatWasRefused(tools);
    await startsFromTheLast(tools);
  },
};
