import type {
  NotifyOptions,
  NotifyDismissReason,
  NotifyTone,
  NotifyOutcome,
  NotifyHandle,
  NotifyPromiseOptions,
} from '../../src/toast.js';
import { byKey } from './by-key.js';
import { made } from './enhance.js';
import { addStop, KEY } from './f6.js';
import { isLeaving } from './leave.js';
import { curveOf, play, timeOf } from './motion.js';
import { moveNode } from './move.js';
import { around, createFocusReturn, focusedIn, openLayers } from './overlay-state.js';
import { onSwipe } from './on-swipe.js';
import { speak } from './voice.js';
import { word } from './words.js';

type Complete = NotifyOptions & { duration: number; dismissible: boolean };
type SwipeSide = { vertical: boolean; sign: number };
interface Entry {
  element: HTMLElement;
  silent?: boolean;
  id?: string;
  key?: string;
  remaining?: number;
  lasting?: boolean;
  closing?: boolean;
  timer?: number;
  started?: number;
  onDismiss?: NotifyOptions['onDismiss'];
  meter?: HTMLProgressElement;
  glide?: Animation;
  /** It is on its way to another height. */
  growth?: Animation;
}

const LIMIT = 3;
// Who works with the keyboard or listens to the page needs longer to get to a button.
const TIME = 5000;
const TIME_TO_ACT = 20000;
/** A screen reader introduces a new page first, and would talk over the message. */
const SETTLED = 500;
// A timer cannot count further than this, and would be over at once.
const LONGEST = 2 ** 31 - 1;
const CONTROLS = 'button, a[href]';
/** A message that the server has written into a region, see enhanceToast(). */
export const WRITTEN = '[data-fui="toast-region"] > [data-fui="toast"]:not([data-made])';
/** A region that has only just come, here or in React. */
const NEW = 'data-new';
const toneIcons: Partial<Record<NotifyTone, string>> = {
  success: 'circle-check',
  warning: 'triangle-alert',
  danger: 'circle-alert',
  info: 'info',
};
const stacks = new WeakMap<HTMLElement, ReturnType<typeof createStack>>();
/** An empty file is no part of nothing, which is not a number that a bar can show. */
const shareOf = (progress?: number) => (Number.isFinite(progress) ? progress! : 0);
const keyOf = (message: string, { tone, description }: NotifyOptions) =>
  JSON.stringify([message, tone, description]);

/** Messages at the top grow downward, so there the newest comes first. */
const atTop = (region: HTMLElement) => region.dataset.position?.startsWith('top');

/**
 * After Back a browser can show the page that it has kept, with the messages of that time. What the
 * page brings later, as Turbo and htmx do, is new.
 */
const old = new WeakSet(keptPage() ? document.querySelectorAll<HTMLElement>(WRITTEN) : []);
function keptPage() {
  if (typeof document === 'undefined') return false;
  // Test environments without a browser do not have it.
  const [visit] = (performance.getEntriesByType?.('navigation') ??
    []) as PerformanceNavigationTiming[];
  return visit?.type === 'back_forward' && !visit.transferSize;
}

/** The queue of messages that belongs to one region. */
function createStack(region: HTMLElement) {
  const doc = region.ownerDocument;
  const win = doc.defaultView!;
  let entries: Entry[] = [];
  let host = region;
  let listeners: AbortController | undefined;
  let hovered = false;
  let focused = false;
  let paused = false;
  // The button in a message that has the focus, or had it when it was taken out of the page.
  let held: HTMLElement | null | undefined;
  let returnFocus: HTMLElement | null | undefined;
  // The one around it. Once that has closed, nothing in it can have the focus back.
  let dialog: HTMLDialogElement | null | undefined;
  const back = createFocusReturn(region, new AbortController().signal);
  // What has opened or closed since the messages were put on top, and the last of ours before that.
  const later = new Set<HTMLElement>();
  let below: HTMLElement | undefined;
  // A page swap can remove the region or a dialog without a close event.
  const removal = new win.MutationObserver((changes) => {
    if (!region.isConnected) {
      const gone = entries;
      entries = [];
      for (const entry of gone) {
        win.clearTimeout(entry.timer);
        entry.element.remove();
      }
      rest();
      for (const { closing, onDismiss } of gone) if (!closing) onDismiss?.('program');
      return;
    }
    // Messages do not go along with a sheet on its way out. Rows and fields use the same mark.
    const leaves = ({ type, target }: MutationRecord) =>
      type === 'attributes' && target.nodeName === 'DIALOG';
    if (!host.isConnected || changes.some(leaves)) follow();
    // The page can take a message out by itself, also the one that has the focus.
    const gone = entries.filter(({ element }) => !element.isConnected);
    const nowhere = !doc.activeElement || doc.activeElement === doc.body;
    if (nowhere && gone.some(({ element }) => held && element.contains(held))) {
      sync({ focus: false });
      goBack();
    }
    for (const entry of gone) close(entry);
  });
  // Its words break in other places when a phone is turned, or when the styles or letters are late.
  let front: HTMLElement | undefined;
  const resized = new win.ResizeObserver(measure);
  function watchRemoval() {
    removal.disconnect();
    if (!region.isConnected) return;
    for (const root of new Set([doc, region.getRootNode(), host.getRootNode()]))
      removal.observe(root, {
        childList: true,
        subtree: true,
        attributeFilter: ['data-leaving'],
      });
  }

  /**
   * The modal dialog on top. The document cannot list the ones in shadow roots, but the followed
   * ones are known, and any other has the focus.
   */
  function modalAbove() {
    let holder = doc.activeElement;
    while (holder?.shadowRoot?.activeElement) holder = holder.shadowRoot.activeElement;
    const followed = openLayers(doc).filter((element) => element.matches('dialog'));
    const others = [
      ...doc.querySelectorAll<HTMLDialogElement>('dialog[open]'),
      holder?.closest<HTMLDialogElement>('dialog[open]'),
    ];
    const known = new Set([...others.filter((dialog) => !followed.includes(dialog!)), ...followed]);
    const modals = [...known].filter((dialog): dialog is HTMLDialogElement => {
      try {
        // Another component's shadow root does not have the styles of a message.
        const styled = dialog?.getRootNode() === doc || dialog?.dataset.fui === 'dialog';
        if (!styled || isLeaving(dialog)) return false;
        return dialog.matches(':modal') && !around(region).includes(dialog);
      } catch {
        return false;
      }
    });
    return modals.findLast((dialog) => dialog.contains(focusedIn(dialog))) ?? modals.at(-1);
  }

  function watch(target: HTMLElement, signal: AbortSignal) {
    target.addEventListener('pointerenter', () => sync({ hover: true }), { signal });
    // A finger that lifts has not lost interest. A tap somewhere else says so.
    target.addEventListener(
      'pointerleave',
      ({ pointerType }) => pointerType === 'touch' || sync({ hover: false }),
      { signal },
    );
    doc.addEventListener(
      'pointerdown',
      (event) => event.composedPath().includes(target) || sync({ hover: false }),
      { signal },
    );
    target.addEventListener(
      'focusin',
      (event) => {
        held = event.target as HTMLElement;
        if (event.relatedTarget && !target.contains(event.relatedTarget as Node)) {
          returnFocus = event.relatedTarget as HTMLElement;
          dialog = returnFocus.closest('dialog');
          back.remember(returnFocus);
        }
        // The press that closed one with a mouse is no interest in the others.
        sync({ focus: held.matches(':focus-visible') });
      },
      { signal },
    );
    target.addEventListener(
      'focusout',
      () => {
        sync({ focus: false });
        // Chrome says it just before it takes something out, and Safari does not say it then.
        queueMicrotask(() => {
          if (held?.isConnected && !host.contains(focusedIn(host))) held = undefined;
        });
      },
      { signal },
    );
  }

  /**
   * A modal dialog makes everything outside it inert, including the top layer. Messages move
   * into the dialog while it is open so they can still be read, hovered and dismissed.
   */
  function rehost() {
    const modal = region.isConnected && modalAbove();
    if (modal ? host.parentElement === modal : host === region) return false;
    const previous = host;
    if (modal) {
      host = made(doc.createElement('div'));
      Object.assign(host.dataset, region.dataset);
      modal.append(host);
      watch(host, listeners!.signal);
      // This event does not leave a shadow root.
      if (modal.getRootNode() !== doc) modal.addEventListener('close', follow, listeners);
    } else host = region;
    watchRemoval();
    for (const { element } of entries) insert(element);
    // They were here already, so they do not arrive a second time.
    for (const { element, closing } of entries)
      if (!closing) for (const arrival of element.getAnimations()) arrival.finish();
    if (previous !== region) previous.remove();
    // Without a message in it, it does not have to lie above anything.
    else if (region.matches(':popover-open')) region.hidePopover();
    return true;
  }
  function follow() {
    rehost();
    raise();
  }
  function insert(element: HTMLElement) {
    moveNode(host, element, atTop(region) ? host.firstChild : null);
  }

  /**
   * Reopening the popover puts the region above anything opened since. Only then, because a screen
   * reader can take it for a new one and read the whole pile again.
   */
  function raise() {
    if (!host.isConnected || host.contains(focusedIn(host))) return;
    host.popover = 'manual';
    // The document does not hear of what opens in a shadow root.
    const top = openLayers(doc).at(-1);
    const isUp = (element: HTMLElement) => element.matches(':popover-open, :modal, :fullscreen');
    if (host.matches(':popover-open')) {
      if ((!top || top === below) && ![...later].some(isUp)) return;
      host.hidePopover();
    }
    later.clear();
    below = top;
    host.showPopover();
  }

  function listen() {
    if (listeners) return;
    listeners = new AbortController();
    const { signal } = listeners;
    // Nobody sees what comes while another tab is in front, so its time starts later.
    paused = doc.hidden;
    watch(region, signal);
    watchRemoval();
    doc.addEventListener('visibilitychange', () => sync(), { signal });
    for (const type of ['beforetoggle', 'fullscreenchange'] as const)
      doc.addEventListener(
        type,
        ({ target }) => target !== host && later.add(target as HTMLElement),
        {
          signal,
          capture: true,
        },
      );
    for (const type of ['toggle', 'close'] as const) {
      doc.addEventListener(
        type,
        (event) => {
          if ((event.target as HTMLElement).matches?.('dialog')) follow();
        },
        { signal, capture: true },
      );
    }
    // A dialog that opens in a shadow root only shows by the focus it takes.
    doc.addEventListener('focusin', () => rehost() && raise(), { signal });
    addStop(doc, { holder: () => host, target: button, first: true }, signal);
  }

  /** Where F6 goes. */
  function button() {
    const buttons = Array.from(
      host.querySelectorAll<HTMLElement>(
        '[data-fui="toast"]:not([data-state]) :is(' + CONTROLS + ')',
      ),
    );
    // The last thing that can be undone comes before a message that only says something.
    if (atTop(region)) buttons.reverse();
    return buttons.findLast((button) => button.dataset.part === 'action') ?? buttons.at(-1);
  }

  function rest() {
    listeners?.abort();
    listeners = undefined;
    removal.disconnect();
    resized.disconnect();
    front = undefined;
    later.clear();
    hovered = focused = paused = false;
    held = returnFocus = undefined;
    if (host !== region) host.remove();
    host = region;
    region.removeAttribute('data-expanded');
    if (region.isConnected && region.matches(':popover-open')) region.hidePopover();
  }

  function sync({ hover = hovered, focus = focused } = {}) {
    hovered = hover;
    focused = focus;
    // A pile opens while it is of interest.
    if (host.hasAttribute('data-expanded') !== (hovered || focused))
      reflow(() => host.toggleAttribute('data-expanded', hovered || focused), neighborly());
    const next = hovered || focused || doc.hidden;
    if (next === paused) return;
    paused = next;
    for (const entry of entries) {
      if (paused) stop(entry);
      else start(entry);
    }
  }

  function start(entry: Entry) {
    if (paused || entry.closing || !(entry.remaining! > 0)) return;
    entry.started = win.performance.now();
    entry.timer = win.setTimeout(() => close(entry, 'timeout'), entry.remaining);
  }

  function stop(entry: Entry) {
    if (entry.timer === undefined) return;
    win.clearTimeout(entry.timer);
    entry.timer = undefined;
    // Leave a moment to react after the pointer moves away.
    entry.remaining = Math.max(1000, entry.remaining! - (win.performance.now() - entry.started!));
  }

  /** They go to a place beside their own. What a key asks for is there at once. */
  const neighborly = () => (byKey() ? undefined : 'ease-settle');

  /** Let the messages that stay glide to their new places. Without a curve they are there. */
  function reflow(change: () => void, curve?: 'ease' | 'ease-settle') {
    const topOf = ({ element }: Entry) => element.getBoundingClientRect().top;
    const before = new Map(entries.map((entry) => [entry, topOf(entry)]));
    // From where it is now, also when it was still on its way.
    for (const { glide } of entries) glide?.cancel();
    change();
    const stays = entries.find(({ closing }) => !closing);
    if (!curve || !host.isConnected || !stays) return;
    // Follow the toast's own transition, which reduced motion sets to zero.
    const style = win.getComputedStyle(stays.element);
    const duration = timeOf(style.transitionDuration, -1);
    if (!duration) return;
    const easing = curveOf(style, curve);
    // All of them are measured first, because each one that starts would have the page laid out again.
    const offsets = entries.map((entry) => before.get(entry)! - topOf(entry));
    for (const [index, entry] of entries.entries()) {
      const from = { transform: 'translateY(' + offsets[index] + 'px)' };
      if (offsets[index])
        entry.glide = play(entry.element, [from, { transform: 'none' }], duration, easing);
    }
  }

  /**
   * It says something else in place. It grows from the edge that it stands on and takes the others
   * along, and an outcome lands where the spinner was. What a key asks for is there at once.
   */
  function renew(entry: Entry, change: () => void) {
    const { element } = entry;
    const style = win.getComputedStyle(element);
    // Also half way.
    const from = parseFloat(style.blockSize);
    entry.growth?.cancel();
    entry.growth = undefined;
    element.removeAttribute('data-again');
    const [before] = element.children;
    change();
    const [first] = element.children;
    const content = element.querySelector<HTMLElement>(':scope > [data-part="content"]')!;
    const to = parseFloat(style.blockSize);
    // The last transition of a toast has the time for a neighbor, which is two thirds of the one
    // for making room.
    const slow = timeOf(style.transitionDuration, -1);
    if (byKey()) {
      for (const move of first.getAnimations()) if ('transitionProperty' in move) move.finish();
      return;
    }
    if (!slow || !element.isConnected) return;
    if (Math.abs(to - from) > 0.5)
      entry.growth = play(
        element,
        { blockSize: [from + 'px', to + 'px'], overflow: ['clip', 'clip'] },
        from < to ? slow * 1.5 : slow,
        curveOf(style, 'ease-settle'),
      );
    // A step on the way only says its number.
    if (first === before) return;
    const fade = [timeOf(style.transitionDuration), curveOf(style, 'ease')] as const;
    for (const part of new Set([first, content])) play(part, { opacity: [0.3, 1] }, ...fade);
    play(content, { translate: ['0 6px', '0 0'] }, ...fade);
    if (first !== content && !element.hasAttribute('data-loading'))
      play(first, { scale: [0.6, 1] }, slow * 1.5, curveOf(style, 'ease-spring'));
  }

  function remove(entry: Entry) {
    if (!entries.includes(entry)) return;
    win.clearTimeout(entry.timer);
    const hadFocus = entry.element.contains(focusedIn(entry.element));
    const drop = () => {
      entries = entries.filter((other) => other !== entry);
      entry.element.remove();
    };
    // The others have set off already, and must not start again on their way.
    if (entry.element.style.position) drop();
    else reflow(drop, neighborly());
    if (hadFocus) {
      const next = entries.findLast(({ closing }) => !closing);
      const button = next?.element.querySelector<HTMLElement>(CONTROLS);
      if (button) button.focus({ preventScroll: true });
      else goBack();
    }
    if (!entries.length) rest();
  }

  function close(entry: Entry, reason: NotifyDismissReason = 'program') {
    if (entry.closing || !entries.includes(entry)) return;
    win.clearTimeout(entry.timer);
    entry.closing = true;
    // It leaves all the same when the page makes a mistake here.
    try {
      entry.onDismiss?.(reason);
    } catch (problem) {
      reportError(problem);
    }
    entry.element.toggleAttribute('data-instant', byKey());
    if (!byKey() && entry.element.isConnected) makeWay(entry);
    entry.element.dataset.state = 'closing';
    measure();
    // Reading the animations applies the closing style; none means motion is off.
    const exits = entry.element.isConnected
      ? entry.element.getAnimations().filter((animation) => 'transitionProperty' in animation)
      : [];
    if (!exits.length) remove(entry);
    else Promise.allSettled(exits.map(({ finished }) => finished)).then(() => remove(entry));
  }

  /**
   * It fades where it stands, and the others close up in the meantime. A pile that is not open does
   * that by itself.
   */
  function makeWay({ element, growth }: Entry) {
    if (host.hasAttribute('data-stack') && !host.hasAttribute('data-expanded')) return;
    // It stays as tall as it is, also half way.
    growth?.pause();
    const { offsetTop: top, offsetLeft, offsetHeight, style } = element;
    const { inlineSize } = win.getComputedStyle(element);
    const below = host.clientHeight - top - offsetHeight;
    reflow(() => {
      style.position = 'absolute';
      style.left = offsetLeft + 'px';
      style.inlineSize = inlineSize;
      if (atTop(region)) style.top = top + 'px';
      else style.bottom = below + 'px';
    }, 'ease-settle');
  }

  function icon(name: string) {
    const glyph = doc.createElement('span');
    glyph.dataset.fui = 'icon';
    glyph.dataset.icon = name;
    glyph.setAttribute('aria-hidden', 'true');
    return glyph;
  }

  function dismissButton(label?: string) {
    const button = doc.createElement('button');
    button.type = 'button';
    button.dataset.part = 'dismiss';
    button.setAttribute('aria-label', label ?? word(region, 'closeLabel'));
    button.append(icon('x'));
    return button;
  }

  /** Fill a new toast, or give one already on screen something else to say. */
  function fill(entry: Entry, message: string, options: Complete) {
    const { duration, tone, description, action, dismissible, closeLabel, loading, progress } =
      options;
    const { element } = entry;
    const held = heldPart(element);
    entry.key = keyOf(message, options);
    entry.lasting = !(duration > 0 && duration <= LONGEST);
    entry.remaining = entry.lasting ? 0 : duration;
    entry.onDismiss = options.onDismiss;
    element.toggleAttribute('data-loading', Boolean(loading));
    if (tone) element.dataset.tone = tone;
    else delete element.dataset.tone;
    const glyph = loading ? 'loader-circle' : toneIcons[tone!];
    // The same icon stays, so a spinner goes on turning.
    const shown = element.firstElementChild as HTMLElement | null;
    const kept = glyph && shown?.dataset.icon === glyph ? shown : undefined;
    const parts = glyph && !kept ? [icon(glyph)] : [];
    const content = doc.createElement('div');
    content.dataset.part = 'content';
    content.textContent = message;
    if (description) {
      const detail = doc.createElement('div');
      detail.dataset.part = 'description';
      detail.textContent = description;
      content.append(detail);
    }
    entry.meter = undefined;
    if (progress != null) {
      const meter = doc.createElement('progress');
      meter.dataset.fui = 'progress';
      meter.setAttribute('aria-label', message);
      meter.value = shareOf(progress);
      content.append(meter);
      entry.meter = meter;
    }
    parts.push(content);
    if (action) {
      const { href, target } = action;
      const control = doc.createElement(href == null ? 'button' : 'a');
      if (href == null) control.type = 'button';
      else Object.assign(control, { href, target: target ?? '' });
      control.dataset.part = 'action';
      control.textContent = action.label;
      control.setAttribute('aria-keyshortcuts', KEY);
      control.addEventListener('click', (event) => {
        // A router that goes there by itself has prevented the click already. That is no refusal.
        const routed = event.defaultPrevented;
        action.onClick?.(event as MouseEvent);
        if (routed || !event.defaultPrevented) close(entry, 'action');
      });
      parts.push(control);
    }
    if (dismissible) {
      const button = dismissButton(closeLabel);
      button.addEventListener('click', () => close(entry, 'close'));
      parts.push(button);
    }
    while (element.lastChild && element.lastChild !== kept) element.lastChild.remove();
    element.append(...parts);
    if (element.isConnected) fit(entry);
    giveBack(element, held);
  }

  /** To what had the focus. The page can have drawn it anew, and an “Undo” often does. */
  function goBack() {
    if (!returnFocus) return;
    returnFocus.focus({ preventScroll: true });
    if (!dialog || (dialog.open && dialog.isConnected)) back.restoreLost(returnFocus);
  }

  /** Focus on a button survives its replacement. */
  function heldPart(element: HTMLElement) {
    const held = focusedIn(element);
    return element.contains(held) && (held as HTMLElement).dataset.part;
  }
  function giveBack(element: HTMLElement, part?: string | false) {
    if (!part) return;
    const next =
      element.querySelector<HTMLElement>(`[data-part="${part}"]`) ??
      element.querySelector<HTMLElement>(CONTROLS);
    if (next) next.focus({ preventScroll: true });
    else goBack();
  }

  /** Beside a long message the action would stand in a narrow column of its own. */
  function fit({ element }: Entry) {
    const content = element.querySelector<HTMLElement>('[data-part="content"]');
    element.removeAttribute('data-tall');
    const line = parseFloat(win.getComputedStyle(element).lineHeight);
    element.toggleAttribute('data-tall', content!.offsetHeight > line * 2.6);
    measure();
  }
  /** The messages under the front of a pile are as tall as that one. */
  function measure() {
    const element = entries.findLast(({ closing }) => !closing)?.element;
    if (element) host.style.setProperty('--_front', element.offsetHeight + 'px');
    if (element === front) return;
    front = element;
    resized.disconnect();
    if (front) resized.observe(front);
  }

  /** On touch a message leaves over the edge that it is next to. */
  function followFinger(entry: Entry) {
    const { element } = entry;
    const [vertical, inline = 'end'] = (region.dataset.position ?? 'bottom-end').split('-');
    const centered = region.dataset.position && !region.dataset.position.includes('-');
    let side: false | SwipeSide | undefined;
    onSwipe(element, {
      edge() {
        const rtl = win.getComputedStyle(region).direction === 'rtl';
        const sign = centered ? vertical === 'bottom' : (inline === 'end') !== rtl;
        return (side = !entry.closing && { vertical: Boolean(centered), sign: sign ? 1 : -1 });
      },
      dismiss(time, release) {
        release(true);
        if (time) {
          const { sign, vertical } = side as SwipeSide;
          const far = sign * 110 + '%';
          element.style.transitionDuration = time + 'ms';
          element.style.translate = vertical ? '0 ' + far : far;
        }
        close(entry, 'close');
        return true;
      },
    });
  }

  /**
   * The region of the page speaks for itself. Its place in a dialog came together with the words, and
   * behind a sheet on its way out nobody hears it.
   */
  function announce({ silent }: Entry, message: string, { description }: NotifyOptions) {
    if (silent || host !== region || doc.querySelector('dialog[data-leaving]'))
      speak(host, [message, description].filter(Boolean).join('. '));
  }

  function add(message: string, options: Complete) {
    const element = made(doc.createElement('div'));
    element.dataset.fui = 'toast';
    element.setAttribute('aria-atomic', 'true');
    // Nobody has listened to a region that comes together with its first words, so those are said.
    const silent = region.hasAttribute(NEW);
    if (silent) element.setAttribute('aria-live', 'off');
    const entry: Entry = { element, silent };
    entry.id = options.id;
    fill(entry, message, options);
    followFinger(entry);
    // Each message is announced on its own instead of rereading the whole stack.
    region.setAttribute('aria-atomic', 'false');
    if (host !== region && !host.isConnected) host = region;
    listen();
    rehost();
    // Each “Undo” takes back something else, so a message with an action never replaces another.
    const repeated =
      !options.action && entries.find(({ key, closing }) => key === entry.key && !closing);
    if (repeated) {
      win.clearTimeout(repeated.timer);
      const held = heldPart(repeated.element);
      // It says the same again in its place, so it does not arrive a second time.
      element.dataset.again = '';
      element.toggleAttribute('data-instant', byKey());
      repeated.element.replaceWith(element);
      element.getBoundingClientRect();
      element.removeAttribute('data-instant');
      entries[entries.indexOf(repeated)] = entry;
      giveBack(entry.element, held);
    } else {
      reflow(() => {
        entries.push(entry);
        insert(entry.element);
        fit(entry);
      }, 'ease');
      const open = entries.filter(({ closing }) => !closing);
      const limit = Number(region.dataset.limit) || LIMIT;
      // The oldest go, but none that is to stay until someone has dismissed it.
      const going = open.filter((other) => other !== entry && !other.lasting);
      for (const extra of going.slice(0, Math.max(0, open.length - limit))) close(extra);
      // In a flood, those that are still on their way out would pile up.
      const leaving = entries.filter(({ closing }) => closing);
      for (const extra of leaving.slice(0, -limit)) remove(extra);
    }
    raise();
    announce(entry, message, options);
    start(entry);
    (repeated as Entry | undefined)?.onDismiss?.('program');
    return entry;
  }

  /**
   * Gives a message that the server has written what the others have: its time, a button to close it
   * and its place on top. It stays where it is, with all that the page has put in it.
   */
  function adopt(element: HTMLElement) {
    // The page can have been morphed, and the same element says something new.
    const known = entries.find((entry) => entry.element === element);
    const entry: Entry = known ?? { element };
    win.clearTimeout(entry.timer);
    entry.timer = undefined;
    const content = element.querySelector<HTMLElement>(':scope > [data-part="content"]') ?? element;
    const detail = content.querySelector<HTMLElement>('[data-part="description"]');
    const textOf = (nodes: Node[]) =>
      nodes.map((node) => node?.textContent!.trim() ?? '').join(' ');
    const message = textOf(Array.from(content.childNodes).filter((node) => node !== detail)).trim();
    const description = detail?.textContent.trim();
    const { tone, duration } = element.dataset;
    const has = element.querySelector<HTMLButtonElement>(
      `:is(${CONTROLS}):not([data-part="dismiss"])`,
    );
    const options = complete({ duration: duration ? Number(duration) : undefined, action: has });
    entry.lasting = !(options.duration > 0 && options.duration <= LONGEST);
    entry.remaining = entry.lasting ? 0 : options.duration;
    entry.key = has ? undefined : keyOf(message, { tone: tone as NotifyTone, description });
    // It has been on the page before anybody listened, so its words are read out below, and only
    // there. One with a role of its own speaks for itself.
    const silent = !element.matches('[role], [aria-live]');
    if (silent) element.setAttribute('aria-live', 'off');
    element.setAttribute('aria-atomic', 'true');
    region.setAttribute('aria-atomic', 'false');
    let button = element.querySelector<HTMLButtonElement>(':scope > [data-part="dismiss"]');
    if (!button) element.append((button = dismissButton()));
    button.addEventListener('click', () => close(entry, 'close'));
    const action = element.querySelector<HTMLElement>(':scope > [data-part="action"]');
    action?.setAttribute('aria-keyshortcuts', KEY);
    // After the click has done its work: a form that has left the page is not sent.
    action?.addEventListener('click', () => win.setTimeout(() => close(entry, 'action')));
    made(element);
    listen();
    // A page that is kept for Back must not say it again.
    win.addEventListener('pagehide', () => remove(entry), { signal: listeners!.signal });
    if (!known) {
      followFinger(entry);
      entries.push(entry);
    }
    rehost();
    if (element.parentElement !== host) insert(element);
    // The order in which they are written, and the newest is the one at the edge.
    const places = Array.from(host.children);
    if (atTop(region)) places.reverse();
    entries.sort((one, other) => places.indexOf(one.element) - places.indexOf(other.element));
    measure();
    raise();
    start(entry);
    if (silent)
      win.setTimeout(() => {
        if (entries.includes(entry) && !entry.closing)
          speak(host, [message, description].filter(Boolean).join('. '));
      }, SETTLED);
  }

  function show(message: string, options: Complete) {
    const known = options.id && entries.find(({ id, closing }) => id === options.id && !closing);
    let entry = known || add(message, options);
    const dismiss = () => close(entry);
    dismiss.update = (next: string, changes: Complete) => {
      // Every step of an upload would be read out if its message were written again.
      if (
        entry.meter &&
        changes.progress != null &&
        !entry.closing &&
        keyOf(next, changes) === entry.key
      ) {
        entry.meter.value = shareOf(changes.progress);
        return;
      }
      // The outcome still matters after the reader has dismissed what came before it.
      if (entry.closing || !entries.includes(entry)) {
        entry = add(next, changes);
        return;
      }
      win.clearTimeout(entry.timer);
      entry.timer = undefined;
      renew(entry, () => fill(entry, next, changes));
      announce(entry, next, changes);
      start(entry);
    };
    if (known) dismiss.update(message, options);
    return dismiss;
  }
  return { show, adopt };
}

function stackOf(region: HTMLElement) {
  let stack = stacks.get(region);
  if (!stack) stacks.set(region, (stack = createStack(region)));
  return stack;
}

/** The region of the page, for a message that does not say where it goes. */
function regionOf(doc: Document) {
  const known = doc.querySelector<HTMLElement>('[data-fui="toast-region"]:not(dialog *)');
  if (known) return known;
  const region = made(doc.createElement('div'));
  region.dataset.fui = 'toast-region';
  region.setAttribute('role', 'status');
  region.setAttribute(NEW, '');
  setTimeout(() => region.removeAttribute(NEW), SETTLED);
  doc.body.append(region);
  return region;
}

/**
 * A message of the page. When that has got a new body in the meantime, its next step goes there,
 * because the outcome of what the reader has started still matters.
 */
function notifyPage(message: string, options?: NotifyOptions) {
  let region = regionOf(document);
  let toast = notify(region, message, options);
  const dismiss = () => toast();
  dismiss.update = (next: string, changes?: NotifyOptions) => {
    if (region.isConnected) return toast.update(next, changes);
    region = regionOf(document);
    toast = notify(region, next, changes);
  };
  return dismiss;
}

function complete<Action = NotifyOptions['action']>({
  duration,
  dismissible = true,
  closeLabel,
  ...options
}: Omit<NotifyOptions, 'action'> & { action?: Action } = {}) {
  duration ??= options.action ? TIME_TO_ACT : TIME;
  return { ...options, duration, dismissible, closeLabel };
}

/**
 * Show a message in the region, or in the one of the page without it. Up to three stack, newest
 * last. A repeated message replaces its earlier copy, unless it has an action. It stays for five
 * seconds, and for twenty with an action. Pass zero or Infinity to keep it until it is dismissed.
 * Returns a function that dismisses it, whose `update()` changes it in place.
 */
export function notify(region: HTMLElement, message: string, options?: NotifyOptions): NotifyHandle;
export function notify(message: string, options?: NotifyOptions): NotifyHandle;
export function notify(
  region: HTMLElement | string,
  message?: string | NotifyOptions,
  options?: NotifyOptions,
): NotifyHandle {
  if (typeof region === 'string') return notifyPage(region, message as NotifyOptions | undefined);
  const dismiss = stackOf(region).show(message as string, complete(options));
  const { update } = dismiss;
  dismiss.update = (next: string, changes?: NotifyOptions) => update(next, complete(changes));
  return dismiss;
}

/** One message that follows a promise: loading until it settles, then the outcome in place. */
notify.promise = <Value>(
  ...given:
    | [Promise<Value>, NotifyPromiseOptions<Value>]
    | [HTMLElement, Promise<Value>, NotifyPromiseOptions<Value>]
) => {
  const { loading, success, error, ...shared } = given.pop() as NotifyPromiseOptions<Value>;
  const promise = given.pop() as Promise<Value>;
  const options = { ...shared, loading: true, duration: 0 };
  const toast = given.length
    ? notify(given[0] as HTMLElement, loading, options)
    : notify(loading, options);
  const settle =
    <T>(tone: NotifyTone, outcome: NotifyOutcome<T>) =>
    (value: T) => {
      let result: NotifyOutcome<T> | undefined = outcome;
      try {
        if (typeof outcome === 'function') result = outcome(value);
      } catch (problem) {
        result = undefined;
        reportError(problem);
      }
      const { message, ...options }: NotifyOptions & { message?: string } =
        typeof result === 'string' ? { message: result } : { ...result };
      if (message) toast.update(message, { ...shared, tone, ...options });
      else toast();
    };
  promise.then(settle('success', success), settle('danger', error));
  return promise;
};

export function enhanceToastTrigger(button: HTMLButtonElement) {
  function show() {
    const { toastTarget, message = '', tone, description, duration } = button.dataset;
    const { action, actionHref: href, actionTarget: target } = button.dataset;
    const region = (button.getRootNode() as Document | ShadowRoot).getElementById?.(toastTarget!);
    if (!region?.matches('[data-fui="toast-region"]')) return;
    notify(region, message, {
      tone: tone as NotifyTone,
      description,
      duration: duration ? Number(duration) : undefined,
      action: (action && {
        label: action,
        href,
        target,
        // A listener that prevents the default keeps the message.
        onClick(event: MouseEvent) {
          const ask = (from: HTMLElement) =>
            from.dispatchEvent(
              new CustomEvent('fui:toast-action', {
                bubbles: true,
                cancelable: true,
                detail: { trigger: button },
              }),
            );
          // The button can have left the page together with the row that it has deleted. Then the
          // page hears it from the message.
          const from = button.isConnected ? [button] : [button, region];
          if (!from.map(ask).every(Boolean)) event.preventDefault();
        },
      }) as NotifyOptions['action'],
    });
  }
  button.addEventListener('click', show);
  // A message stays for its time, whatever becomes of the button.
  return () => button.removeEventListener('click', show);
}

/** A message that the server has written, such as “Saved” after a form has been sent. */
export function enhanceToast(element: HTMLElement) {
  if (old.has(element)) element.remove();
  else stackOf(element.parentElement!).adopt(element);
  return () => {};
}
