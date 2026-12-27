import { chromium, firefox, webkit } from '@playwright/test';

const engines = { chromium, firefox, webkit };

/** The browser of the checks. `PLAYWRIGHT_BROWSER=firefox` or `webkit` runs them in another one. */
export const engine = process.env.PLAYWRIGHT_BROWSER || 'chromium';
if (!Object.hasOwn(engines, engine))
  throw new Error('PLAYWRIGHT_BROWSER is one of ' + Object.keys(engines).join(', '));

/**
 * A finger that moves, an input method, a frozen page: all that goes through a session with the
 * browser itself, which only Chromium has. In the others these steps are left out.
 */
export const inChromium = engine === 'chromium';

/**
 * What Firefox and Safari report without a fault: a page that was left while its code was still on
 * its way, and a size that is only measured in the next frame. Chromium says nothing then, and it
 * reports a part that is really missing.
 */
export const isHarmless = (text) =>
  !inChromium &&
  /loading dynamically imported module|Importing a module script failed|NS_ERROR_FAILURE|preloaded using link preload but not used|character encoding of the document was not declared|download failed .*status=2152398850|^ResizeObserver loop/.test(
    text,
  );

/** An event that a check makes loses its clipboard in Firefox. A real one has it. */
function keepClipboard() {
  const { ClipboardEvent } = window;
  window.ClipboardEvent = function (type, init) {
    const event = new ClipboardEvent(type, init);
    if (init?.clipboardData)
      Object.defineProperty(event, 'clipboardData', { value: init.clipboardData });
    return event;
  };
}

/**
 * Safari draws a frame that is out of view once in ten seconds, and Playwright waits for two frames
 * before it touches something in there. So the element comes into view first, as it does anyway a
 * moment later. And with Tab alone Safari passes buttons and links. It stops at them with Option.
 */
function followSafari(page) {
  const { prototype: locator } = page.locator('html').constructor;
  const { prototype: keyboard } = page.keyboard.constructor;
  const withOption = (key) => key.replace(/(?<!Alt\+)Tab$/, 'Alt+Tab');
  for (const name of ['click', 'dblclick', 'hover', 'tap', 'check', 'uncheck', 'dragTo']) {
    const plain = locator[name];
    locator[name] = async function (...given) {
      await this.scrollIntoViewIfNeeded({ timeout: given.at(-1)?.timeout });
      return plain.apply(this, given);
    };
  }
  locator.scrollIntoViewIfNeeded = function (options) {
    return this.evaluate((node) => node.scrollIntoViewIfNeeded(), undefined, options);
  };
  for (const keys of [locator, keyboard]) {
    const plain = keys.press;
    keys.press = function (key, ...rest) {
      return plain.call(this, withOption(key), ...rest);
    };
  }
}

/**
 * Types the parts of a native date or time. Safari stays in a part until a key goes on, and the
 * others go on by themselves.
 */
export async function typeParts(page, ...parts) {
  for (const [index, part] of parts.entries()) {
    if (index && engine === 'webkit') await page.keyboard.press('ArrowRight');
    await page.keyboard.type(part);
  }
}

/**
 * Starts Chrome. Every check that needs it comes through here, because without the switch below a
 * page can stop for good now and then on the machines of GitHub.
 *
 * Where Chrome draws without a graphics card, it draws what is just out of view in a job of the
 * lowest priority. When other work wants its place, that job can end without a word to the one that
 * shows the page, which then waits forever: https://issues.chromium.org/issues/590693531. With the
 * switch nothing is drawn in such a job. It can go once a Chrome with the repair is in use here.
 * Playwright's default headless shell on macOS also uses software rasterization (SwiftShader).
 * Leave explicitly selected Mac browsers alone.
 */
export const launchChrome = ({
  args = [],
  channel = process.env.PLAYWRIGHT_CHANNEL || undefined,
  ...options
} = {}) => {
  const macShell = process.platform === 'darwin' && !channel && options.headless !== false;
  return chromium.launch({
    channel,
    ...options,
    args:
      process.platform === 'linux' || macShell ? ['--disable-best-effort-tasks', ...args] : args,
  });
};

export async function launch() {
  if (inChromium) return launchChrome();
  const browser = await engines[engine].launch();
  if (engine === 'webkit') {
    const page = await browser.newPage();
    followSafari(page);
    await page.close();
  }
  if (engine !== 'firefox') return browser;
  // The rest of a phone, its size and its touch, works there. This one option is refused.
  for (const open of ['newContext', 'newPage']) {
    const plain = browser[open].bind(browser);
    browser[open] = async ({ isMobile, ...options } = {}) => {
      const opened = await plain(options);
      await opened.addInitScript(keepClipboard);
      return opened;
    };
  }
  return browser;
}
