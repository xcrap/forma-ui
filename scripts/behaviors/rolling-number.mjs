/*
  The digits on their way. The text is the next one from the start, whatever is drawn over it, and at
  rest nothing is left of what was drawn. The page writes down what the library starts, so a busy
  machine cannot miss it.
*/

import { inChromium } from '../engine.mjs';
import { only } from '../catalog-browser.mjs';
import { runScene } from '../behavior-fixture.mjs';
import { mount } from './react.mjs';
import { plain } from './standards.mjs';

/** Writes down each movement, and whether an element ever had a stage. */
const record = (page) =>
  page.addInitScript(() => {
    window.moves = [];
    window.stages = 0;
    const { animate } = Element.prototype;
    Element.prototype.animate = function (frames, options) {
      // Without a time it only stands where it belongs.
      if (options.duration) window.moves.push(JSON.stringify(frames));
      return animate.call(this, frames, options);
    };
    new MutationObserver((records) => {
      for (const { addedNodes } of records)
        for (const node of addedNodes) if (node.dataset?.part === 'roll') window.stages++;
    }).observe(document, { childList: true, subtree: true });
  });
const moved = (page) =>
  page.evaluate(() => ({ stages: window.stages, moves: window.moves.splice(0) }));

/** At rest: only the text of the page, and nothing that runs. */
async function atRest(page, expect, selector = '[data-fui^="rolling"]') {
  await expect(page.locator('[data-part="roll"], [data-rolling]')).toHaveCount(0);
  expect(
    await page
      .locator(selector)
      .evaluateAll((all) =>
        all.every((one) => !one.firstElementChild && !one.getAnimations({ subtree: true }).length),
      ),
  ).toBe(true);
}
/** Lets what has changed reach the script, and stops it on its way. */
const stopAt = (page, time) =>
  page.evaluate(async (at) => {
    await new Promise((next) => setTimeout(next));
    for (const one of document.getAnimations()) {
      one.pause();
      // Not over, or the script would clear up.
      one.currentTime = Math.min(at, one.effect.getComputedTiming().endTime - 0.01);
    }
  }, time);
const goOn = (page) =>
  page.evaluate(() => {
    for (const one of document.getAnimations()) if (one.playState === 'paused') one.play();
  });

const euro = (value, text, more = '') =>
  `<data data-fui="rolling-number" data-currency="EUR" value="${value}" ${more}>${text}</data>`;

const checks = {
  'the next text is there at once, and only once': async ({ page, expect }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await plain(page, `<p>You have ${euro(986.5, '€986.50')} left.</p>`);
    const number = page.locator('data');
    await number.evaluate((node) => (node.value = 1023.7));
    await stopAt(page, 80);
    const seen = await page.locator('p').evaluate((node) => {
      getSelection().selectAllChildren(node);
      const range = document.createRange();
      range.selectNodeContents(node.querySelector('data').firstChild);
      return {
        text: node.textContent,
        // On the way a line can end after the number, no more.
        copied: String(getSelection()).trim().replace(/\s+/g, ' '),
        found: range.toString(),
        hidden: node.querySelector('[data-part="roll"]').ariaHidden,
        ink: getComputedStyle(node.querySelector('data')).webkitTextFillColor,
        faces: Array.from(node.querySelectorAll('[data-text]'), (face) => face.dataset.text),
      };
    });
    expect(seen).toMatchObject({
      text: 'You have €1,023.70 left.',
      copied: 'You have €1,023.70 left.',
      found: '€1,023.70',
      hidden: 'true',
      ink: 'rgba(0, 0, 0, 0)',
    });
    expect(seen.faces).toEqual(expect.arrayContaining(['9', '8', '6', '0', '2', '3', '5', '7']));
    await expect(page.getByText('You have €1,023.70 left.')).toBeVisible();
    await goOn(page);
    await atRest(page, expect);
    await expect(number).toHaveText('€1,023.70');
    expect((await moved(page)).moves.join()).toContain('translateY');
    const copied = await page.locator('p').evaluate((node) => {
      getSelection().selectAllChildren(node);
      return String(getSelection()).trim();
    });
    expect(copied).toBe('You have €1,023.70 left.');
  },

  'it writes a value in the language of the page': async ({ page, expect }) => {
    const kinds = [
      ['en', 'data-currency="EUR"', '€1,234.50'],
      ['pt-PT', 'data-currency="EUR"', '1234,50 €'],
      ['de', 'data-currency="EUR" data-digits="0"', '1.235 €'],
      ['en', 'data-style="percent"', '123,450%'],
      ['en', 'data-unit="kilogram"', '1,234.5 kg'],
      ['en', 'data-notation="compact"', '1.2K'],
      ['en', 'data-sign="always" data-digits="2"', '+1,234.50'],
      ['ar-EG', 'data-digits="1"', '١٬٢٣٤٫٥'],
      ['en', 'data-locale="pt_BR"', '1.234,5'],
      ['en', `data-format='{"maximumFractionDigits":0}'`, '1,235'],
      ['en', '', '1,234.5'],
    ];
    await plain(
      page,
      kinds
        .map(([lang, look]) => `<p lang="${lang}"><data data-fui="rolling-number" ${look}></data>`)
        .join(''),
    );
    const numbers = page.locator('data');
    const texts = () =>
      numbers.evaluateAll((all) => all.map((one) => one.textContent.replace(/\s/g, ' ')));
    await numbers.evaluateAll((all) => all.forEach((one) => (one.value = 1234.5)));
    const right = kinds.map(([, , text]) => text);
    await expect.poll(texts).toEqual(right);
    // A minus is as wide as a digit.
    await numbers.first().evaluate((node) => (node.value = -3));
    await expect(numbers.first()).toHaveText('\u2212€3.00');
    // What says how it is written can change by itself, and that is no movement.
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await atRest(page, expect);
    await moved(page);
    await numbers.first().evaluate((node) => (node.dataset.currency = 'USD'));
    await expect(numbers.first()).toHaveText('\u2212$3.00');
    expect((await moved(page)).moves).toEqual([]);
  },

  'a value that came before the script counts, and a text of the page stays': async ({
    page,
    expect,
  }) => {
    await plain(
      page,
      euro(1023.7, '€986.50') +
        '<data data-fui="rolling-number" value="0">Free</data>' +
        '<time data-fui="rolling-number">9:59</time>' +
        // Only a data element has a value, so this one keeps its text.
        '<span data-fui="rolling-number" data-currency="EUR" value="5">€4.00</span>',
    );
    const texts = ['€1,023.70', 'Free', '9:59', '€4.00'];
    await expect(page.locator('[data-fui]:not(html)')).toHaveText(texts);
    await page.locator('time').evaluate((node) => (node.textContent = '10:00'));
    await atRest(page, expect);
    await expect(page.locator('time')).toHaveText('10:00');
    expect((await moved(page)).stages).toBe(1);
  },

  'up when it grows, down when it falls, or as it is told': async ({ page, expect }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    const way = async (html, change) => {
      await plain(page, html);
      await page.locator('[data-fui^="rolling"]').evaluate(change);
      await stopAt(page, 1);
      const turn = (await moved(page)).moves.find((one) => one.includes('translateY'));
      return Math.sign(JSON.parse(turn)[1].transform.match(/-?[\d.]+/)[0]);
    };
    const grow = (node) => (node.value = 7);
    const fall = (node) => (node.value = 3);
    const five = (more = '') => `<data data-fui="rolling-number" value="5" ${more}>5</data>`;
    expect(await way(five(), grow)).toBe(-1);
    expect(await way(five(), fall)).toBe(1);
    expect(await way(five('data-direction="down"'), grow)).toBe(1);
    expect(await way(five('data-direction="up"'), fall)).toBe(-1);
    const time = '<time data-fui="rolling-number">9:59</time>';
    expect(await way(time, (node) => (node.textContent = '10:00'))).toBe(-1);
    expect(await way(time, (node) => (node.textContent = '9:12'))).toBe(1);
    // The digits of other scripts count as well.
    const own = '<time data-fui="rolling-number" data-locale="ar-EG">٩:٥٩</time>';
    expect(await way(own, (node) => (node.textContent = '٩:١٢'))).toBe(1);
    const line = '<span data-fui="rolling-text">Draft</span>';
    expect(await way(line, (node) => (node.textContent = 'Live'))).toBe(-1);
  },

  'a key, less motion, own colors and a place out of view': async ({ page, expect }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    const scene =
      `<button type="button" data-fui="button">Add</button> ${euro(5, '€5.00')} ` +
      '<span data-fui="rolling-text">Five</span>' +
      '<script>document.querySelector("button").onclick = () => {' +
      'document.querySelector("data").value = 7;' +
      'document.querySelector("span").textContent = "Seven"; }</script>';
    const press = async (act) => {
      await plain(page, scene);
      await act(page.getByRole('button'));
      await expect(page.locator('data')).toHaveText('€7.00');
      await expect(page.locator('[data-fui="rolling-text"]')).toHaveText('Seven');
      await atRest(page, expect);
      const { stages, moves } = await moved(page);
      return { stages, moves: moves.some((one) => one.includes('translate')) };
    };
    const still = { stages: 0, moves: false };
    expect(await press((button) => button.click())).toEqual({ stages: 2, moves: true });
    expect(await press((button) => button.press('Enter')), 'a key').toEqual(still);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    expect(await press((button) => button.click()), 'less motion').toEqual({ ...still, stages: 2 });
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    const away = (button) =>
      button.evaluate((node) => {
        document.body.style.marginBlockStart = '3000px';
        node.click();
      });
    expect((await press(away)).moves, 'out of view').toBe(false);
    if (!inChromium) return;
    await page.emulateMedia({ forcedColors: 'active' });
    expect(await press((button) => button.click()), 'own colors').toEqual(still);
    await page.emulateMedia({ forcedColors: 'none' });
  },

  'it turns round half way, and many changes are one move': async ({ page, expect }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await plain(page, '<data data-fui="rolling-number" data-size="lg" value="5">5</data>');
    const number = page.locator('data');
    const set = (value) => number.evaluate((node, next) => (node.value = next), value);
    const topOf = (text) =>
      number.evaluate((node, wanted) => {
        const faces = [...node.querySelectorAll('[data-text]')];
        return faces.find((one) => one.dataset.text === wanted).getBoundingClientRect().y;
      }, text);
    await set(6);
    await stopAt(page, 120);
    const before = await topOf('5');
    await set(5);
    await stopAt(page, 0);
    expect(Math.abs((await topOf('5')) - before), 'where it was').toBeLessThan(1.5);
    const count = await number.evaluate(async (node) => {
      for (let value = 6; value < 30; value++) {
        node.value = value;
        await new Promise((next) => setTimeout(next));
      }
      return node.querySelectorAll('[data-text]').length;
    });
    expect(count, 'three faces for each of two digits').toBeLessThanOrEqual(6);
    await goOn(page);
    await atRest(page, expect);
    await expect(number).toHaveText('29');
  },

  'the digits arrive where the text stands, in both directions': async ({ page, expect }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    for (const [lang, dir] of [
      ['en', 'ltr'],
      ['pt', 'rtl'],
      ['ar-EG', 'rtl'],
    ]) {
      const numbers = euro(986.5, '', 'data-size="lg"') + euro(8, '', 'data-size="sm"');
      await plain(page, `<div lang="${lang}" dir="${dir}">${numbers}</div>`);
      await expect(page.locator('data').last()).not.toBeEmpty();
      await page.evaluate(() => document.fonts.ready);
      await page
        .locator('data')
        .evaluateAll((all) => all.forEach((node, i) => (node.value = i ? 12 : 1023.7)));
      await stopAt(page, 5000);
      const far = await page.locator('data').evaluateAll((all) =>
        all.flatMap((node) => {
          const text = node.firstChild;
          return [...node.querySelectorAll('[data-at="i"]')].map((column) => {
            const face = [...column.querySelectorAll('[data-text]')].find((one) => {
              const { y, height } = one.getBoundingClientRect();
              const middle = y + height / 2;
              const box = node.getBoundingClientRect();
              return one.dataset.text && middle > box.y && middle < box.bottom;
            });
            const spots = [...text.data].flatMap((letter, at) => {
              if (letter !== face.dataset.text) return [];
              const range = document.createRange();
              range.setStart(text, at);
              range.setEnd(text, at + 1);
              return range.getBoundingClientRect().x - face.getBoundingClientRect().x;
            });
            return Math.min(...spots.map(Math.abs));
          });
        }),
      );
      expect(far.length).toBeGreaterThan(4);
      // Safari tells the place of a letter in whole pixels.
      expect(Math.max(...far), lang + ' ' + dir).toBeLessThan(1.1);
    }
  },

  'a page that rewrites, saves or splits it': async ({ page, expect }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await plain(page, `<div id="a">${euro(5, '€5.00')}</div><div id="b"></div>`);
    await page.locator('#a data').evaluate((node) => (node.value = 7));
    await stopAt(page, 60);
    // Saved half way and shown again.
    await page.evaluate(() => {
      document.querySelector('#b').innerHTML = document.querySelector('#a').innerHTML;
    });
    await expect(page.locator('#b data')).toHaveText('€7.00');
    await expect(page.locator('#b [data-part], #b [data-rolling]')).toHaveCount(0);
    // Everything in it is replaced on the way.
    await page.locator('#a data').evaluate((node) => (node.textContent = '€8.00'));
    await stopAt(page, 60);
    await expect(page.locator('#a [data-part="roll"]')).toHaveCount(1);
    await goOn(page);
    await atRest(page, expect);
    await expect(page.locator('#a data')).toHaveText('€8.00');
    // As some servers write it: a comment, and a text in two pieces.
    await page.locator('#a data').evaluate((node) => {
      node.replaceChildren('€', document.createComment(' '), '9.00');
    });
    await atRest(page, expect);
    await expect(page.locator('#a data')).toHaveText('€9.00');
    // An element inside is not ours to change.
    await page.locator('#a data').evaluate((node) => (node.innerHTML = '€<b>10.00</b>'));
    await stopAt(page, 60);
    await expect(page.locator('#a [data-part="roll"]')).toHaveCount(0);
    await expect(page.locator('#a data')).toHaveText('€10.00');
  },

  'a value that came early, none at all, and words with a hyphen': async ({ page, expect }) => {
    await plain(
      page,
      '<data data-fui="rolling-number" value="25">24</data>' +
        '<data data-fui="rolling-number" value="0.93">93%</data>' +
        '<data data-fui="rolling-number" data-currency="EUR" value="">–</data>' +
        '<span data-fui="rolling-number" data-currency="EUR" value="5">€5.00</span>' +
        `<data data-fui="rolling-number" data-locale="de" data-currency="USD" value="5"
          data-format='{"currencyDisplay":"name"}'></data>`,
    );
    const numbers = page.locator('[data-fui]:not(html)');
    const hyphen = '5,00 US-Dollar';
    await expect(numbers).toHaveText(['25', '93%', '–', '€5.00', hyphen]);
    await numbers.nth(0).evaluate((node) => (node.value = ''));
    await numbers.nth(4).evaluate((node) => (node.value = -5));
    await expect(numbers).toHaveText(['', '93%', '–', '€5.00', '\u2212' + hyphen]);
  },

  'the same text again, and a copy on the way': async ({ page, expect }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await plain(
      page,
      `<p>${euro(5, '€5.00', 'data-emphasis="whole"')}</p>` +
        '<p><span data-fui="rolling-text">\n Two\n words </span></p>',
    );
    const number = page.locator('data');
    await number.evaluate((node) => (node.value = 7));
    await stopAt(page, 60);
    // As a page does that writes its text more often than it changes.
    await number.evaluate((node) => (node.textContent = '€7.00'));
    await stopAt(page, 60);
    await expect(number.locator('[data-part="roll"]')).toHaveCount(1);
    await goOn(page);
    await atRest(page, expect);
    if (await page.evaluate(() => Boolean(CSS.highlights)))
      await expect
        .poll(() => page.evaluate(() => [...CSS.highlights.get('fui-quiet')].join('')))
        .toBe('€.00');
    await moved(page);
    await page.locator('span').evaluate((node) => (node.textContent = 'Two words'));
    await stopAt(page, 60);
    expect((await moved(page)).moves).toEqual([]);
    // Somebody copies a number on its way, and it is not without ink where it is pasted.
    await number.evaluate((node) => (node.value = 9));
    await stopAt(page, 60);
    const ink = () => number.evaluate((node) => getComputedStyle(node).webkitTextFillColor);
    expect(await ink()).toBe('rgba(0, 0, 0, 0)');
    await number.evaluate((node) => node.dispatchEvent(new Event('copy', { bubbles: true })));
    expect(await ink()).not.toBe('rgba(0, 0, 0, 0)');
    await expect(number).toHaveText('€9.00');
  },

  'what is around it does not scroll, and a line that never rests stays small': async ({
    page,
    expect,
  }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await plain(
      page,
      `<div style="overflow: auto; inline-size: max-content">${euro(5, '€5.00', 'data-size="lg"')}` +
        '</div><span data-fui="rolling-text">Line 0</span>',
    );
    await page.locator('data').evaluate((node) => (node.value = 7));
    await stopAt(page, 60);
    expect(
      await page
        .locator('div')
        .evaluate((node) => [
          node.querySelectorAll('[data-part="roll"]').length,
          node.scrollHeight - node.clientHeight,
          node.scrollWidth - node.clientWidth,
        ]),
    ).toEqual([1, 0, 0]);
    await goOn(page);
    const most = await page.locator('span[data-fui]').evaluate(async (node) => {
      let count = 0;
      for (let at = 1; at < 30; at++) {
        node.textContent = 'Line ' + at;
        await new Promise((next) => setTimeout(next));
        count = Math.max(count, node.querySelectorAll('[data-at]').length);
        // Time goes by here, however busy the machine is.
        for (const one of node.getAnimations({ subtree: true })) one.currentTime += 100;
      }
      return count;
    });
    expect(most).toBeLessThan(10);
    await atRest(page, expect);
  },

  'the quiet part, and nothing left behind': async ({ page, expect }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await plain(page, euro(986.5, '€986.50', 'data-emphasis="whole"'));
    const quiet = () =>
      page.evaluate(() =>
        globalThis.CSS.highlights
          ? [...(CSS.highlights.get('fui-quiet') ?? [])].map((range) => range.toString()).join(' ')
          : '€ . 50',
      );
    await expect.poll(quiet).toMatch(/^€ \. (50|5 0)$/);
    const number = page.locator('data');
    await number.evaluate((node) => (node.dataset.emphasis = 'none'));
    if (await page.evaluate(() => Boolean(CSS.highlights))) await expect.poll(quiet).toBe('');
    await number.evaluate((node) => (node.dataset.emphasis = 'whole'));
    await expect.poll(quiet).toMatch(/^€ \. (50|5 0)$/);
    // Chromium paints every highlight like selected text where the system has its own colors.
    if (inChromium) {
      await page.emulateMedia({ forcedColors: 'active' });
      await expect.poll(quiet).toBe('');
      await page.emulateMedia({ forcedColors: 'none' });
      await expect.poll(quiet).toMatch(/^€ \. (50|5 0)$/);
    }
    // The component leaves half way.
    await page.evaluate(async () => {
      const { enhance } = await import('/forma/src/index.js');
      document.querySelector('data').value = 1023.7;
      await new Promise((next) => setTimeout(next, 40));
      window.kept = document.querySelector('data');
      window.kept.remove();
      await new Promise((next) => setTimeout(next, 40));
      return enhance;
    });
    expect(
      await page.evaluate(() => [
        window.kept.outerHTML.includes('roll"'),
        window.kept.textContent,
        CSS.highlights?.get('fui-quiet').size ?? 0,
      ]),
    ).toEqual([false, '€1,023.70', 0]);
  },
};

const inReact = {
  'a value rolls with a mouse, and not with a key': async (tools) => {
    const { page, expect } = tools;
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.reload();
    await mount(
      tools,
      `const [value, setValue] = useState(986.5);
       const ref = (node) => { window.node = node; };
       return <>
         <button type="button" onClick={() => setValue(value + 37.2)}>Pay</button>
         <RollingNumber ref={ref} className="own" id="balance" data-more="1" value={value}
           format={{ style: 'currency', currency: 'EUR', minimumFractionDigits: 2, maximumFractionDigits: 2 }} />
         <RollingText>{value} in {'all'}{value > 1000 && ', at last'}</RollingText>
       </>;`,
    );
    const number = page.locator('#balance');
    const line = page.locator('[data-fui="rolling-text"]');
    await expect(number).toHaveText('€986.50');
    await expect(line).toHaveText('986.5 in all');
    expect(
      await number.evaluate((node) => [
        node === window.node,
        node.localName,
        node.className,
        node.value,
        { ...node.dataset },
      ]),
    ).toEqual([
      true,
      'data',
      'own',
      '986.5',
      expect.objectContaining({ currency: 'EUR', digits: '2', locale: 'en', more: '1' }),
    ]);
    // The code of the component comes with the first one, and it starts with the text there is.
    await page.waitForLoadState('networkidle');
    expect((await moved(page)).stages).toBe(0);
    await page.getByRole('button').click();
    await expect(number).toHaveText('€1,023.70');
    await expect(line).toHaveText('1023.7 in all, at last');
    await atRest(page, expect);
    expect((await moved(page)).stages).toBe(2);
    await page.getByRole('button').press('Enter');
    await expect(number).toHaveText('€1,060.90');
    await atRest(page, expect);
    expect((await moved(page)).stages, 'a key').toBe(2);
  },

  'the server writes the language of the words, and the page has the last one': async (tools) => {
    const { page, expect } = tools;
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.reload();
    await runScene(
      page,
      'React',
      `import { renderToString } from 'react-dom/server.browser';
       import { hydrateRoot } from 'react-dom/client';
       import { RollingNumber, RollingText, Words } from 'formafui/react';
       const euro = { style: 'currency', currency: 'EUR' };
       const Scene = () => <>
         <Words lang="pt-PT"><RollingNumber value={12345.5} format={euro} /></Words>
         <RollingNumber value={12345.5} format={euro} />
         <RollingNumber value={12345.5} format={euro} locale="de" />
         <RollingNumber dateTime="09:59">09:59</RollingNumber>
         <RollingText>Open</RollingText>
       </>;
       const host = document.createElement('div');
       host.innerHTML = renderToString(<Scene />);
       document.body.replaceChildren(host);
       window.said = [];
       console.error = (...words) => window.said.push(words.join(' '));
       window.start = (lang) => {
         document.documentElement.lang = lang;
         window.root = hydrateRoot(host, <Scene />, {
           onRecoverableError: (fault) => window.said.push(String(fault)),
         });
       };`,
    );
    const texts = () =>
      page
        .locator('[data-fui^="rolling"]')
        .evaluateAll((all) => all.map((one) => one.textContent.replace(/\s/g, ' ')));
    const own = ['12.345,50 €', '09:59', 'Open'];
    expect(await texts()).toEqual(['12 345,50 €', '€12,345.50', ...own]);
    await page.evaluate(() => window.start('fr'));
    await expect.poll(texts).toEqual(['12 345,50 €', '12 345,50 €', ...own]);
    await page.waitForLoadState('networkidle');
    await atRest(page, expect);
    expect(await page.evaluate(() => [window.said, window.stages])).toEqual([[], 0]);
    await page.evaluate(() => window.root.unmount());
    expect(await page.evaluate(() => window.said)).toEqual([]);
  },
};

export const fixture = true;

const all = (mode, cases) =>
  only(mode, async (tools) => {
    await record(tools.page);
    for (const [name, run] of Object.entries(cases))
      await run(tools).catch((error) => {
        throw new Error(name + ': ' + error.message);
      });
  });
export default {
  'rolling-number': Object.assign(
    (tools) => (tools.mode === 'HTML' ? all('HTML', checks) : all('React', inReact))(tools),
    { modes: ['HTML', 'React'] },
  ),
};
