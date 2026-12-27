import { byKey } from './by-key.js';
import { curveOf, play, timeOf } from './motion.js';

/** These make their own room, and the dialog follows them. What floats is not in its flow. */
const apart =
  '[data-fui="field"], [data-fui="table"], [data-fui="item-list"], [data-fui="toast-region"], [popover]';
const actions = ':is([data-part="footer"], [data-fui="cluster"][data-align="end"])';

/**
 * A dialog that gets another height because the page has changed what is in it, such as the next
 * step, moves its edges there. The buttons ride on the lower one, and what is new is uncovered.
 * A window that turns, a text that is typed and what a key asks for do not wait. Returns what
 * starts and what stops it, because only an open dialog has to be watched.
 */
export function followHeight(dialog: HTMLDialogElement) {
  const win = dialog.ownerDocument.defaultView!;
  let height = 0;
  /** What the page has just shown in it. */
  let came: Node[] | undefined;
  let moves: Animation[] = [];
  const resized = new win.ResizeObserver(grow);
  const changed = new win.MutationObserver((records) => {
    const own = records.filter(
      ({ target }) => (target as Element).closest(apart + ', dialog') === dialog,
    );
    if (!own.length) return;
    // Changed again on its way: it goes on from where it is.
    if (moves.length) {
      height = dialog.offsetHeight;
      stop();
    }
    const note = own.flatMap(({ type, target, addedNodes }) =>
      type === 'attributes' ? target : Array.from(addedNodes),
    );
    came = byKey() ? undefined : note;
    // The new height is known in the next frame. After that the note is about nothing.
    win.requestAnimationFrame(() =>
      win.requestAnimationFrame(() => came === note && (came = undefined)),
    );
  });

  function stop() {
    for (const move of moves) move.cancel();
    moves = [];
    resized.observe(dialog, { box: 'border-box' });
  }
  /** Asked before the frame is painted, so the new height is never seen by itself. */
  function grow() {
    const from = height;
    const fresh = came;
    height = dialog.offsetHeight;
    came = undefined;
    const more = height - from;
    if (!from || !height || !fresh || !more) return;
    const style = win.getComputedStyle(dialog);
    // The styles have the time and the curve for making room where nothing else uses them.
    const settle = timeOf(style.animationDuration);
    if (!settle) return;
    const time = more > 0 ? settle : (settle * 2) / 3;
    const move = (node: Element, frames: PropertyIndexedKeyframes) =>
      moves.push(play(node, frames, time, style.animationTimingFunction));
    // Its own steps are not a change.
    resized.unobserve(dialog);
    const body = dialog.querySelector(':is(:scope, :scope > form) > [data-part="body"]');
    const scrolls = dialog.scrollHeight > dialog.clientHeight + 1;
    const footer =
      !body &&
      !scrolls &&
      dialog.querySelector<HTMLElement>(`:is(:scope, :scope > form) > ${actions}`);
    // All places are read before the first of them moves.
    const gap = footer ? parseFloat(win.getComputedStyle(footer).marginBlockStart) : 0;
    const end = footer ? footer.offsetTop - gap : height;
    const shown = (fresh as HTMLElement[])
      .filter((node) => node.nodeType === 1 && node !== footer && node.offsetHeight)
      .map((node) => [node, node.offsetTop + node.offsetHeight - end - 12] as const);
    const cut = (by: number) => `inset(-1rem -1rem ${by}px)`;
    move(dialog, { blockSize: [from + 'px', height + 'px'], overflow: ['hidden', 'hidden'] });
    // A body gives way by itself, and in a dialog that scrolls the end is out of sight.
    if (body) move(body, { overflow: ['hidden', 'hidden'] });
    // With its margin, because Safari draws a translate a little ahead of a height.
    if (footer) move(footer, { marginBlockStart: [gap - more + 'px', gap + 'px'] });
    for (const [node, under] of shown) {
      if (footer) move(node, { clipPath: [cut(under + more), cut(under)] });
      const fade = play(node, { opacity: [0.3, 1] }, (settle * 4) / 9, curveOf(style, 'ease'));
      moves.push(fade);
    }
    const mine = moves;
    Promise.allSettled(mine.map(({ finished }) => finished)).then(() => mine === moves && stop());
  }

  return {
    start() {
      height = 0;
      changed.observe(dialog, { subtree: true, childList: true, attributeFilter: ['hidden'] });
      resized.observe(dialog, { box: 'border-box' });
    },
    end() {
      stop();
      changed.disconnect();
      resized.disconnect();
      came = undefined;
    },
  };
}
