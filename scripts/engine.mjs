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
  /loading dynamically imported module|Importing a module script failed|NS_ERROR_FAILURE|^ResizeObserver loop/.test(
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

export async function launch() {
  const browser = await engines[engine].launch({
    channel: process.env.PLAYWRIGHT_CHANNEL || undefined,
  });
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
