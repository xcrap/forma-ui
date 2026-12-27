import { previewRoot, showExample } from '../catalog-browser.mjs';
import { inChromium, isHarmless } from '../engine.mjs';
import { expect, patience } from '../patience.mjs';
import { mount, said } from './react.mjs';
import { plain } from './standards.mjs';

const pictureOf = (dialog) =>
  dialog.locator('[data-part="slide"]:not([inert]) [data-part="frame"]');
const middleOf = async (target) => {
  const { x, y, width, height } = await target.boundingBox();
  return [x + width / 2, y + height / 2];
};
/** The gallery, its links and the viewer, which is there once a picture has been opened. */
const partsOf = (root) => ({
  root,
  links: root.locator('a[data-part="picture"]'),
  dialog: root.locator('dialog[data-part="viewer"]'),
  count: root.locator('dialog [data-part="count"]'),
  heard: root.locator('dialog [data-part="announcement"]'),
});

/** Pictures one after the other, with the keys and the buttons, and back to the last one seen. */
async function checkSteps({ page, example }) {
  const { root, links, dialog, count, heard } = partsOf(example().locator('[data-fui="gallery"]'));
  await root.evaluate((element) => {
    element.told = [];
    element.addEventListener('fui:view-change', ({ detail }) => element.told.push(detail.value));
  });
  // Without a script the link leads to the picture.
  await expect(links.nth(1)).toHaveAttribute('href', /dawn\.webp$/);
  await links.nth(1).click();
  await expect(dialog).toBeVisible();
  await expect(count).toHaveText('2 of 6');
  await expect(heard).toHaveText('2 of 6, The sea at first light');
  await expect(dialog.locator('[data-part="slide"]:not([inert]) [data-part="caption"]')).toHaveText(
    'The sea at first light',
  );
  expect(await dialog.evaluate((element) => element.matches(':modal:focus-within'))).toBe(true);
  // A short caption cannot scroll. Both arrows should leave the picture in place.
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowDown');
  await expect(count).toHaveText('2 of 6');
  // Its two neighbors are there already.
  await expect(dialog.locator('[data-part="slide"][data-loaded]')).toHaveCount(3);

  await page.keyboard.press('ArrowRight');
  await expect(heard).toHaveText('3 of 6, After the last boat');
  await page.keyboard.press('End');
  await expect(count).toHaveText('6 of 6');
  await expect(dialog.getByRole('button', { name: 'Next' })).toBeDisabled();
  await page.keyboard.press('Home');
  await expect(count).toHaveText('1 of 6');
  await expect(dialog.getByRole('button', { name: 'Previous' })).toBeDisabled();
  await dialog.getByRole('button', { name: 'Next' }).click();
  await expect(count).toHaveText('2 of 6');
  const save = dialog.getByRole('link', { name: 'Download' });
  await expect(save).toHaveAttribute('href', /dawn\.webp$/);
  await expect(save).toHaveAttribute('download');

  // Zoomed, the arrows move the picture and not the row.
  const width = async () => (await pictureOf(dialog).boundingBox()).width;
  const whole = await width();
  await dialog.getByRole('button', { name: 'Zoom in' }).click();
  await expect.poll(width).toBeGreaterThan(whole * 1.5);
  await page.keyboard.press('ArrowRight');
  await expect(count).toHaveText('2 of 6');
  await page.keyboard.press('0');
  await expect.poll(width).toBeCloseTo(whole, 0);

  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(links.nth(1)).toBeFocused();
  // A click beside the picture closes it too, and one on the picture does not.
  await page.keyboard.press('Enter');
  await expect(dialog).toBeVisible();
  await dialog.click({ position: { x: 4, y: 120 } });
  await expect(dialog).toBeHidden();
  expect(await root.evaluate((element) => element.told)).toEqual([
    'dawn',
    'violet',
    'dusk',
    'sunset',
    'dawn',
    null,
    'dawn',
    null,
  ]);

  // Updating the existing link invalidates both a preloaded neighbor and the active image.
  await links.first().click();
  await expect(dialog.locator('[data-part="slide"][data-loaded]')).toHaveCount(2);
  const change = (name) =>
    links.nth(1).evaluate((link, next) => {
      link.href = link.href.replace(/[^/]+$/, next);
      link.querySelector('img').src = link.href;
    }, name);
  const image = pictureOf(dialog).locator('img:not([data-part="stand-in"])');
  await change('night.webp');
  await page.keyboard.press('ArrowRight');
  await expect(image).toHaveAttribute('src', /night\.webp$/);
  await expect(save).toHaveAttribute('href', /night\.webp$/);
  await change('dawn.webp');
  await expect(image).toHaveAttribute('src', /dawn\.webp$/);
  await expect(save).toHaveAttribute('href', /dawn\.webp$/);
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
}

/** The row follows the pointer, and at its ends it gives way and comes back. */
async function checkDrag({ page, example }) {
  const { root, links, dialog, count } = partsOf(example().locator('[data-fui="gallery"]'));
  await links.first().click();
  await expect(count).toHaveText('1 of 6');
  const [x, y] = await middleOf(pictureOf(dialog));
  const left = async () => (await pictureOf(dialog).boundingBox()).x;
  const rest = await left();
  await page.mouse.move(x, y);
  await page.mouse.down();
  for (let step = 1; step <= 10; step++) await page.mouse.move(x + step * 12, y);
  const given = (await left()) - rest;
  expect(given, 'there is nothing before the first').toBeGreaterThan(10);
  expect(given).toBeLessThan(100);
  await page.mouse.move(x, y);
  for (let step = 1; step <= 10; step++) await page.mouse.move(x - step * 30, y);
  // One pixel for one pixel, but for the few that made it a gesture.
  const far = rest - (await left());
  expect(Math.abs(far - 300)).toBeLessThanOrEqual(13);
  await page.mouse.up();
  await expect(count).toHaveText('2 of 6');
  await expect.poll(left).toBeCloseTo(rest, 0);
  await root.evaluate((element) =>
    element.dispatchEvent(new CustomEvent('fui:set-view', { detail: { index: 3 } })),
  );
  await expect(count).toHaveText('4 of 6');
  await root.evaluate((element) =>
    element.dispatchEvent(new CustomEvent('fui:set-view', { detail: { index: null } })),
  );
  await expect(dialog).toBeHidden();
}

/** Each gallery gets a fresh touch context. A simulated swipe can end ahead of the browser clock. */
async function checkTouch({ page, mode, origin }, slug, run) {
  if (!inChromium) return;
  const touch = await page.context().browser().newPage({
    viewport: page.viewportSize(),
    hasTouch: true,
    reducedMotion: 'reduce',
  });
  const errors = [];
  touch.on('pageerror', ({ message }) => isHarmless(message) || errors.push(message));
  touch.on('console', (item) => {
    if (item.type() === 'error' && !isHarmless(item.text())) errors.push(item.text());
  });
  try {
    touch.setDefaultTimeout(patience);
    await touch.addInitScript((name) => {
      if (window === window.top) localStorage.setItem('forma-docs-language', name);
    }, mode.toLowerCase());
    const section = slug === 'overview' ? 'introduction' : slug;
    await touch.goto(origin + '/components/gallery/#' + section);
    await showExample(touch, slug, mode);
    const selector = '[data-doc-example="' + slug + '"]';
    const root = previewRoot(touch.locator(selector), mode).locator('[data-fui="gallery"]');
    // React draws the links before its effect attaches the viewer.
    await expect(root).toHaveAttribute('data-mounted', '');
    const client = await touch.context().newCDPSession(touch);
    await run(touch, partsOf(root), client);
    expect(errors).toEqual([]);
  } finally {
    await touch.close();
  }
}

function gestures(client) {
  let time = Date.now() / 1000;
  // With times of its own, however long a busy machine takes to send them.
  const fingers = (type, ...points) =>
    client.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: points.map(([x, y], id) => ({ x, y, id })),
      timestamp: (time += 0.016),
    });
  const tap = async (point) => {
    await fingers('touchStart', point);
    await fingers('touchEnd');
  };
  const pull = async (from, by, count = 8) => {
    await fingers('touchStart', from);
    for (let step = 1; step <= count; step++)
      await fingers('touchMove', [
        from[0] + (by[0] * step) / count,
        from[1] + (by[1] * step) / count,
      ]);
  };
  return { fingers, tap, pull, pause: () => (time += 1) };
}

/** Two fingers, two taps, and a finger that pulls the picture away. */
async function touchPictures(page, { links, dialog, count }, client) {
  await links.nth(1).tap();
  await expect(count).toHaveText('2 of 6');
  const { tap, pull, fingers, pause } = gestures(client);
  const box = () => pictureOf(dialog).boundingBox();
  const whole = (await box()).width;
  const middle = await middleOf(pictureOf(dialog));

  await tap(middle);
  await tap(middle);
  await expect.poll(async () => (await box()).width).toBeGreaterThan(whole * 1.5);
  pause();
  await tap(middle);
  await tap(middle);
  await expect.poll(async () => (await box()).width).toBeCloseTo(whole, 0);

  const pair = (apart) => [
    [middle[0] - apart, middle[1]],
    [middle[0] + apart, middle[1]],
  ];
  await fingers('touchStart', ...pair(40));
  for (let step = 1; step <= 8; step++) await fingers('touchMove', ...pair(40 + step * 8));
  await fingers('touchEnd');
  await expect.poll(async () => (await box()).width).toBeGreaterThan(whole * 1.5);
  await page.keyboard.press('0');
  await expect.poll(async () => (await box()).width).toBeCloseTo(whole, 0);

  await pull(middle, [-160, 0]);
  await fingers('touchEnd');
  await expect(count, 'a quick finger needs no long way').toHaveText('3 of 6');
  await pull(middle, [0, 150]);
  expect((await box()).width).toBeLessThan(whole);
  await fingers('touchEnd');
  await expect(dialog).toBeHidden();
  await expect(links.nth(2)).toBeFocused();
}

async function touchVideo(page, mixed, client) {
  await mixed.links.nth(1).tap();
  await expect(mixed.count).toHaveText('2 of 3');
  const play = mixed.dialog.getByRole('button', { name: 'Play', exact: true });
  await expect(play).toBeVisible();
  await play.tap();
  const video = mixed.dialog.locator('video');
  await expect(video).toHaveJSProperty('paused', false);
  const started = await video.elementHandle();
  const { fingers, pull } = gestures(client);
  await pull(await middleOf(video), [-160, 0]);
  await fingers('touchEnd');
  await expect(mixed.count).toHaveText('3 of 3');
  expect(await started.evaluate((el) => el.paused && !el.hasAttribute('src'))).toBe(true);
  await page.keyboard.press('Escape');
  await expect(mixed.dialog).toBeHidden();
}

/** The picture comes out of its place, and can be stopped and turned back on its way. */
async function checkFlight({ page, example }) {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const { links, dialog } = partsOf(example().locator('[data-fui="gallery"]'));
  await links.first().scrollIntoViewIfNeeded();
  const small = (await links.first().boundingBox()).width;
  const widths = await links.first().evaluate(async (link) => {
    const view = link.ownerDocument.defaultView;
    link.click();
    const found = [];
    const end = view.performance.now() + 20_000;
    while (view.performance.now() < end) {
      await new Promise((resolve) => view.requestAnimationFrame(resolve));
      const open = link.closest('[data-viewer]').querySelector('dialog[open]');
      if (!open) continue;
      const frame = open.querySelector('[data-part="slide"]:not([inert]) [data-part="frame"]');
      found.push(frame.getBoundingClientRect().width);
      if (found.length > 1 && !open.hasAttribute('data-moving')) break;
    }
    return found;
  });
  const large = widths.at(-1);
  expect(large).toBeGreaterThan(small);
  expect(widths[0], 'it starts where it was').toBeLessThan(small + (large - small) * 0.75);
  for (const [index, width] of widths.entries())
    if (index) expect(width).toBeGreaterThanOrEqual(widths[index - 1] - 0.5);
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(links.first()).toBeFocused();
  await expect(links.first().locator('img')).toBeVisible();
  await page.emulateMedia({ reducedMotion: 'reduce' });
}

/** A picture that does not come says so, and the others can still be seen. */
async function checkFailure({ page, example }) {
  const { links, dialog, count, heard } = partsOf(example().locator('[data-fui="gallery"]'));
  const link = links.nth(4);
  const right = await link.getAttribute('href');
  await link.evaluate((element) => element.setAttribute('href', 'data:image/png;base64,AAAA'));
  await link.click();
  await expect(dialog.getByText('This picture could not be loaded.').first()).toBeVisible();
  await expect(heard).toHaveText(/could not be loaded/);
  await page.keyboard.press('ArrowRight');
  await expect(count).toHaveText('6 of 6');
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await link.evaluate((element, href) => element.setAttribute('href', href), right);
}

async function checkVideo({ page, example }) {
  await showExample(page, 'photographs-and-video');
  const { root, links, dialog, count, heard } = partsOf(
    example('photographs-and-video').locator('[data-fui="gallery"]'),
  );
  const clip = links.nth(1);
  await expect(clip).toHaveAttribute('href', /crossing\.webm$/);
  await expect(clip.getByRole('img', { name: 'Video, 6 seconds' })).toHaveText('0:06');
  await links.first().click();
  await expect(count).toHaveText('1 of 3');
  await expect(root.locator('video')).toHaveCount(0);
  const zoom = dialog.getByRole('button', { name: 'Zoom in' });
  await zoom.focus();
  await page.keyboard.press('ArrowRight');
  await expect(dialog).toBeFocused();
  await expect(zoom).toBeHidden();
  const video = dialog.locator('video');
  await expect(video).toHaveAttribute('poster', /sunset\.webp$/);
  await expect(video).toHaveJSProperty('paused', true);
  await expect(dialog.getByRole('link', { name: 'Download' })).toHaveAttribute(
    'href',
    /crossing\.webm$/,
  );
  const seek = dialog.getByRole('slider', { name: 'Seek' });
  await expect(seek).toBeEnabled();
  const captions = dialog.getByRole('button', { name: 'Captions' });
  await captions.click();
  await expect(captions).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(() => video.evaluate((el) => el.textTracks[0].cues?.length)).toBe(3);
  await captions.click();
  await expect(captions).toHaveAttribute('aria-pressed', 'false');
  await seek.press('ArrowRight');
  await expect(seek).toHaveAttribute('aria-valuetext', '0:01 of 0:06');
  await expect(count).toHaveText('2 of 3');
  await dialog.focus();
  await page.keyboard.press('m');
  await expect(video).toHaveJSProperty('muted', true);
  await page.keyboard.press('Space');
  await expect(dialog.getByRole('button', { name: 'Pause' })).toBeVisible();
  await expect.poll(() => video.evaluate((el) => el.currentTime)).toBeGreaterThan(1);
  const first = await video.elementHandle();
  await page.keyboard.press('ArrowRight');
  await expect(zoom).toBeVisible();
  expect(await first.evaluate((el) => el.paused && !el.hasAttribute('src'))).toBe(true);
  await page.keyboard.press('ArrowLeft');
  await expect(video).toHaveJSProperty('paused', true);
  await expect.poll(() => video.evaluate((el) => el.currentTime)).toBeGreaterThan(0);
  await dialog.getByRole('button', { name: 'Play', exact: true }).click();
  await expect(video).toHaveJSProperty('paused', false);
  const last = await video.elementHandle();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  expect(await last.evaluate((el) => el.paused && !el.hasAttribute('src'))).toBe(true);
  await expect(clip).toBeFocused();
  // An unplayable clip keeps its poster and file link.
  await clip.evaluate((el) => (el.href = 'data:video/webm;base64,AAAA'));
  await clip.click();
  await expect(heard).toHaveText(/This video could not be played/);
  await expect(pictureOf(dialog).locator('img')).toBeVisible();
  await expect(dialog.getByRole('link', { name: 'Download' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
}

/** Without a grid, around the figures of an article. */
async function checkArticle({ page, example }) {
  await showExample(page, 'pictures-of-an-article');
  const root = example('pictures-of-an-article').locator('[data-viewer]');
  const dialog = root.locator('dialog');
  await root.getByRole('link').last().click();
  await expect(dialog.locator('[data-part="count"]')).toHaveText('2 of 2');
  await expect(dialog.locator('[data-part="slide"]:not([inert]) [data-part="caption"]')).toHaveText(
    'Blue hour in Madalena, from the end of the pier.',
  );
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(root.getByRole('link').first()).toBeFocused();
  const clip = root.getByRole('link').last();
  await clip.evaluate((el) => (el.href = '/examples/html/art/crossing.webm?article'));
  await clip.click();
  const video = dialog.locator('video');
  await expect(video).toHaveJSProperty('paused', true);
  await video.click();
  await expect(video).toHaveJSProperty('paused', false);
  const started = await video.elementHandle();
  await dialog.evaluate((el) => el.close());
  await expect
    .poll(() => started.evaluate((el) => el.paused && !el.hasAttribute('src')))
    .toBe(true);
}

/** The address names the open picture, and the Back button closes it. */
async function checkAddress({ page }) {
  const art = '/examples/html/art/';
  const links = ['sunset', 'dawn', 'dusk'].map(
    (id) => `<p><a href="${art + id}.webp" id="${id}">Picture of ${id}</a></p>`,
  );
  await plain(page, `<div data-viewer data-address="photo">${links.join('')}</div>`);
  const dialog = page.locator('dialog');
  const caption = dialog.locator('[data-part="slide"]:not([inert]) [data-part="caption"]');
  const hash = () => page.evaluate(() => location.hash);
  await page.locator('#dawn').click();
  await expect(caption, 'the words of the link').toHaveText('Picture of dawn');
  await expect.poll(hash).toBe('#photo=dawn');
  await page.keyboard.press('ArrowRight');
  await expect.poll(hash).toBe('#photo=dusk');
  await page.goBack();
  await expect(dialog).toBeHidden();
  expect(await hash(), 'one step back for all pictures').toBe('');
  await page.goForward();
  await expect(caption).toHaveText('Picture of dusk');
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect.poll(hash).toBe('');
  // The page can move the open link and set its new index in the same turn.
  const restoration = () => page.evaluate(() => history.scrollRestoration);
  const before = await restoration();
  await page.locator('#dawn').click();
  await expect.poll(hash).toBe('#photo=dawn');
  await page.locator('[data-viewer]').evaluate((group) => {
    group.prepend(group.querySelector('#dusk').parentElement);
    group.dispatchEvent(new CustomEvent('fui:set-view', { detail: { index: 2 } }));
  });
  await expect(dialog.locator('[data-part="count"]')).toHaveText('3 of 3');
  await expect(caption).toHaveText('Picture of dawn');
  await page.locator('#dawn').evaluate((link) => (link.id = 'sunrise'));
  await expect.poll(hash).toBe('#photo=sunrise');
  await page.locator('#sunrise').evaluate((link) => (link.dataset.value = 'morning'));
  await expect.poll(hash).toBe('#photo=morning');
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect.poll(hash).toBe('');
  await expect.poll(restoration).toBe(before);
  // Somebody has sent it.
  await page.goto(page.url() + '#photo=sunset');
  await page.reload();
  await expect(caption).toHaveText('Picture of sunset');
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(page.locator('#sunset')).toBeFocused();
  // Without the script the link leads to the picture.
  await page.locator('[data-viewer]').evaluate((group) => group.removeAttribute('data-viewer'));
  await page.locator('#dawn').click();
  await expect(page).toHaveURL(/dawn\.webp$/);
  // A page replacement can take away the whole focus trail, including the original body.
  await plain(
    page,
    '<div data-viewer><a href="/examples/html/art/crossing.webm">Crossing</a></div>',
  );
  await page.getByText('Crossing', { exact: true }).click();
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  const clip = await page.locator('video').elementHandle();
  await page.evaluate(() => document.body.replaceWith(document.createElement('body')));
  await expect.poll(() => clip.evaluate((el) => el.paused && !el.hasAttribute('src'))).toBe(true);
}

/** The state is the app's. It does not want the last picture, and it hears only what it does not know. */
async function checkHeld({ page }) {
  const scene = await mount(
    { page },
    `const [index, setIndex] = useState(null);
     window.show = (next) => change(() => setIndex(next));
     const items = ['sunset', 'dawn', 'dusk'].map((value) => {
       const file = '/examples/html/art/' + value + '.webp';
       return { value, title: value, src: file, full: file };
     });
     return (
       <Gallery label="Held" viewer items={items} index={index}
         viewerActions={(picture) => <Button onClick={() => said.push('cover ' + picture.value)}>Use as cover</Button>}
         onIndexChange={(next) => { said.push(next); if (next !== 2) setIndex(next); }} />
     );`,
  );
  const { dialog, count } = partsOf(scene.locator('[data-fui="gallery"]'));
  await page.evaluate(() => window.show(0));
  await expect(count).toHaveText('1 of 3');
  await dialog.getByRole('button', { name: 'Use as cover' }).click();
  await page.keyboard.press('ArrowRight');
  await expect(count).toHaveText('2 of 3');
  await page.keyboard.press('ArrowRight');
  await expect.poll(() => said(page)).toEqual(['cover sunset', 1, 2]);
  await expect(count).toHaveText('2 of 3');
  await page.evaluate(() => window.show(null));
  await expect(dialog).toBeHidden();
  await page.evaluate(() => window.show(1));
  await expect(count).toHaveText('2 of 3');
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  expect(await said(page)).toEqual(['cover sunset', 1, 2, null]);
}

export default {
  async gallery(tools) {
    await checkSteps(tools);
    await checkDrag(tools);
    await checkTouch(tools, 'overview', touchPictures);
    await checkTouch(tools, 'photographs-and-video', touchVideo);
    await checkFlight(tools);
    await checkFailure(tools);
    await checkVideo(tools);
    await checkArticle(tools);
    await (tools.mode === 'React' ? checkHeld : checkAddress)(tools);
  },
};
