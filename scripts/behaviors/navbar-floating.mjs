import { runScene } from '../behavior-fixture.mjs';
import { isHarmless } from '../engine.mjs';
import { openForm } from './details.mjs';

/*
  The bar at the bottom of a phone that floats. The page is the scroller here, as on a phone. What is
  seen is one number in the styles: how far the bar has drawn itself together.
*/

const places = [
  ['#/today', 'circle-check', 'Today'],
  ['#/week', 'calendar', 'Week'],
  ['#/money', 'credit-card', 'Money'],
  ['#/notes', 'file-text', 'Notes'],
];
const rows = [
  ['note', 'Note'],
  ['event', 'Event'],
  ['task', 'Task'],
];
/** A page of forty lines and its bar. `words` takes the place of the names. */
const scene = ({
  dir = 'ltr',
  labels = 'current',
  words = places.map(([, , word]) => word),
  around = ['', ''],
} = {}) => ({
  html: `<form dir="${dir}"><p id="top">Top</p>${'<p style="block-size: 60px">A line</p>'.repeat(40)}
    ${around[0]}<nav data-fui="navbar" data-placement="bottom" data-appearance="floating" data-labels="${labels}" aria-label="Planner">
      <div data-part="links">${places
        .map(
          ([href, icon], at) =>
            `<a href="${href}"${at ? '' : ' aria-current="page"'}><span data-fui="icon" data-icon="${icon}" aria-hidden="true"></span><span data-part="label">${words[at]}</span></a>`,
        )
        .join('')}</div>
      <div data-part="actions"><div data-fui="dropdown" data-align="end">
        <button type="button" data-fui="button" data-icon-only popovertarget="new" aria-haspopup="menu" aria-label="New"><span data-fui="icon" data-icon="plus" aria-hidden="true"></span></button>
        <div id="new" popover data-part="panel" role="menu" aria-label="New">${rows
          .map(
            ([value, word]) =>
              `<button type="button" role="menuitem" data-value="${value}">${word}</button>`,
          )
          .join('')}</div>
      </div></div>
    </nav>${around[1]}</form>`,
  jsx: `const [at, setAt] = useState(0);
    const [labels, setLabels] = useState('${labels}');
    const [hasActions, setActions] = useState(true);
    const [isGone, setGone] = useState(false);
    const [words, setWords] = useState(${JSON.stringify(words)});
    Object.assign(window, { setAt, setLabels, setActions, setGone, setWords });
    return <form dir="${dir}"><p id="top">Top</p>
      {Array.from({ length: 40 }, (_, line) => <p key={line} style={{ blockSize: 60 }}>A line</p>)}
      {!isGone && <Forma.Navbar label="Planner" placement="bottom" appearance="floating" labels={labels}
        actions={hasActions && <Forma.Dropdown align="end" label={<Forma.Icon name="plus" />} menuLabel="New"
          triggerProps={{ iconOnly: true, 'aria-label': 'New' }}
          items={${JSON.stringify(rows.map(([value, label]) => ({ value, label })))}}
          onSelect={(value) => heard.push(value)} />}>
        {${JSON.stringify(places.map(([href, icon]) => [href, icon]))}.map(([href, icon], index) =>
          <a key={href} href={href} aria-current={index === at ? 'page' : undefined}
            onClick={(event) => {
              if (event.defaultPrevented) return;
              event.preventDefault();
              window.go(index);
            }}><Forma.Icon name={icon} /><span data-part="label">{words[index]}</span></a>)}
      </Forma.Navbar>}</form>;`,
});

const listen = () => {
  window.heard = [];
  window.nav = document.querySelector('[data-fui="navbar"]');
  window.links = nav.querySelector('[data-part="links"]');
  const isReact = Boolean(window.setAt);
  /** What a router does. */
  window.go = (at) => {
    if (isReact) window.setAt(at);
    else
      for (const [index, link] of Array.from(links.children).entries())
        if (index === at) link.setAttribute('aria-current', 'page');
        else link.removeAttribute('aria-current');
    scrollTo(0, 0);
  };
  if (!isReact) {
    links.addEventListener('click', (event) => {
      if (event.defaultPrevented) return;
      event.preventDefault();
      window.go(Array.from(links.children).indexOf(event.target.closest('a')));
    });
    nav.addEventListener('fui:dropdown-select', ({ detail }) => heard.push(detail.value));
  }
  window.shut = () => Number(getComputedStyle(nav).getPropertyValue('--_navbar-shut'));
  const frame = () => new Promise((done) => requestAnimationFrame(() => setTimeout(done)));
  /** Scrolls as a finger does, a little in every frame, and says how the bar was on the way. */
  window.swipe = async (by) => {
    const seen = [];
    const from = scrollY;
    for (let part = 1; part <= 10; part++) {
      scrollTo({ top: from + (by * part) / 10, behavior: 'instant' });
      await frame();
      seen.push(shut());
    }
    return seen;
  };
  /** Where the mark and the chosen link are, seen from the start of the links. */
  window.marked = () => {
    const mark = getComputedStyle(links, '::before');
    const link = links.querySelector('[aria-current]');
    return [mark.left, mark.width, link.offsetLeft, link.offsetWidth].map((one) =>
      Math.round(parseFloat(one)),
    );
  };
  window.boxOf = (node) => {
    const { left, right, top, bottom } = node.getBoundingClientRect();
    return [left, right, top, bottom].map(Math.round);
  };
};

async function open(tools, given, motion = 'no-preference') {
  const { page, expect } = tools;
  await page.setViewportSize({ width: 390, height: 700 });
  await page.emulateMedia({ reducedMotion: motion });
  await openForm(tools, scene(given), listen);
  const nav = page.locator('[data-fui="navbar"]');
  await expect(nav).toHaveAttribute('data-ready', '');
  return {
    nav,
    chosen: nav.locator('[aria-current="page"]'),
    shut: () => page.evaluate(() => shut()),
    /** The middle of something in the bar, which moves too much for a click by its name. */
    press: async (selector) => {
      const at = await nav.locator(selector).evaluate((node) => {
        const { x, y, width, height } = node.getBoundingClientRect();
        return [x + width / 2, y + height / 2];
      });
      await page.mouse.click(...at);
    },
  };
}

async function checkScroll(tools) {
  const { page, expect } = tools;
  const { nav, shut, press, chosen } = await open(tools);
  const names = ['Today', 'Week', 'Money', 'Notes'];
  for (const name of names) await expect(nav.getByRole('link', { name })).toHaveCount(1);

  // It follows the page, and is small once the page rests.
  await page.evaluate(() => swipe(20));
  const seen = await page.evaluate(() => swipe(200));
  expect(seen[0]).toBeLessThan(1);
  expect(seen.toSorted(), 'never back on the way').toEqual(seen);
  expect(seen.at(-1)).toBe(1);
  await expect(nav).toHaveAttribute('data-shut', '');
  const [small, whole] = await page.evaluate(() => [
    nav.querySelector('button').getBoundingClientRect().height,
    nav.querySelector('button').offsetHeight,
  ]);
  expect(small).toBeLessThan(whole);
  expect(small, 'for a finger').toBeGreaterThanOrEqual(44);

  // On the way up it is back, and a short way in between goes to the nearer end.
  await page.evaluate(() => swipe(-100));
  await expect.poll(shut).toBe(0);
  await page.evaluate(() => swipe(12));
  await expect.poll(shut).toBe(0);
  await page.evaluate(() => swipe(60));
  await expect.poll(shut).toBe(1);

  // A press on the small bar brings it back, and does nothing else.
  await expect(nav).toHaveAttribute('data-shut', '');
  const stood = await page.evaluate(() => scrollY);
  await press('[aria-current]');
  await expect.poll(shut).toBe(0);
  expect(await page.evaluate(() => scrollY)).toBe(stood);
  // The next one goes to the top of the page, and the router hears that it is dealt with.
  await press('[aria-current]');
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
  await expect(chosen).toHaveText('Today');

  // At the end of the page there is no room to be small.
  await page.evaluate(() => swipe(300));
  await expect.poll(shut).toBe(1);
  await page.evaluate(() => scrollTo({ top: 1e5, behavior: 'instant' }));
  await expect.poll(shut).toBe(0);

  // Another page begins with the whole bar.
  await page.evaluate(() => swipe(-700));
  await page.evaluate(() => swipe(200));
  await expect.poll(shut).toBe(1);
  await page.evaluate(() => go(2));
  await expect(chosen).toHaveText('Money');
  await expect.poll(shut).toBe(0);

  // The place that has the focus by key is never hidden.
  await page.locator('#outside').focus();
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Shift+Tab');
  await expect(nav.getByRole('link', { name: 'Notes' })).toBeFocused();
  // The button behind the bar stands at the end of the page, where there is no way to go.
  await page.evaluate(() => scrollTo({ top: 300, behavior: 'instant' }));
  await page.evaluate(() => swipe(200));
  expect(await shut(), 'with the focus in it').toBe(0);
  // It is always in view, so a key in it does not scroll the page.
  const before = await page.evaluate(() => scrollY);
  for (const key of ['Shift+Tab', 'Shift+Tab', 'Tab']) await page.keyboard.press(key);
  await expect(nav.getByRole('link', { name: 'Money' })).toBeFocused();
  expect(await page.evaluate(() => scrollY)).toBe(before);

  // A page that marks its places as they come by does not open it under the hand.
  await page.evaluate(() => document.activeElement.blur());
  await page.evaluate(() => swipe(200));
  await expect.poll(shut, 'without the focus it is small').toBe(1);
  const marked = await page.evaluate(async () => {
    const links = nav.querySelectorAll('a');
    const seen = await swipe(60);
    links[0].removeAttribute('aria-current');
    links[1].setAttribute('aria-current', 'page');
    return [...seen, ...(await swipe(60))];
  });
  expect(Math.min(...marked)).toBe(1);
}

async function checkPlaces(tools) {
  const { page, expect, mode } = tools;
  for (const dir of ['ltr', 'rtl']) {
    const { nav, chosen, press } = await open(tools, { dir });
    const fits = async () => {
      const [left, width, ...link] = await page.evaluate(() => marked());
      return [left, width].every((one, at) => Math.abs(one - link[at]) < 2);
    };
    expect(await fits()).toBe(true);
    // The mark is on its way after a press, and there at once with a key.
    await press('a:nth-child(3)');
    await expect(chosen).toHaveText('Money');
    expect(await nav.getAttribute('data-instant')).toBe(null);
    await expect.poll(fits).toBe(true);
    await nav.getByRole('link', { name: 'Week' }).press('Enter');
    await expect(chosen).toHaveText('Week');
    await expect(nav).toHaveAttribute('data-instant', '');
    expect(await fits()).toBe(true);
    expect(
      await page.evaluate(
        () =>
          links.getAnimations({ subtree: true }).filter((one) => one.playState === 'running')
            .length,
      ),
    ).toBe(0);
  }
  // Every place has room for a finger, and keeps its name when its word is not in view.
  const words = ['Übersicht', 'Überweisungen', 'Kreditkartenkonten', 'Kontoeinstellungen'];
  for (const labels of ['all', 'current', 'none']) {
    const { nav } = await open(tools, { words, labels });
    await page.setViewportSize({ width: 320, height: 600 });
    await page.evaluate(() => go(3));
    const found = await nav.getByRole('link').evaluateAll((all) =>
      all.map((link) => {
        const { width, height } = link.getBoundingClientRect();
        return [width >= 44 && height >= 44, link.scrollWidth <= link.clientWidth + 1];
      }),
    );
    expect(found, labels).toEqual(words.map(() => [true, true]));
    for (const name of words) await expect(nav.getByRole('link', { name })).toHaveCount(1);
  }
  // In another language the chosen word has the room that it needs.
  await open(tools);
  await page.evaluate((mode) => {
    const next = ['Heute Abend', 'Woche', 'Geld', 'Notizen'];
    if (mode === 'React') setWords(next);
    else
      for (const [at, link] of Array.from(links.children).entries())
        link.lastElementChild.firstChild.nodeValue = next[at];
  }, mode);
  const label = page.locator('[data-fui="navbar"] [aria-current] [data-part="label"]');
  await expect(label).toHaveText('Heute Abend');
  await expect
    .poll(() => label.evaluate((node) => node.scrollWidth - node.clientWidth))
    .toBeLessThan(2);
  // Alone and small it stands in the middle, and the page is no wider for it.
  await page.evaluate((mode) => {
    if (mode === 'React') setActions(false);
    else nav.querySelector('[data-part="actions"]').remove();
  }, mode);
  await expect(page.locator('[data-fui="navbar"] button')).toHaveCount(0);
  await page.evaluate(() => swipe(200));
  await expect.poll(() => page.evaluate(() => shut()), 'small and alone').toBe(1);
  expect(
    await page.evaluate(() => {
      const { scrollWidth, clientWidth } = document.documentElement;
      return scrollWidth - clientWidth;
    }),
  ).toBe(0);

  if (mode !== 'React') {
    // In a box that is fixed to the window it follows the page behind that.
    const around = ['<div style="position: fixed; inset: auto 0 0">', '</div>'];
    const { shut } = await open(tools, { around });
    await page.evaluate(() => swipe(200));
    await expect.poll(shut, 'small in a fixed box').toBe(1);
    // A place further down in the page is not its top.
    await page.evaluate(() => {
      document.querySelectorAll('p')[30].id = 'below';
      nav.querySelector('a').setAttribute('href', '#below');
    });
    await page.locator('[data-fui="navbar"] [aria-current]').evaluate((link) => link.click());
    await expect.poll(shut, 'the first press brings the bar back').toBe(0);
    const isLeft = await page.evaluate(() => {
      const link = nav.querySelector('a');
      let isLeft = false;
      link.addEventListener('click', (event) => (isLeft = !event.defaultPrevented), { once: true });
      link.click();
      return isLeft;
    });
    expect(isLeft, 'the browser goes there').toBe(true);
    return;
  }
  // The words and the main action are up to the page at any time.
  await open(tools);
  await page.setViewportSize({ width: 390, height: 700 });
  const wide = () => page.evaluate(() => links.offsetWidth);
  const before = await wide();
  await page.evaluate(() => (setLabels('current'), setActions(false)));
  await expect.poll(wide).toBeGreaterThan(before);
  await expect
    .poll(() => page.evaluate(() => marked().slice(0, 2).join() === marked().slice(2).join()))
    .toBe(true);
}

async function checkMenu(tools) {
  const { page, expect } = tools;
  for (const dir of ['ltr', 'rtl']) {
    const { nav, shut, press } = await open(tools, { dir });
    const button = nav.getByRole('button', { name: 'New' });
    const menu = nav.getByRole('menu');
    await page.evaluate(() => swipe(200));
    await expect.poll(shut).toBe(1);
    // The second press of a hurried finger means the button, not the row that lies over it now.
    await page.evaluate(() => {
      const press = (node) =>
        node.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 }));
      press(nav.querySelector('button[aria-haspopup]'));
      press(nav.querySelector('[role="menuitem"]:last-of-type'));
    });
    await expect.poll(shut, 'the whole bar comes with it').toBe(0);
    await expect(menu).not.toHaveAttribute('data-moving');
    await expect(menu).toBeVisible();
    // It covers its button, from the same corner.
    const [own, other] = await page.evaluate(() => [
      boxOf(nav.querySelector('[popover]')),
      boxOf(nav.querySelector('[data-part="actions"] button')),
    ]);
    const end = dir === 'rtl' ? 0 : 1;
    expect([own[end], own[3]]).toEqual([other[end], other[3]]);
    expect(own[2]).toBeLessThan(other[2]);
    // The page scrolls, and it stays where it is.
    await page.evaluate(() => swipe(100));
    expect(await page.evaluate(() => boxOf(nav.querySelector('[popover]')))).toEqual(own);
    expect(await shut()).toBe(0);
    await menu.getByRole('menuitem', { name: 'Event' }).click();
    await expect(menu).toBeHidden();
    expect(await page.evaluate(() => heard)).toEqual(['event']);

    // With a key it is there at once, and Escape goes back to the button.
    await button.press('Enter');
    await expect(menu.getByRole('menuitem', { name: 'Note' })).toBeFocused();
    expect(await menu.getAttribute('data-moving')).toBe(null);
    await page.keyboard.press('Escape');
    await expect(menu).toBeHidden();
    await expect(button).toBeFocused();
  }
}

async function checkQuiet(tools) {
  const { page, expect, mode } = tools;
  // With less motion it stays as it is, and the menu only fades.
  const { nav, shut, press } = await open(tools, {}, 'reduce');
  await page.evaluate(() => swipe(200));
  expect(await shut()).toBe(0);
  await press('button[aria-haspopup]');
  await expect(nav.getByRole('menu')).toBeVisible();
  expect(await nav.getByRole('menu').getAttribute('data-moving')).toBe(null);
  await page.keyboard.press('Escape');
  await press('[aria-current]');
  expect(await page.evaluate(() => scrollY), 'at once').toBe(0);

  // What gets the focus comes up to above the bar, and the page has that back in the end.
  const padding = () => page.evaluate(() => document.documentElement.style.scrollPaddingBottom);
  expect(parseFloat(await padding())).toBeGreaterThan(56);
  await page.evaluate(() => (window.setGone ? setGone(true) : nav.remove()));
  await expect.poll(padding).toBe('');

  if (mode !== 'React') return;
  const problems = [];
  const note = (message) =>
    ['error', 'warning'].includes(message.type()) && !isHarmless(message.text())
      ? problems.push(message.text())
      : undefined;
  page.on('console', note);
  await runScene(
    page,
    'Server',
    `import { createElement as h, StrictMode } from 'react';
     import { hydrateRoot } from 'react-dom/client';
     import { renderToString } from 'react-dom/server.browser';
     import { Icon, Navbar } from 'formafui/react';
     const link = (name, at) => h('a', { key: name, href: '#' + name, 'aria-current': at ? undefined : 'page' },
       h(Icon, { name: 'house' }), h('span', { 'data-part': 'label' }, name));
     const view = () => h(StrictMode, null, h(Navbar, { label: 'Main', placement: 'bottom',
       appearance: 'floating', labels: 'current' }, ['Today', 'Week', 'Money', 'Notes', 'Files'].map(link)));
     document.body.innerHTML = '<div id="server">' + renderToString(view()) + '</div>';
     const box = () => document.querySelector('#server [data-part="links"] > a').getBoundingClientRect();
     window.first = box().toJSON();
     const word = document.querySelector('#server [aria-current] [data-part="label"]');
     const range = new Range();
     range.selectNodeContents(word);
     window.cut = range.getBoundingClientRect().width - word.getBoundingClientRect().width;
     window.box = box;
     hydrateRoot(document.querySelector('#server'), view());`,
  );
  await expect(page.locator('#server nav')).toHaveAttribute('data-ready', '');
  const [first, now] = await page.evaluate(() => [window.first, window.box().toJSON()]);
  // A hair too little room would end it in dots.
  expect(await page.evaluate(() => cut), 'the word is whole at once').toBeLessThanOrEqual(0.01);
  for (const side of ['left', 'width', 'top', 'height'])
    expect(Math.abs(first[side] - now[side]), side + ' without the script').toBeLessThan(2);
  expect(problems).toEqual([]);
  page.off('console', note);
}

export default {
  async navbar(tools) {
    const size = tools.page.viewportSize();
    await checkScroll(tools);
    await checkPlaces(tools);
    await checkMenu(tools);
    await checkQuiet(tools);
    if (size) await tools.page.setViewportSize(size);
  },
};
