import { execFileSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect as plain } from '@playwright/test';
import { inChromium } from './engine.mjs';

/**
 * How long a check waits for a page, in milliseconds. Several pages work at the same time here, on
 * machines that can be busy, so this only says that something will never happen. How fast a page is
 * belongs to check-loading.
 */
export const patience = 30_000;

export const expect = plain.configure({ timeout: patience });

// The deadline must not keep Node running after the last page closes.
async function inTime(promise, time) {
  let timer;
  try {
    const deadline = new Promise((resolve) => {
      timer = setTimeout(resolve, time);
    });
    return await Promise.race([promise, deadline]);
  } catch {
    return undefined;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * How much of a processor the parts of the browser take, the busiest first. A page that stands still
 * without a script is either going around in circles inside the browser, or waits for something.
 */
async function busiest(page) {
  const session = await page.context().browser().newBrowserCDPSession();
  const read = async () => {
    const { processInfo } = await session.send('SystemInfo.getProcessInfo');
    return new Map(processInfo.map(({ id, type, cpuTime }) => [`${type} ${id}`, cpuTime]));
  };
  const before = await read();
  await new Promise((resolve) => setTimeout(resolve, 2_000));
  return Array.from(await read(), ([name, time]) => [name, (time - (before.get(name) ?? time)) / 2])
    .sort(([, one], [, other]) => other - one)
    .slice(0, 3)
    .map(([name, share]) => `${name} at ${Math.round(share * 100)} %`)
    .join(', ');
}

/** Where each part of the browser stands still, in files to read afterwards. Only macOS can tell. */
async function stacks(page) {
  if (process.platform !== 'darwin') return '';
  const session = await page.context().browser().newBrowserCDPSession();
  const { processInfo } = await session.send('SystemInfo.getProcessInfo');
  const folder = mkdtempSync(join(tmpdir(), 'forma-frozen-'));
  for (const { id, type } of processInfo)
    try {
      const file = join(folder, `${type}-${id}.txt`);
      execFileSync('sample', [String(id), '1', '-mayDie', '-file', file], { stdio: 'ignore' });
    } catch {
      // One that has ended since.
    }
  return ', see ' + folder;
}

/**
 * Looks at every page of a browser now and then, also at those that a check opens for itself. Tells
 * of the first one that does not answer, with what the browser was doing. Ends with the browser.
 */
export function lookOut(browser) {
  if (!inChromium) return;
  let isBusy = false;
  const timer = setInterval(async () => {
    if (isBusy) return;
    isBusy = true;
    const pages = browser.contexts().flatMap((context) => context.pages());
    const silent = await Promise.all(
      pages.map(async (page) => {
        const answer = page.evaluate(() => true).catch(() => true);
        return !(await inTime(answer, 15_000)) && !page.isClosed() && page;
      }),
    );
    const page = silent.find(Boolean);
    if (page) {
      clearInterval(timer);
      const busy = await inTime(busiest(page), 5_000);
      console.log(
        `No answer in 15 s from ${page.url()} (${busy})${await inTime(stacks(page), 60_000)}`,
      );
    }
    isBusy = false;
  }, 3_000);
  timer.unref();
  browser.once('disconnected', () => clearInterval(timer));
}

/** Follows a page, to tell what it was doing in case it stops to answer. */
export async function watch(page) {
  const session = inChromium && (await page.context().newCDPSession(page));
  // Only a page that had this before it froze can be stopped in the middle of its work.
  if (session) await session.send('Debugger.enable', { maxScriptsCacheSize: 0 });
  return {
    /** Nothing, or which code a frozen page is running, or that it draws nothing any more. */
    async frozen() {
      const answer = (ask) =>
        inTime(
          page.evaluate(ask).catch(() => true),
          10_000,
        );
      if (await answer(() => true)) {
        if (await answer(() => new Promise((done) => requestAnimationFrame(() => done(true)))))
          return;
        const state = await inTime(
          page.evaluate(() => [
            document.visibilityState,
            document.getAnimations().length + ' animations',
            document.querySelectorAll('iframe').length + ' frames',
          ]),
          5_000,
        );
        return `answers and draws nothing any more: ${state} (${await inTime(busiest(page), 5_000)})`;
      }
      if (!session) return 'froze';
      const paused = new Promise((resolve) => session.once('Debugger.paused', resolve));
      session.send('Debugger.pause').catch(() => {});
      const place = await inTime(paused, 5_000);
      if (!place) {
        const busy = await inTime(busiest(page), 5_000);
        return `froze, and no script was running (${busy})${await inTime(stacks(page), 60_000)}`;
      }
      const steps = place.callFrames.slice(0, 12).map(({ functionName, url, location }) => {
        const file = url.split('/').pop() || 'inline';
        return `${functionName || '(anonymous)'} ${file}:${location.lineNumber + 1}:${location.columnNumber + 1}`;
      });
      return 'froze in\n  ' + steps.join('\n  ');
    },
  };
}

/** Closes a page, also one that does not answer any more. */
export const leave = (page) => inTime(page.close(), 10_000);

/**
 * Follows what a page asks for, from before it opens. The function that comes back waits until all of
 * it has arrived and nothing was asked for in half a second. The `networkidle` of Playwright stands
 * for the same, but on a page with frames it now and then never comes.
 */
export function quietOf(page) {
  const open = new Set();
  let last = 0;
  page.on('request', (request) => {
    open.add(request);
    last = Date.now();
  });
  for (const end of ['requestfinished', 'requestfailed'])
    page.on(end, (request) => {
      open.delete(request);
      last = Date.now();
    });
  return async () => {
    last = Date.now();
    await expect
      .poll(() => !open.size && Date.now() - last > 500, {
        message: 'All files of ' + page.url(),
        intervals: [501, 50],
      })
      .toBe(true);
  };
}
