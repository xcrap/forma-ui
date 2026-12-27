import type { land } from './landed.js';
import { made } from '../enhance.js';
import { fileSize } from '../file-size.js';
import { localeOf } from '../locale.js';
import { speak } from '../voice.js';
import { word } from '../words.js';
import {
  Again,
  Changed,
  discard,
  Refused,
  sendParts,
  type RequestSettings,
  type TransferState,
} from './send-parts.js';
import { glyph, part } from './shared.js';

type State = TransferState | 'waiting' | 'paused' | 'error' | 'done';
interface Job {
  file: File;
  row: HTMLLIElement;
  state?: State;
  shown?: State;
  sent: number;
  url?: string;
  message?: string;
  lost?: boolean;
  own?: AbortController;
  control?: HTMLButtonElement;
  bar?: HTMLProgressElement;
}
interface QueueOptions {
  list: HTMLElement;
  settings(file: File): RequestSettings;
  isNew(file: File): boolean | undefined;
  finished(file: File, row: HTMLLIElement, value: string): void;
  changed(): void;
  /** Handed over, because a file that two parts import would become a request of its own. */
  land: typeof land;
}

const displayed: Partial<Record<State, string>> = {
  sending: 'uploading',
  again: 'uploading',
  offline: 'uploading',
};
const PART_SIZE = 5 * 1024 * 1024;
const AT_ONCE = 3;

/**
 * Files on their way to the server, a few at once: a bar, a button to pause and one to try again in
 * the row of each, and one line for all of them. `settings` returns the headers and credentials for a
 * request, and `isNew` whether the page has made this file itself. `finished` gets a file with what
 * the server calls it, and `changed` hears each time one moves on or stops.
 */
export function uploadQueue(
  root: HTMLElement,
  { list, settings, isNew, finished, changed, land }: QueueOptions,
) {
  const doc = root.ownerDocument;
  const win = doc.defaultView!;
  const life = new AbortController();
  const locale = localeOf(root);
  const percent = new Intl.NumberFormat(locale, { style: 'percent' });
  const size = (bytes: number) => fileSize(bytes, locale);
  const jobs = new Map<File, Job>();
  // Those since the line for all of them has started, also the ones that are there by now.
  const batch = new Set<Job>();
  const isActive = ({ state }: Job) =>
    state === 'waiting' || (state !== undefined && state in displayed);
  const active = () => Array.from(jobs.values()).filter(isActive);
  const inState = (state: State) => Array.from(batch).filter((job) => job.state === state);

  function button(job: Job, name: string, label: string, content: string) {
    const node = part(doc, 'button', name, content);
    node.type = 'button';
    node.setAttribute('aria-label', word(root, label, { name: job.file.name }));
    return node;
  }
  /** Takes the place of the last button in the row, and gives the focus on if that one had it. */
  function setButton(job: Job, node?: HTMLButtonElement) {
    const { row, control } = job;
    const remove = row.querySelector<HTMLButtonElement>(':scope > [data-part="remove"]')!;
    if (control === node) return;
    const focused = control?.contains(doc.activeElement) ?? false;
    if (node) remove.before(node);
    if (focused) (node ?? remove).focus();
    control?.remove();
    job.control = node;
  }
  function show(job: Job) {
    const { file, row, state } = job;
    const meta = row.querySelector<HTMLElement>(':scope > small')!;
    const share = file.size ? job.sent / file.size : 0;
    row.dataset.size ??= meta.textContent;
    row.dataset.state = displayed[state!] ?? state;
    const text = {
      waiting: () => word(root, 'waitingLabel'),
      // It is only whole when the server has said so.
      sending: () => percent.format(Math.floor(Math.min(share, 0.99) * 100) / 100),
      again: () => word(root, 'againLabel'),
      offline: () => word(root, 'offlineLabel'),
      paused: () => word(root, 'pausedLabel'),
      error: () => job.message!,
      done: () => row.dataset.size!,
    }[state!]();
    if (meta.textContent !== text) meta.textContent = text;
    if (state === 'error' || state === 'done') {
      if (state === 'done' && job.bar) land(root, row, meta, job.bar);
      else job.bar?.remove();
      job.bar = undefined;
    } else {
      if (!job.bar) {
        job.bar = doc.createElement('progress');
        job.bar.max = 1;
        job.bar.setAttribute('aria-label', file.name);
      }
      if (job.bar.parentNode !== row) row.append(job.bar);
      job.bar.value = share;
    }
    if (job.shown === state && job.control?.parentNode === row) return;
    job.shown = state;
    // One that waits again keeps the button that somebody has just pressed, and with it the focus.
    if (state === 'done') setButton(job);
    else if (state === 'error') {
      const retry = button(job, 'retry', 'retryFileLabel', word(root, 'retryLabel'));
      retry.addEventListener('click', () => resume([job]));
      setButton(job, retry);
    } else if (state !== 'waiting') {
      const stopped = state === 'paused';
      const toggle =
        job.control?.dataset.part === 'pause' && job.control.parentNode === row
          ? job.control
          : button(job, 'pause', 'pauseLabel', '');
      toggle.setAttribute(
        'aria-label',
        word(root, stopped ? 'continueLabel' : 'pauseLabel', { name: file.name }),
      );
      toggle.replaceChildren(glyph(doc, stopped ? 'play' : 'pause'));
      toggle.onclick = () => (stopped ? resume([job]) : pause([job]));
      setButton(job, toggle);
    }
  }

  // The line for all of them, once there is more than one.
  const summary = made(part(doc, 'div', 'summary'));
  const [count, bytes, failed, all] = [
    part(doc, 'span', 'count'),
    part(doc, 'span', 'bytes'),
    part(doc, 'span', 'failed'),
    part(doc, 'button', 'all'),
  ];
  const whole = doc.createElement('progress');
  whole.max = 1;
  all.type = 'button';
  summary.append(count, bytes, failed, all, whole);
  function sum() {
    if (batch.size < 2) return summary.remove();
    if (!summary.isConnected) list.before(summary);
    const files = Array.from(batch);
    const done = inState('done').length;
    const errors = inState('error').length;
    const total = files.reduce((all, { file }) => all + file.size, 0);
    const sent = files.reduce(
      (all, job) => all + (job.state === 'done' ? job.file.size : job.sent),
      0,
    );
    const over = done === files.length;
    const set = (node: HTMLElement, text: string) =>
      node.textContent === text || (node.textContent = text);
    set(
      count,
      over
        ? word(root, 'uploadedManyLabel', { count: done })
        : word(root, 'sumLabel', { done, count: files.length }),
    );
    set(
      bytes,
      over ? size(total) : word(root, 'bytesLabel', { sent: size(sent), total: size(total) }),
    );
    set(failed, errors ? word(root, 'failedManyLabel', { count: errors }) : '');
    failed.hidden = !errors;
    whole.setAttribute('aria-label', count.textContent);
    whole.value = total ? sent / total : 0;
    whole.hidden = all.hidden = over;
    const running = active().length;
    const label = running ? 'pauseAll' : inState('paused').length ? 'continueAll' : 'retryAll';
    set(all, word(root, label + 'Label'));
    summary.toggleAttribute('data-paused', !running);
  }
  all.addEventListener('click', () => {
    const running = active();
    if (running.length) pause(running);
    else resume([...inState('paused'), ...inState('error')]);
  });

  // The browser asks before the page goes. It is only told to while something would be lost, because
  // a page that listens for it is not kept for the Back button.
  let guard: boolean | undefined;
  const ask = (event: BeforeUnloadEvent) => event.preventDefault();
  function look() {
    sum();
    const running = active().length > 0;
    if (running && !guard) win.addEventListener('beforeunload', ask);
    if (!running && guard) win.removeEventListener('beforeunload', ask);
    guard = running;
    changed();
  }

  // What is read out: that they start, that they are there, and what has failed. Several at the same
  // moment are one sentence.
  const news = { started: new Set<Job>(), failed: new Set<Job>() };
  let telling: number | undefined;
  let arrived: Job[] = [];
  function tell(kind: keyof typeof news, job: Job) {
    news[kind].add(job);
    telling ??= win.setTimeout(() => {
      telling = undefined;
      const [started, failures] = [news.started, news.failed].map((set) => {
        const jobs = Array.from(set);
        set.clear();
        return jobs;
      });
      if (started.length) say('uploadingLabel', started);
      if (failures.length === 1) speak(root, failures[0].file.name + ': ' + failures[0].message);
      else if (failures.length) say('notUploadedLabel', failures);
    }, 300);
  }
  const say = (label: string, jobs: Job[]) =>
    speak(root, word(root, label, { count: jobs.length, name: jobs[0].file.name }));
  function sayArrived() {
    if (!arrived.length || active().length) return;
    say(arrived.length > 1 ? 'uploadedManyLabel' : 'uploadedLabel', arrived);
    arrived = [];
  }

  function set(job: Job, state: State) {
    if (job.state === state) return;
    job.state = state;
    show(job);
    look();
  }
  function run(job: Job) {
    const { file } = job;
    const own = new AbortController();
    job.own = own;
    set(job, 'sending');
    const { uploadUrl, partSize } = root.dataset;
    sendParts(file, {
      url: new URL(uploadUrl!, doc.baseURI).href,
      known: job.url,
      partSize: Number(partSize) || PART_SIZE,
      fresh: isNew(file),
      signal: own.signal,
      settings: () => settings(file),
      progress(bytes) {
        // What is sent twice does not count twice, and the bar never goes back for it.
        if (own.signal.aborted || bytes <= job.sent) return;
        job.sent = bytes;
        show(job);
        sum();
      },
      state: (state) => own.signal.aborted || set(job, state),
      place(url) {
        // The server has nothing of it any more.
        if (job.url && !url) job.sent = 0;
        job.url = url;
      },
    })
      .then(
        (value) => {
          if (own.signal.aborted) return;
          job.sent = file.size;
          jobs.delete(file);
          arrived.push(job);
          set(job, 'done');
          finished(file, job.row, value);
          sayArrived();
        },
        (error) => {
          if (own.signal.aborted) return;
          job.lost = false;
          if (error instanceof Changed) job.message = word(root, 'changedLabel');
          else if (error instanceof Refused)
            job.message =
              error.message || word(root, error.status === 413 ? 'tooLargeLabel' : 'failedLabel');
          else {
            // Anything else is a fault in the page, such as headers that are no JSON.
            job.lost = error instanceof Again;
            if (!job.lost) reportError(error);
            job.message = word(root, job.lost ? 'lostLabel' : 'failedLabel');
          }
          tell('failed', job);
          set(job, 'error');
          sayArrived();
        },
      )
      .finally(pump);
  }
  function pump() {
    if (life.signal.aborted) return;
    const most = Math.max(1, Number(root.dataset.parallel) || AT_ONCE);
    let running = active().filter(({ state }) => state !== 'waiting').length;
    for (const job of Array.from(jobs.values())) {
      if (running >= most) break;
      if (job.state !== 'waiting') continue;
      running++;
      run(job);
    }
  }
  function pause(some: Job[]) {
    for (const job of some) {
      job.own?.abort();
      set(job, 'paused');
    }
    pump();
  }
  function resume(some: Job[]) {
    for (const job of some) set(job, 'waiting');
    pump();
  }
  // Those that have failed because nobody has answered.
  win.addEventListener('online', () => resume(inState('error').filter(({ lost }) => lost)), {
    signal: life.signal,
  });

  return {
    add(file: File, row: HTMLLIElement) {
      const known = jobs.get(file);
      if (known) {
        // The list was drawn again.
        Object.assign(known, { row, shown: undefined, control: undefined, bar: undefined });
        return show(known);
      }
      if (!jobs.size) batch.clear();
      const job: Job = { file, row, state: undefined, sent: 0 };
      jobs.set(file, job);
      batch.add(job);
      set(job, 'waiting');
      tell('started', job);
      pump();
    },
    /** Files that are not in the list any more. */
    keep(files: readonly File[]) {
      for (const [file, job] of jobs) {
        if (files.includes(file)) continue;
        job.own?.abort();
        jobs.delete(file);
        batch.delete(job);
        // Only what is not whole: the page may have taken the others already.
        if (job.url) discard(job.url, () => settings(file));
        job.state = undefined;
        look();
        pump();
      }
      for (const job of batch)
        if (job.state === 'done' && !job.row.isConnected && batch.delete(job)) sum();
    },
    dispose() {
      life.abort();
      win.clearTimeout(telling);
      win.removeEventListener('beforeunload', ask);
      for (const { own } of jobs.values()) own?.abort();
      summary.remove();
    },
  };
}
