import { only } from '../catalog-browser.mjs';
import { inChromium } from '../engine.mjs';
import { mount } from './react.mjs';
import { plain, silent } from './standards.mjs';

const button = (id, text = id) =>
  `<button type="button" data-fui="button" data-appearance="soft" id="${id}">${text}</button>`;
const activity = (id, label, { rest = '', value = '', note = 'About ' + id, actions = '' } = {}) =>
  `<div data-part="activity" id="${id}" popover ${rest}>` +
  `<button type="button" data-part="pill" popovertarget="${id}">` +
  `<span data-part="leading" aria-hidden="true"><span data-fui="avatar">${id[0]}</span></span>` +
  `<span data-part="label">${label}</span><span data-part="value" aria-hidden="true">${value}</span>` +
  `</button><div data-part="panel">` +
  `<span data-part="leading" aria-hidden="true"><span data-fui="avatar">${id[0]}</span></span>` +
  `<strong data-part="label">${label}</strong><span data-part="note">${note}</span>` +
  `<div data-part="actions">${actions || button(id + '-do', 'Do') + button(id + '-end', 'End')}</div></div></div>`;
const live = (inside, more = 'data-placement="top"') =>
  `<section data-fui="live-activity" id="live" aria-label="Going on" ${more}>${inside}</section>`;
const three =
  activity('upload', 'Adding 18 photos', { value: '64%' }) +
  activity('call', 'Inês Moura', { rest: 'hidden' }) +
  activity('pause', 'Break', { rest: 'hidden' }) +
  activity('saved', 'Saved', { rest: 'data-rest' });
const around = (inside) =>
  `<button type="button" data-fui="button" id="before">Before</button>${inside}` +
  `<p style="margin-block:8rem 0">The page</p><button type="button" data-fui="button" id="after">After</button>`;

/** Writes down what is said and told. Less motion, unless the check is about that. */
async function open(page, html, { motion = 'reduce', ...options } = {}) {
  await page.emulateMedia({ reducedMotion: motion });
  await plain(page, html, options);
  await page.locator('#live[data-ready]').waitFor({ state: 'attached' });
  await page.evaluate(() => {
    window.heard = [];
    window.told = [];
    Element.prototype.ariaNotify = (words) => window.heard.push(words);
    document.addEventListener('fui:open-change', ({ target, detail }) =>
      window.told.push([target.id, detail.open, detail.reason, detail.target?.id].join(' ')),
    );
    window.$ = (id) => document.getElementById(id);
    window.pill = (id) => window.$(id).querySelector('[data-part="pill"]');
    /** Shows these and hides the others, all in one go. */
    window.on = (...ids) => {
      for (const one of document.querySelectorAll('[data-part="activity"]:not([data-rest])'))
        one.hidden = !ids.includes(one.id);
    };
    /** All that moves in there. */
    window.moves = () =>
      document.getAnimations().filter(({ effect }) => effect.target.closest('#live')).length;
    window.box = (id) => {
      const { left, top, width, height } = window.$(id).getBoundingClientRect();
      return { left, top, width, height };
    };
  });
}
const still = (page, expect) => expect.poll(() => page.evaluate(() => window.moves())).toBe(0);
/** Who speaks, who stands beside, and which is open. */
const stage = (page) =>
  page.evaluate(async () => {
    while (window.moves?.()) await new Promise((done) => setTimeout(done, 20));
    const seen = (one) =>
      one.dataset.leaving === undefined &&
      one.checkVisibility({ visibilityProperty: true, opacityProperty: true });
    const all = [...document.querySelectorAll('[data-part="activity"]')].filter(seen);
    const named = (role) => all.find((one) => one.dataset.role === role)?.id;
    const open = all.find((one) => one.matches(':popover-open'))?.id;
    return [named('main'), named('side'), open].join(' ').trim();
  });
const on = (page, ...ids) => page.evaluate((ids) => window.on(...ids), ids);
/** What the page was told last. The browser says it a moment later. */
const told = (page, expect, line) =>
  expect.poll(() => page.evaluate(() => window.told.at(-1))).toBe(line);
const heard = (page) => page.evaluate(() => window.heard.splice(0));
const press = (page, id) => page.locator(`#${id} > [data-part="pill"]`).click();
const focused = (page) =>
  page.evaluate(() => {
    const { activeElement: node } = document;
    return node.dataset.part === 'pill' ? 'pill of ' + node.parentElement.id : node.id;
  });

const checks = {
  'the newest one speaks, and the one before it stands beside it': async ({ page, expect }) => {
    await open(page, around(live(three)));
    expect(await stage(page)).toBe('upload');
    await on(page, 'upload', 'call');
    expect(await stage(page)).toBe('call upload');
    const [main, side] = await page.evaluate(() => [window.box('call'), window.box('upload')]);
    expect([side.width, side.height], 'a circle').toEqual([36, 36]);
    expect(main.left - side.left - side.width, 'in the order of the page').toBeCloseTo(8, 1);
    expect(main.width).toBeGreaterThan(100);
    await on(page, 'upload', 'call', 'pause');
    expect(await stage(page), 'two at most').toBe('pause call');
    await on(page, 'upload', 'call');
    expect(await stage(page)).toBe('call upload');
    await on(page);
    expect(await stage(page), 'nothing else is on').toBe('saved');
    await on(page, 'call', 'pause');
    expect(await stage(page), 'two at once').toBe('call pause');
    await press(page, 'pause');
    expect(await stage(page), 'the circle that is pressed').toBe('pause  pause');
    await page.keyboard.press('Escape');
    expect(await stage(page), 'speaks from then on').toBe('pause call');
    const size = await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth]);
    expect(size[0]).toBeLessThanOrEqual(size[1]);
    // It takes no room in the page.
    expect(await page.evaluate(() => window.$('live').offsetHeight)).toBe(0);
  },

  'the browser opens and closes it': async ({ page, expect }) => {
    await open(page, around(live(three)));
    const pill = page.locator('#upload > [data-part="pill"]');
    const at = await page.evaluate(() => window.box('upload'));
    await pill.click();
    await told(page, expect, 'live true trigger upload');
    await expect(pill).toHaveAccessibleName('Adding 18 photos');
    await expect(page.locator('#upload [data-part="note"]')).toBeVisible();
    const grown = await page.evaluate(() => window.box('upload'));
    expect(grown.top, 'from where it stood').toBeCloseTo(at.top, 1);
    const middle = ({ left, width }) => left + width / 2;
    expect(Math.abs(middle(grown) - middle(at)), 'on whole pixels').toBeLessThan(1);
    expect(grown.width).toBe(320);
    expect(grown.height).toBeGreaterThan(100);
    await expect(pill).toHaveAttribute('aria-expanded', 'true');
    // All of the panel is the button, but for the room around the actions.
    const action = await page.locator('#upload-do').boundingBox();
    await page.mouse.click(action.x + 20, action.y - 6);
    expect(await stage(page), 'next to an action').toBe('upload  upload');
    await page.locator('#upload [data-part="note"]').click({ force: true });
    expect(await stage(page)).toBe('upload');
    await told(page, expect, 'live false trigger upload');
    expect(await focused(page)).toBe('pill of upload');
    await pill.click();
    await told(page, expect, 'live true trigger upload');
    await page.locator('#after').click();
    expect(await stage(page)).toBe('upload');
    await told(page, expect, 'live false outside upload');
    expect(await focused(page), 'the press was for that one').toBe(inChromium ? 'after' : '');
    await pill.click();
    await told(page, expect, 'live true trigger upload');
    await page.keyboard.press('Escape');
    await told(page, expect, 'live false escape upload');
    expect(await focused(page)).toBe('pill of upload');

    // The page can say no, open it and close it.
    await page.evaluate(() => {
      const no = (event) => event.preventDefault();
      window.$('live').addEventListener('fui:before-open-change', no, { once: true });
    });
    await pill.click();
    expect(await stage(page)).toBe('upload');
    await page.evaluate(() => {
      window.on('upload', 'call');
      window.$('call').showPopover();
    });
    expect(await stage(page), 'one that has just begun').toBe('call  call');
    await told(page, expect, 'live true  call');
    await page.evaluate(() => window.$('call').hidePopover());
    expect(await stage(page)).toBe('call upload');
    await told(page, expect, 'live false  call');
  },

  'the keys reach it, and move nothing': async ({ page, expect }) => {
    await open(page, around(live(three)), { motion: 'no-preference' });
    await page.locator('#before').focus();
    await page.keyboard.press('F6');
    expect(await focused(page)).toBe('pill of upload');
    for (const key of ['Enter', 'Space']) {
      const at = await page.evaluate(() => window.box('upload'));
      await page.keyboard.press(key);
      const [moves, { width }] = await page.evaluate(() => [window.moves(), window.box('upload')]);
      expect([moves, width], key).toEqual([0, 320]);
      await page.keyboard.press('Escape');
      expect(await page.evaluate(() => [window.moves(), window.box('upload')])).toEqual([0, at]);
    }
    await page.keyboard.press('Enter');
    await page.keyboard.press(inChromium ? 'Tab' : 'Alt+Tab');
    expect(await focused(page)).toBe('upload-do');
    await page.keyboard.press('Escape');
    expect(await focused(page)).toBe('pill of upload');
    await page.keyboard.press('F6');
    expect(await focused(page), 'back to where it was').toBe('before');
    // What an action does is there at once as well.
    await page.evaluate(() => {
      window.$('upload-end').onclick = () => window.on('call');
      window.pill('upload').click();
      window.$('upload-end').focus();
    });
    await still(page, expect);
    await page.keyboard.press('Enter');
    expect(await page.evaluate(() => window.moves())).toBe(0);
    expect(await stage(page), 'the next one has the panel').toBe('call  call');
    expect(await focused(page)).toBe('pill of call');
  },

  'it turns round where it is': async ({ page, expect }) => {
    await open(page, around(live(three)), { motion: 'no-preference' });
    const small = await page.evaluate(() => window.box('upload'));
    const way = await page.evaluate(async () => {
      const runs = () =>
        document.getAnimations().filter(({ effect }) => effect.target.closest('#live'));
      const hold = (time) => {
        for (const run of runs()) {
          run.pause();
          run.currentTime = time;
        }
        return window.box('upload');
      };
      window.pill('upload').click();
      const half = hold(90);
      window.pill('upload').click();
      const turned = hold(0);
      const after = hold(40);
      const isCut = getComputedStyle(window.$('upload')).overflow;
      for (const run of runs()) run.play();
      return { half, turned, after, isCut };
    });
    expect(way.half.width).toBeGreaterThan(small.width + 10);
    expect(way.half.width).toBeLessThan(310);
    for (const side of ['left', 'width', 'height'])
      expect(way.turned[side], side).toBeCloseTo(way.half[side], 0);
    expect(way.after.width).toBeLessThan(way.turned.width);
    expect(way.isCut).toBe('clip');
    await still(page, expect);
    expect(await page.evaluate(() => window.box('upload'))).toEqual(small);
    const left = () =>
      page.evaluate(() => {
        const { moving, turning, heir, leaving } = window.$('upload').dataset;
        return [moving, turning, heir, leaving].filter((name) => name !== undefined).length;
      });
    await expect.poll(left, 'nothing is left of the way').toBe(0);

    // Somebody who presses it many times gets what the last press asked for.
    await page.evaluate(async () => {
      for (let time = 0; time < 7; time++) {
        window.pill('upload').click();
        await new Promise((done) => setTimeout(done, 15));
      }
    });
    await still(page, expect);
    expect(await stage(page)).toBe('upload  upload');
    await page.evaluate(() => window.pill('upload').click());
    await still(page, expect);

    // One that ends and comes back at once.
    await page.evaluate(async () => {
      for (let time = 0; time < 5; time++) {
        window.on('upload', time % 2 ? '' : 'call');
        await new Promise((done) => setTimeout(done, 15));
      }
    });
    await still(page, expect);
    expect(await stage(page)).toBe('call upload');
    await on(page, 'upload');
    await still(page, expect);
    await expect(page.locator('#call')).toBeHidden();
    expect(await page.evaluate(() => window.box('upload'))).toEqual(small);
  },

  'one begins or ends while another is open': async ({ page, expect }) => {
    await open(page, around(live(three)));
    await page.locator('#before').focus();
    await press(page, 'upload');
    await on(page, 'upload', 'call');
    expect(await stage(page), 'it waits').toBe('upload  upload');
    await page.keyboard.press('Escape');
    expect(await stage(page), 'and then it speaks').toBe('call upload');
    await press(page, 'call');
    await page.locator('#call-end').focus();
    await on(page, 'upload');
    expect(await stage(page), 'its panel goes with it').toBe('upload');
    expect(await focused(page)).toBe('pill of upload');
    await press(page, 'upload');
    await on(page, 'pause');
    expect(await stage(page), 'what takes its place takes the panel').toBe('pause  pause');
    await page.keyboard.press('Escape');

    // The page can take one out. It leaves as one that is hidden, and nothing is left of it.
    await press(page, 'pause');
    await told(page, expect, 'live true trigger pause');
    await page.evaluate(() => {
      window.taken = window.$('pause');
      window.$('call').hidden = false;
      window.taken.remove();
    });
    expect(await stage(page)).toBe('call  call');
    await on(page);
    await page.evaluate(() => window.$('saved').remove());
    await expect(page.locator('#live > :not([hidden])')).toHaveCount(0);
    await expect.poll(() => page.evaluate(() => window.taken.isConnected)).toBe(false);
    expect(await page.evaluate(() => [window.taken.hidden, window.taken.inert])).toEqual([
      false,
      false,
    ]);
    await told(page, expect, 'live false  call');
    await page.evaluate(() => window.$('live').append(window.taken));
    expect(await stage(page)).toBe('pause');
  },

  'focus goes back to where it came from': async ({ page, expect }) => {
    await open(page, around(live(activity('upload', 'Adding 18 photos'))));
    await page.locator('#after').focus();
    await page.keyboard.press('F6');
    await page.keyboard.press('Enter');
    await page.evaluate(() => (window.$('upload').hidden = true));
    await expect.poll(() => focused(page)).toBe('after');
  },

  'the page can change under an open one': async ({ page, expect }) => {
    const line = (id, label) =>
      `<div data-part="activity" id="${id}" data-rest><span data-part="pill"><span data-part="label">${label}</span></span></div>`;
    await open(page, around(live(three + line('idle', 'Nothing'))));
    // To move it closes it in every browser, and nobody has asked for that.
    await on(page, 'upload', 'call');
    await press(page, 'call');
    await told(page, expect, 'live true trigger call');
    await page.evaluate(() => window.$('live').prepend(window.$('call')));
    expect(await stage(page), 'moved').toBe('call  call');
    await page.keyboard.press('Escape');
    expect(await stage(page)).toBe('call upload');
    await told(page, expect, 'live false escape call');

    // The request of somebody who pressed that one is long over.
    await on(page, 'upload');
    await page.evaluate(() => window.$('call').remove());
    await page.evaluate(() =>
      window
        .$('live')
        .dispatchEvent(new CustomEvent('fui:set-open', { detail: { open: true, reason: 'page' } })),
    );
    expect(await stage(page), 'asked for by the page').toBe('upload  upload');
    await page.keyboard.press('Escape');
    await page.evaluate(() => window.$('saved').showPopover());
    expect(await stage(page), 'what is not there does not open').toBe('upload');

    // Nothing is left to show in it.
    await page.locator('#before').focus();
    await page.keyboard.press('F6');
    await page.keyboard.press('Enter');
    await told(page, expect, 'live true trigger upload');
    await page.locator('#upload-end').focus();
    await page.evaluate(() => {
      window.$('upload').removeAttribute('popover');
      window.$('upload').lastElementChild.remove();
      window.pill('upload').outerHTML =
        '<span data-part="pill"><span data-part="label">Ready</span></span>';
    });
    await told(page, expect, 'live false  upload');
    expect(await stage(page)).toBe('upload');
    expect(await page.evaluate(() => window.box('upload').height), 'small again').toBe(36);
    await expect.poll(() => focused(page), 'there is no button').toBe('before');
  },

  'the focus goes where it can be seen': async ({ page, expect }) => {
    const dialog =
      `<dialog data-fui="dialog" id="more" closedby="any" aria-label="Details"><button type="button" ` +
      `data-fui="button" data-dialog-close id="done">Done</button></dialog>`;
    const details = `<button type="button" data-fui="button" data-dialog-open="more" id="details">Details</button>`;
    await open(
      page,
      around(live(activity('upload', 'Adding', { actions: details }) + activity('call', 'Call'))) +
        dialog,
    );
    await on(page, 'upload');
    await press(page, 'upload');
    await page.locator('#details').click();
    await expect(page.locator('#more')).toBeVisible();
    // Safari closes the panel for a dialog and says nothing.
    expect(await stage(page), 'behind a dialog').toBe('upload');
    await expect(page.locator('#upload')).not.toHaveAttribute('data-open');
    await page.keyboard.press('Escape');
    await expect(page.locator('#more')).toBeHidden();
    await expect.poll(() => focused(page), 'back from the dialog').toBe('pill of upload');

    // The page knows better where it goes, and says so as it ends the activity.
    for (const how of ['hide', 'remove']) {
      await on(page, 'upload', 'call');
      await press(page, 'upload');
      await page.locator('#details').focus();
      await page.evaluate((how) => {
        if (how === 'hide') window.$('upload').hidden = true;
        else window.$('upload').remove();
        window.$('after').focus();
      }, how);
      expect(await stage(page)).toBe('call');
      expect(await focused(page), how).toBe('after');
    }
  },

  'its words make way, and it leaves to its own side': async ({ page, expect }) => {
    await open(page, around(live(three)), { motion: 'no-preference' });
    await press(page, 'upload');
    await still(page, expect);
    // All of them in the middle of their way.
    const half = () =>
      page.evaluate(async () => {
        await null;
        for (const run of document.getAnimations())
          if (run.effect.target.closest('#live')) {
            run.pause();
            run.currentTime = run.effect.getComputedTiming().endTime * 0.7;
          }
      });
    const faint = (id, face) =>
      page.evaluate(
        ([id, face]) =>
          Array.from(window.$(id).querySelector(`[data-part="${face}"]`).children, (part) =>
            Number(getComputedStyle(part).opacity),
          ).filter((opacity) => opacity > 0.5).length,
        [id, face],
      );
    await on(page);
    await half();
    expect(await faint('upload', 'panel'), 'a large one over “Saved”').toBe(0);
    await page.evaluate(() => document.getAnimations().forEach((run) => run.finish()));
    await on(page, 'upload');
    await on(page, 'upload', 'call');
    await still(page, expect);
    // In one go, because on a busy machine it has left before a second look.
    const way = await page.evaluate(async () => {
      window.taken = window.$('upload');
      const { left: start } = window.box('upload');
      window.taken.remove();
      await null;
      for (const run of window.taken.getAnimations()) {
        run.pause();
        run.currentTime = 30;
      }
      const { opacity } = getComputedStyle(window.taken);
      const { left } = window.taken.getBoundingClientRect();
      return { start, left, opacity: Number(opacity) };
    });
    expect(way.left, 'the first one goes to the start').toBeLessThanOrEqual(way.start);
    expect(way.opacity, 'and fades').toBeGreaterThan(0);
    await page.evaluate(() => window.taken.getAnimations().forEach((run) => run.play()));

    // It comes back as it was, and does not grow out of nothing.
    await still(page, expect);
    const wide = await page.evaluate(() => window.box('call').width);
    const shown = await page.evaluate(async () => {
      const frame = () => new Promise((done) => requestAnimationFrame(() => setTimeout(done)));
      window.$('live').hidden = true;
      await frame();
      await frame();
      window.$('live').hidden = false;
      await frame();
      return window.box('call').width;
    });
    expect(shown, 'hidden and shown').toBe(wide);
  },

  'an alert opens from the panel': async ({ page, expect }) => {
    const alert =
      `<div data-fui="alert-dialog"><button type="button" data-fui="button" data-dialog-open="sure" id="stop">` +
      `Cancel</button><dialog id="sure" role="alertdialog" closedby="closerequest" data-fui="dialog" ` +
      `aria-label="Cancel the upload?"><div data-part="footer"><button type="button" data-fui="button" ` +
      `data-part="cancel" data-dialog-close value="cancel">Keep adding</button><button type="button" ` +
      `data-fui="button" data-part="confirm" data-dialog-close value="stop" id="yes">Cancel</button></div></dialog></div>`;
    await open(page, around(live(activity('upload', 'Adding 18 photos', { actions: alert }))));
    await page.evaluate(() => {
      window.$('yes').onclick = () =>
        window.$('sure').close() ?? (window.$('upload').hidden = true);
    });
    await page.locator('#after').focus();
    await page.keyboard.press('F6');
    await page.keyboard.press('Enter');
    await page.locator('#stop').click();
    await expect(page.locator('#sure')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('#sure')).toBeHidden();
    expect(await stage(page), 'only the alert has closed').toBe('upload  upload');
    await expect.poll(() => focused(page)).toBe('stop');
    await page.locator('#stop').focus();
    await page.keyboard.press('Enter');
    await page.locator('#yes').focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('#upload')).toBeHidden();
    await expect.poll(() => focused(page)).toBe('after');

    // What it asks about can be over before somebody answers.
    await on(page, 'upload');
    await press(page, 'upload');
    await page.locator('#stop').click();
    await on(page);
    await page.locator('#after').click();
    expect(await page.evaluate(() => document.querySelectorAll('dialog:modal').length)).toBe(0);
  },

  'it says what matters, and no figures': async ({ page, expect }) => {
    await open(page, around(live(three)));
    expect(await heard(page), 'nothing at the start').toEqual([]);
    const change = (run) => page.evaluate(run).then(() => heard(page));
    expect(
      await change(() => {
        window.pill('upload').lastElementChild.textContent = '65%';
        window.$('upload').querySelector('[data-part="note"]').textContent = '12 done';
      }),
    ).toEqual([]);
    expect(
      await change(() => {
        window.pill('upload').children[1].textContent = 'Adding stopped';
      }),
    ).toEqual(['Adding stopped']);
    expect(await change(() => window.on('upload', 'call', 'pause'))).toEqual([
      'Inês Moura',
      'Break',
    ]);
    expect(await change(() => window.on('upload', 'call'))).toEqual(['Break: ended']);
    expect(await change(() => window.on('pause')), 'the new one is enough').toEqual(['Break']);
    expect(await change(() => window.on()), 'what shows at rest is no news').toEqual([
      'Break: ended',
    ]);
    await page.evaluate(() => (window.$('live').dataset.endedLabel = '{name} acabou'));
    await change(() => window.on('call'));
    expect(await change(() => window.on())).toEqual(['Inês Moura acabou']);
    // One can be without a label, and its figure is still a figure.
    await change(() => window.on('call'));
    expect(
      await change(async () => {
        window.pill('call').ariaLabel = 'Recording';
        window.pill('call').children[1].remove();
        await null;
        window.pill('call').lastElementChild.textContent = '0:01';
        await null;
        window.pill('call').lastElementChild.textContent = '0:02';
      }),
    ).toEqual(['Recording']);
  },

  'it keeps inside the window': async ({ page, expect }) => {
    await page.setViewportSize({ width: 320, height: 600 });
    const long = 'Donaudampfschifffahrtsgesellschaftskapitän and a very long name after it';
    const many = ['Pause for an hour', 'Cancel all of it', 'Show the photos', 'Hide']
      .map((text, at) => button('do' + at, text))
      .join('');
    await open(
      page,
      `<div style="margin-inline-start:7rem">${live(
        activity('upload', long, { value: '64%', actions: many, note: long }) +
          activity('call', 'Inês Moura'),
      )}</div>`,
    );
    const inside = async () => {
      const { left, width } = await page.evaluate(() => window.box('upload'));
      expect(left).toBeGreaterThanOrEqual(0);
      expect(left + width).toBeLessThanOrEqual(320);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
      return width;
    };
    const room = await page.evaluate(() => window.$('live').clientWidth);
    expect(await inside()).toBeLessThanOrEqual(room - 44);
    await expect(page.locator('#upload > button > [data-part="value"]')).toBeInViewport();
    await press(page, 'upload');
    expect(await inside()).toBeGreaterThan(290);
    const rows = await page.evaluate(
      () => new Set([0, 1, 2, 3].map((at) => window.$('do' + at).offsetTop)).size,
    );
    expect(rows, 'the actions take another line').toBeGreaterThan(1);
    // A window can be lower than the panel, and then that scrolls.
    await page.setViewportSize({ width: 320, height: 240 });
    const panel = page.locator('#upload > [data-part="panel"]');
    await expect(panel).toHaveAttribute('data-tall', '');
    expect(
      await page.evaluate(() => window.box('upload')).then((box) => box.top + box.height),
    ).toBeLessThanOrEqual(240);
    await page.locator('#do3').scrollIntoViewIfNeeded();
    await expect(page.locator('#do3')).toBeInViewport();
    expect(await panel.evaluate((node) => node.scrollTop)).toBeGreaterThan(0);

    // At the foot of a page that does not scroll it moves up, or its buttons are out of reach.
    await page.setViewportSize({ width: 390, height: 500 });
    await open(page, `<div style="block-size:440px"></div>${live(three, '')}`);
    const closed = await page.evaluate(() => window.box('upload'));
    await press(page, 'upload');
    expect(await stage(page)).toBe('upload  upload');
    const { top, height } = await page.evaluate(() => window.box('upload'));
    expect(height).toBeGreaterThan(100);
    expect(top + height).toBeLessThanOrEqual(490);
    await page.locator('#upload-end').click();
    await page.keyboard.press('Escape');
    expect(await stage(page)).toBe('upload');
    expect(await page.evaluate(() => window.box('upload'))).toEqual(closed);
    await page.setViewportSize({ width: 900, height: 700 });
  },

  'a link in the note can be pressed': async ({ page, expect }) => {
    const note = 'Two are missing. <a href="#missing" id="link">Show them</a>';
    await open(page, around(live(activity('upload', 'Adding', { note }))));
    await press(page, 'upload');
    await page.locator('#link').click();
    expect(new URL(page.url()).hash).toBe('#missing');
    expect(await stage(page)).toBe('upload  upload');
  },

  'the body follows its words': async ({ page, expect }) => {
    await open(page, live(three));
    const sizes = () =>
      page.evaluate(() => {
        const width = window.pill('upload').offsetWidth;
        return [Math.round(window.box('upload').width) - width, width];
      });
    const say = (selector, words) =>
      page.evaluate(
        ([selector, words]) => {
          for (const node of document.querySelectorAll('#upload ' + selector))
            node.textContent = words;
        },
        [selector, words],
      );
    const [, before] = await sizes();
    await say('[data-part="label"]', 'Adding 18 photos of the boatyard');
    await expect.poll(async () => (await sizes())[1]).toBeGreaterThan(before);
    await expect.poll(async () => (await sizes())[0]).toBe(0);
    await say('[data-part="label"]', 'Done');
    await expect.poll(async () => (await sizes())[1]).toBeLessThan(before);
    await expect.poll(async () => (await sizes())[0]).toBe(0);
    await press(page, 'upload');
    await still(page, expect);
    const { height } = await page.evaluate(() => window.box('upload'));
    await say(
      '[data-part="note"]',
      'Eleven are there, and the others wait for a faster line. '.repeat(3),
    );
    await expect
      .poll(() => page.evaluate(() => window.box('upload').height))
      .toBeGreaterThan(height + 30);
  },

  'it stays where it is while the page scrolls': async ({ page, expect }) => {
    for (const [more, top] of [
      ['data-placement="top"', 12],
      ['', 56],
    ]) {
      await open(
        page,
        `<div style="block-size:40px"></div>${live(three, more)}<div style="block-size:3000px"></div>`,
      );
      await page.evaluate((isSticky) => scrollTo(0, isSticky ? 500 : 20), Boolean(more));
      const at = more ? top : top - 20;
      await expect.poll(() => page.evaluate(() => window.box('upload').top)).toBeCloseTo(at, 0);
      await press(page, 'upload');
      // What the mouse hits is what is painted. Chrome paints some anchors somewhere else.
      const hit = () =>
        page.evaluate(
          (y) => document.elementFromPoint(innerWidth / 2, y)?.closest('#upload')?.id,
          at + 20,
        );
      expect(await hit()).toBe('upload');
      await page.evaluate((isSticky) => scrollBy(0, isSticky ? 300 : 10), Boolean(more));
      await expect
        .poll(() => page.evaluate(() => window.box('upload').top))
        .toBeCloseTo(more ? top : top - 30, 0);
      expect(await hit()).toBe('upload');
    }
    // At the bottom it grows up.
    await open(
      page,
      `<div style="block-size:3000px"></div>${live(three, 'data-placement="bottom"')}`,
    );
    const bottom = () =>
      page.evaluate(() => {
        const { top, height } = window.box('upload');
        return Math.round(innerHeight - top - height);
      });
    expect(await bottom()).toBe(12);
    await press(page, 'upload');
    expect(await bottom()).toBe(12);
    expect(await page.evaluate(() => window.box('upload').height)).toBeGreaterThan(100);
  },

  'it is mirrored, and large enough for a finger': async ({ page, expect }) => {
    await open(page, around(live(three)), { root: 'dir="rtl"' });
    await on(page, 'upload', 'call');
    const [main, side] = await page.evaluate(() => [window.box('call'), window.box('upload')]);
    expect(side.left - main.left - main.width).toBeCloseTo(8, 1);
    await press(page, 'call');
    const aside = await page.evaluate(() => {
      const { left, width } = window.box('call');
      return left + width / 2 - document.documentElement.clientWidth / 2;
    });
    expect(Math.abs(aside)).toBeLessThan(1);
    await page.keyboard.press('Escape');
    const hits = await page.evaluate(() =>
      ['upload', 'call'].flatMap((id) => {
        const { left, top, width, height } = window.box(id);
        const at = (x, y) => document.elementFromPoint(x, y)?.closest('[data-part="activity"]')?.id;
        return [at(left + width / 2, top - 3.5), at(left + width / 2, top + height + 3.5)];
      }),
    );
    expect(hits).toEqual(['upload', 'upload', 'call', 'call']);
  },

  'the timers in one activity go together': async ({ page, expect }) => {
    const timer = (more, label) =>
      `<span data-fui="timer" ${more} data-duration="5:00"><time data-part="time">5:00</time>${label}</span>`;
    await open(
      page,
      live(
        `<div data-part="activity" id="pause" popover><button type="button" data-part="pill" popovertarget="pause">` +
          `<span data-part="leading" aria-hidden="true">${timer('data-layout="inline"', '')}</span><span data-part="label">Break</span>` +
          `<span data-part="value" aria-hidden="true">${timer('data-layout="inline"', '')}</span></button>` +
          `<div data-part="panel">${timer('id="clock" data-size="sm"', '<span data-part="label">Break</span>')}<div data-part="actions">` +
          `<button type="button" data-fui="button" commandfor="clock" command="--toggle" id="go">Start</button></div></div></div>`,
      ),
    );
    const states = () =>
      page.evaluate(() =>
        [...document.querySelectorAll('[data-fui="timer"]')]
          .map((one) => one.dataset.state)
          .join(' '),
      );
    await expect.poll(states).toBe('ready ready ready');
    await press(page, 'pause');
    await page.locator('#go').click();
    if (await page.evaluate(() => 'command' in HTMLButtonElement.prototype))
      await expect.poll(states).toBe('running running running');
  },

  'it works without a script, and leaves nothing behind': async ({ page, expect }) => {
    await open(page, live(three));
    await silent(page, live(three.replaceAll('hidden>', '>')), async (tab) => {
      for (const name of ['Adding 18 photos', 'Inês Moura', 'Break'])
        await expect(tab.getByRole('button', { name })).toBeVisible();
      await expect(tab.getByRole('button', { name: 'Saved' })).toBeHidden();
      const pill = tab.getByRole('button', { name: 'Inês Moura' });
      await pill.click();
      await expect(tab.locator('#call [data-part="note"]')).toBeVisible();
      await expect(tab.locator('#call-do')).toBeVisible();
      await tab.keyboard.press('Escape');
      await expect(tab.locator('#call-do')).toBeHidden();
    });
    await silent(page, live(three.replace('popover >', 'popover hidden>')), async (tab) => {
      await expect(tab.getByRole('button', { name: 'Saved' })).toBeVisible();
      await expect(tab.getByRole('button')).toHaveCount(1);
    });
    // What the script has added goes with it.
    const [before, after] = await page.evaluate(
      async (html) => {
        const { enhanceWith } = await import('/forma/src/enhance.js');
        const { liveActivityBehaviors } = await import('/forma/src/insights/index.js');
        const host = document.createElement('div');
        host.innerHTML = html;
        const before = host.innerHTML;
        document.body.append(host);
        const stop = enhanceWith(liveActivityBehaviors, host);
        const [root] = host.children;
        root.children[0].querySelector('button').click();
        root.children[1].hidden = false;
        await null;
        if (!root.hasAttribute('data-pair')) throw new Error('It has not begun');
        stop();
        root.children[1].hidden = true;
        return [before, host.innerHTML.replaceAll(' style=""', '')];
      },
      live(three)
        .replaceAll('id="', 'id="other-')
        .replaceAll('popovertarget="', 'popovertarget="other-'),
    );
    expect(after).toBe(before);
  },
};

const inReact = {
  'activities come and go with the state of the page': async (tools) => {
    const { page, expect } = tools;
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    const scene = await mount(
      tools,
      `const [on, set] = useState(['upload']);
       const [percent, count] = useState(64);
       const ref = (node) => { if (node) window.node = node; };
       return <>
         <LiveActivity ref={ref} className="own" id="live" aria-label="Going on" placement="top"
           onOpenChange={(open, { reason }) => said.push(open + ' ' + reason)}>
           {on.map((id) => <LiveActivityItem key={id} id={id} leading={<Avatar name={id} />} label={'The ' + id}
             value={<RollingNumber>{percent + '%'}</RollingNumber>} note="A note" parts={{ panel: { className: 'soft' } }}
             actions={<Button onClick={() => set(on.filter((one) => one !== id))}>End</Button>} />)}
           <LiveActivityItem rest label="Saved" parts={{ pill: { className: 'line' } }} />
         </LiveActivity>
         <div style={{ marginBlockStart: '12rem' }}>
           <button type="button" onClick={() => set([...on, 'call'])}>Call</button>
           <button type="button" onClick={() => count(percent + 1)}>Count</button>
           <button type="button" onClick={() => set(['upload'])}>Again</button>
         </div>
       </>;`,
    );
    const press = (name) => scene.getByRole('button', { name, exact: true }).click();
    const root = scene.getByRole('region', { name: 'Going on' });
    await expect(root).toHaveAttribute('data-ready', '');
    expect(await root.evaluate((node) => [node === window.node, node.className])).toEqual([
      true,
      'own',
    ]);
    await expect(scene.locator('.line')).toBeHidden();
    await press('Count');
    await expect(root.locator('#upload > button > [data-part="value"]')).toContainText('65%');
    await press('Call');
    await expect.poll(() => stage(page)).toBe('call upload');
    await press('The call');
    await expect(scene.locator('#call .own, #call.own')).toHaveCount(0);
    await expect(scene.locator('#call > .soft')).toBeVisible();
    await scene.locator('#call').getByRole('button', { name: 'End' }).click();
    await expect.poll(() => stage(page)).toBe('upload');
    await expect(scene.locator('#call')).toHaveCount(0);
    await press('The upload');
    await scene.locator('#upload').getByRole('button', { name: 'End' }).click();
    await expect.poll(() => stage(page)).not.toContain('upload');
    await expect(scene.locator('.line')).toBeVisible();
    await expect(scene.locator('#upload')).toHaveCount(0);
    await press('Again');
    await expect.poll(() => stage(page)).toBe('upload');
    await expect
      .poll(() => page.evaluate(() => window.said))
      .toEqual(['true trigger', 'false undefined', 'true trigger', 'false undefined']);
  },
  'an open one can lose its panel, and its place': async (tools) => {
    const { page, expect } = tools;
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const scene = await mount(
      tools,
      `const [done, finish] = useState(false);
       const [order, sort] = useState(['upload', 'call']);
       return <>
         <LiveActivity id="live" aria-label="Going on"
           onOpenChange={(open, { reason }) => said.push(open + ' ' + reason)}>
           {order.map((id) => <LiveActivityItem key={id} id={id} label={done ? 'Ready' : 'The ' + id}
             note={done ? undefined : 'A note'} />)}
         </LiveActivity>
         <div style={{ marginBlockStart: '12rem' }}>
           <button type="button" id="finish" onClick={() => finish(true)}>Finish</button>
           <button type="button" id="sort" onClick={() => sort(['call', 'upload'])}>Sort</button>
         </div>
       </>;`,
    );
    const item = scene.locator('#upload');
    const click = (id) => page.evaluate((id) => document.getElementById(id).click(), id);
    await scene.getByRole('button', { name: 'The upload' }).click();
    await expect(item).toHaveAttribute('data-open', '');
    await click('sort');
    await expect(scene.locator('#live > :first-child')).toHaveAttribute('id', 'call');
    await expect(item).toHaveAttribute('data-open', '');
    expect(await item.evaluate((one) => one.matches(':popover-open'))).toBe(true);
    await click('finish');
    await expect(item).toHaveText('Ready');
    await expect(item).not.toHaveAttribute('data-open');
    await expect
      .poll(() => item.evaluate((one) => one.getBoundingClientRect().height))
      .toBeLessThan(50);
    await expect
      .poll(() => page.evaluate(() => window.said))
      .toEqual(['true trigger', 'false undefined']);
  },
  'the page decides whether it is open': async (tools) => {
    const { page, expect } = tools;
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const scene = await mount(
      tools,
      `const [open, setOpen] = useState(false);
       const [locked, lock] = useState(false);
       return <>
         <LiveActivity aria-label="Going on" open={open}
           onOpenChange={(next, { reason }) => { said.push(next + ' ' + reason); if (!locked) setOpen(next); }}>
           <LiveActivityItem id="upload" label="Adding" note="A note" />
         </LiveActivity>
         <LiveActivity aria-label="Own" defaultOpen id="own"><LiveActivityItem label="Call" note="Open from the start" /></LiveActivity>
         <div style={{ marginBlockStart: '12rem' }}>
           <button type="button" onClick={() => setOpen(!open)}>Toggle</button>
           <button type="button" onClick={() => lock(true)}>Lock</button>
         </div>
       </>;`,
    );
    const item = scene.locator('#upload');
    const isOpen = () => item.evaluate((one) => one.matches(':popover-open'));
    await expect(scene.getByText('Open from the start')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(scene.getByText('Open from the start')).toBeHidden();
    await scene.getByRole('button', { name: 'Adding' }).click();
    await expect.poll(isOpen).toBe(true);
    await page.keyboard.press('Escape');
    await expect.poll(isOpen).toBe(false);
    await scene.getByRole('button', { name: 'Lock' }).click();
    await scene.getByRole('button', { name: 'Adding' }).click();
    await expect.poll(() => page.evaluate(() => window.said.length)).toBe(3);
    expect(await isOpen()).toBe(false);
    expect(await page.evaluate(() => window.said)).toEqual([
      'true trigger',
      'false escape',
      'true trigger',
    ]);
  },
};

export const fixture = true;

const all = (mode, cases) =>
  only(mode, async (tools) => {
    const faults = [];
    for (const [name, run] of Object.entries(cases))
      await run(tools).catch((error) => faults.push(name + ': ' + error.message.slice(0, 700)));
    if (faults.length) throw new Error(faults.join('\n=====\n'));
  });
export default {
  'live-activity': Object.assign(
    (tools) => (tools.mode === 'HTML' ? all('HTML', checks) : all('React', inReact))(tools),
    { modes: ['HTML', 'React'] },
  ),
};
