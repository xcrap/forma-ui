import { byKey } from '../by-key.js';
import { made } from '../enhance.js';
import { localeOf } from '../locale.js';
import { mediaTime } from '../media-time.js';
import { play, timeOf } from '../motion.js';
import { part } from '../part.js';
import { roll } from '../roll.js';
import { speak } from '../voice.js';
import { word } from '../words.js';
import { LAST, secondsOf, startsWithOne, timerFace, timerMarks } from './timer-face.js';

/** The times are in milliseconds. */
interface Clock {
  total: number;
  /** What was left at the moment `since`. */
  rest: number;
  /** From when on it runs, on the clock on the wall. 0 while it does not. */
  since: number;
  /** It has run before, so without running it is paused and not new. */
  begun: boolean;
  /** What the page and the script last agreed on. */
  known: Record<string, string | undefined>;
}
type State = 'ready' | 'running' | 'paused' | 'done';

const NS = 'http://www.w3.org/2000/svg';
// setTimeout cannot count further than this, and would be over at once.
const LONGEST = 2 ** 31 - 1;
// A timer that is mounted again goes on, as after another language of the page.
const clocks = new WeakMap<Element, Clock>();

/** What a page says to it, each as an attribute that starts with `data-`. */
const said = ['duration', 'left', 'running', 'count', 'face'] as const;
const saidBy = ({ dataset }: HTMLElement): Clock['known'] =>
  Object.fromEntries(said.map((name) => [name, dataset[name]]));

type Shape = [name: string, kind: string, attributes: Record<string, string | number>];
function drawing(doc: Document, name: string, shapes: Shape[], viewBox?: string) {
  const svg = doc.createElementNS(NS, 'svg');
  svg.dataset.part = name;
  if (viewBox) svg.setAttribute('viewBox', viewBox);
  for (const [part, kind, attributes] of shapes) {
    const shape = svg.appendChild(doc.createElementNS(NS, kind)) as SVGElement;
    shape.dataset.part = part;
    for (const [name, value] of Object.entries(attributes)) shape.setAttribute(name, String(value));
  }
  return svg;
}

/** The same elements as in timer.tsx, which draws them on the server. */
function drawRing(doc: Document, isInline: boolean) {
  const ring = part(doc, 'span', 'ring');
  ring.setAttribute('aria-hidden', 'true');
  const marks = (name: string) =>
    drawing(doc, name, [['marks', 'path', { d: timerMarks }]], '-50 -50 100 100');
  const line: Shape[] = [
    ['rail', 'circle', {}],
    ['arc', 'circle', { pathLength: 60 }],
  ];
  if (!isInline) {
    const left = part(doc, 'span', 'left');
    const wave = part(doc, 'span', 'wave');
    wave.append(marks('full'));
    left.append(marks('full'), wave);
    ring.append(marks('gone'), left);
    line.push(
      ['closing', 'circle', { pathLength: 60 }],
      ['hand', 'line', { x1: '50%', x2: '50%', y1: 0, y2: '50%' }],
    );
  }
  ring.append(drawing(doc, 'line', line));
  return ring;
}

/** "10 minutes", or "1 min, 30 sec", in the language of the page. */
function inWords(root: HTMLElement, all: number) {
  const parts = {
    hours: Math.floor(all / 3600),
    minutes: Math.floor(all / 60) % 60,
    seconds: all % 60,
  };
  const style = Object.values(parts).filter(Boolean).length > 1 ? 'short' : 'long';
  try {
    return new Intl.DurationFormat(localeOf(root), { style }).format(parts);
  } catch {
    return mediaTime(all);
  }
}

/**
 * Counts from a point in time, so it is right after a sleep, in a hidden tab and on a slow page. It
 * wakes up once a second, and never while it does not run.
 */
export function enhanceTimer(root: HTMLElement) {
  const find = (name: string) => root.querySelector<HTMLElement>(`:scope > [data-part="${name}"]`);
  const time = find('time') as HTMLTimeElement | null;
  if (!time) return () => {};
  const doc = root.ownerDocument;
  const isInline = root.dataset.layout === 'inline';
  const life = new AbortController();
  const { signal } = life;
  const ring = find('ring') ?? made(drawRing(doc, isInline));
  if (!ring.parentNode) root.prepend(ring);
  // What stands in the place of the words of the page: "Paused" or "10 minutes", "Done" and its tick.
  const [status, done, tick] = ['status', 'done', 'check'].map((name) =>
    made(part(doc, 'span', name)),
  );
  if (!isInline) root.append(status!, done!, tick!);

  const clock = clocks.get(root) ?? { total: 0, rest: 0, since: 0, begun: false, known: {} };
  clocks.set(root, clock);
  let shown: (ReturnType<typeof timerFace> & { state: State; total: number }) | undefined;
  let timer: number | undefined;
  let stop = () => {};
  let isNear = false;
  /** How much later the ring sets off than the digits, where a wave has to arrive first. */
  let late: string | undefined;

  function left(now = Date.now()) {
    const { rest, since } = clock;
    // Somebody can set the clock of the system back.
    return since ? Math.max(0, rest - Math.max(0, now - since)) : rest;
  }

  const say = (words: string) => {
    if (root.closest('[aria-hidden="true"]')) return;
    const ids = root.getAttribute('aria-labelledby')?.split(/\s+/) ?? [];
    const named = ids.map((id) => doc.getElementById(id)?.textContent).join(' ');
    const name = named || root.getAttribute('aria-label') || find('label')?.textContent;
    speak(root, [name?.trim(), words].filter(Boolean).join(': '));
  };

  /** The page wrote "of 10:00", and by now it is 11:00. */
  function rename(before: string, now: string) {
    const note = find('note');
    // 5:00 is also the end of 25:00.
    const alone = (time: string) => new RegExp(`(?<![\\d:])${time}(?![\\d:])`);
    const texts = note && doc.createTreeWalker(note, NodeFilter.SHOW_TEXT);
    while (texts?.nextNode()) {
      const text = texts.currentNode as Text;
      // Unless the page has written it anew already, as React does.
      if (!alone(now).test(text.data)) text.data = text.data.replace(alone(before), now);
    }
  }

  function draw() {
    clearTimeout(timer);
    const wasRunning = clock.since > 0;
    const now = Date.now();
    const rest = left(now);
    // It counts on from here, so a clock that is set back costs a second and not an hour.
    if (wasRunning) [clock.rest, clock.since] = [rest, rest && now];
    const isRunning = clock.since > 0;
    const seconds = Math.ceil(rest / 1000);
    const total = Math.round(clock.total / 1000);
    const { count, face, layout } = root.dataset;
    const state: State =
      total && !rest ? 'done' : isRunning ? 'running' : clock.begun ? 'paused' : 'ready';
    const before = shown;
    const next = timerFace({ total, left: seconds, isRunning, count, face, layout });
    shown = { ...next, state, total };
    const isBack = before?.state === 'done' && state !== 'done';

    // What was there from the start did not happen, what a key does is there at once, and out of
    // sight nothing has to move.
    const { top, bottom } = root.getBoundingClientRect();
    const isSeen = bottom > 0 && top < doc.defaultView!.innerHeight;
    root.toggleAttribute('data-instant', !before || byKey() || !isSeen);
    root.dataset.state = state;
    root.toggleAttribute('data-last', next.isLast);
    root.toggleAttribute('data-long', next.isLong);
    root.toggleAttribute('data-running', isRunning);
    clock.known = saidBy(root);

    const far = Math.abs(next.edge - (before?.edge ?? next.edge)) / 60;
    ring.toggleAttribute('data-far', far > 0.11);
    ring.style.setProperty('--_far', String(1 + far));
    // Back from the end, the ring opens first.
    ring.style.setProperty('--_late', late ?? (isBack ? 'var(--fui-duration-exit)' : '0s'));
    ring.style.setProperty('--_timer-edge', String(next.edge));
    late = undefined;

    time!.dateTime = `PT${next.value}S`;
    // The last digit stands alone, and leaves as it is.
    const text = state === 'done' && before?.isLast ? '0' : next.text;
    time!.toggleAttribute('data-one', startsWithOne(text));
    stop = roll(time!, text, { atOnce: !before || isBack });
    if (before && before.total !== total) rename(mediaTime(before.total), mediaTime(total));
    if (state === 'paused') status!.textContent = word(root, 'pausedLabel');
    if (state === 'done') {
      status!.textContent = inWords(root, total);
      done!.textContent = word(root, 'doneLabel');
    }

    // Nobody sees the seconds of a hidden page, so there only the end counts. A browser can be a
    // little early, and then it would show the same second again.
    const wait = doc.hidden ? rest : rest % 1000 || 1000;
    if (isRunning) timer = setTimeout(draw, Math.min(wait + 4, LONGEST));

    const wasNear = isNear;
    isNear = isRunning && total > LAST && seconds <= LAST;
    // It can also have ended while it was out of the page.
    const isOver = state === 'done' && (before ? before.state !== state : wasRunning);
    if (!before && !isOver) return;
    // A hold button has its words twice, and only the first ones tell the page.
    if (root.closest('[data-fui="hold-button"] > [data-part="fill"]')) return;
    if (isNear && !wasNear) say(word(root, 'lastLabel', { count: seconds }));
    if (before?.state === state && before.total === total) return;
    const tell = (type: string, detail: object | null) =>
      root.dispatchEvent(new CustomEvent(type, { bubbles: true, detail }));
    if (isOver) say(word(root, 'doneLabel'));
    tell('fui:timer-change', { state, left: seconds, duration: total });
    if (isOver) tell('fui:timer-done', null);
  }

  function set(rest: number, run = clock.since > 0) {
    clock.rest = Math.min(Math.max(0, rest), clock.total);
    clock.since = run ? Date.now() : 0;
    clock.begun ||= run;
    draw();
  }

  /** Takes over what the page has written. What the script wrote itself is known. */
  function follow(records = observer.takeRecords()) {
    const { known } = clock;
    const now = saidBy(root);
    // Only a page writes what is left. The same time once more sets the timer back to it.
    const isBack = records.some(({ attributeName }) => attributeName === 'data-left');
    const isNew = (name: string) =>
      now[name] !== known[name] || (isBack && name === 'left' && now.left !== undefined);
    if (!Object.keys(now).some(isNew)) return;
    let rest = left();
    let run = clock.since > 0;
    const total = Math.max(0, secondsOf(now.duration ?? now.left)) * 1000;
    if (total !== clock.total) {
      // Another length changes what is left, and not what is over. So one that has ended goes on
      // with what is added.
      const more = total - clock.total;
      if (more > 0 && clock.begun && !rest) run = true;
      else if (more > 0 && shown) ripple();
      rest += more;
      clock.total = total;
    }
    if (isNew('left')) {
      rest = secondsOf(now.left ?? now.duration) * 1000;
      clock.begun = false;
    }
    if (isNew('running')) {
      run = now.running !== undefined;
      // One that has ended starts over, as a video does. But "0 left" is what the page wants.
      if (run && !clock.since && !isNew('left')) rest ||= total;
    }
    set(rest, run);
  }
  const observer = new MutationObserver((records) => follow(records));

  /** The marks that are left rise in one wave from twelve o'clock on, and it pushes the hand on. */
  function ripple() {
    const wave = ring.querySelector<HTMLElement>('[data-part="wave"]');
    // One line has no marks that could rise.
    if (byKey() || !wave?.checkVisibility()) return;
    const time = timeOf(getComputedStyle(wave).transitionDuration);
    if (!time) return;
    const easing = 'cubic-bezier(0.3, 0.2, 0.6, 1)';
    let [run] = wave.getAnimations();
    if (!run) {
      // The marks in it stay where they are. Only the place that shows them goes round.
      const turns = [
        { rotate: '-36deg', opacity: 0 },
        { opacity: 1, offset: 0.1 },
        { opacity: 1, offset: 0.84 },
        { rotate: '360deg', opacity: 0 },
      ];
      run = play(wave, turns, time, easing);
      play(wave.firstElementChild!, { rotate: ['36deg', '-360deg'] }, time, easing);
    }
    const arrival = time * 0.75 * ((shown!.edge + 4) / 68);
    late = Math.max(0, arrival - Number(run.currentTime)) + 'ms';
  }

  const commands: Record<string, (value: string) => void> = {
    '--start': () => set(left() || clock.total, true),
    '--pause': () => set(left(), false),
    '--toggle': () => commands[clock.since ? '--pause' : '--start']!(''),
    '--restart'() {
      // It starts, also when it runs already, and the page hears it.
      if (clock.since) shown!.state = 'ready';
      set(clock.total, true);
    },
    '--reset'() {
      clock.begun = false;
      set(clock.total, false);
    },
    '--add'(value) {
      const more = secondsOf(value || '60');
      // A second is left of the whole, because a timer without a length is never over.
      root.dataset.duration = mediaTime(Math.max(1, clock.total / 1000 + more));
      follow();
    },
  };
  function obey(name: string, value = '') {
    // The page can have written something in the same moment, and that comes first.
    follow();
    commands[name]?.(value);
  }
  root.addEventListener(
    'command',
    (event) => {
      const { command, source } = event as CommandEvent;
      obey(command, (source as HTMLButtonElement | null)?.value);
    },
    { signal },
  );
  // Browsers from before the end of 2025 do not send commands.
  if (!('commandForElement' in HTMLButtonElement.prototype))
    root.getRootNode().addEventListener(
      'click',
      (event) => {
        const button = (event.target as Element).closest<HTMLButtonElement>('button[commandfor]');
        if (event.defaultPrevented || button?.getAttribute('commandfor') !== root.id) return;
        obey(button.getAttribute('command')!, button.value);
      },
      { signal },
    );
  doc.addEventListener('visibilitychange', draw, { signal });

  follow();
  if (!shown) draw();
  observer.observe(root, { attributeFilter: said.map((name) => 'data-' + name) });
  return () => {
    clearTimeout(timer);
    life.abort();
    observer.disconnect();
    stop();
    for (const element of [ring, status!, done!, tick!])
      if (element.hasAttribute('data-made')) element.remove();
  };
}
