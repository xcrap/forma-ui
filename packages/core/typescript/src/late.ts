/*
  React takes over the page of a server in steps. What is in a <Suspense> or an <Activity> comes
  after the component around it, and has to stay until then as the server has sent it: where React
  finds something else, it puts its own version in its place, and what somebody has typed or ticked
  there is gone.

  The borders of such a part are comments that React's server writes into the page. Nothing says
  when React has taken it over, but an event does: React stops all of these on their way to a part
  that is not ready. So one that gets through is the proof. Our own components send the first at
  once, a person sends the others, and where neither happens the last one asks.

  React does not promise these comments. With others nothing would be late, as on every page without
  React.
*/
const starts = /^(\$[?!~]?|&)$/;
const ends = /^\/[$&]$/;
const question = 'touchcancel';
const proofs = [
  'fui:hydrated',
  'pointerover',
  'pointerdown',
  'focusin',
  'keydown',
  'input',
  'click',
  question,
];

// The borders of the parts that are still to come, and the first ones of those that have come.
const late = new Map<Comment, Comment>();
const arrived = new WeakSet<Comment>();
const signs = new WeakSet<Node>();
let asking: number | undefined;

function holds(start: Comment, end: Comment, node: Node) {
  // React has put its own version in the place of this part.
  if (!start.isConnected) return late.delete(start) && false;
  return (
    (start.compareDocumentPosition(node) & Node.DOCUMENT_POSITION_FOLLOWING) > 0 &&
    (end.compareDocumentPosition(node) & Node.DOCUMENT_POSITION_PRECEDING) > 0
  );
}

/** Whether React has yet to take over this part of the page. Nobody writes into it before that. */
export function isLate(node: Node): boolean {
  for (const [start, end] of late) if (holds(start, end, node)) return true;
  return false;
}

function find(root: Node) {
  const walker = root.ownerDocument!.createTreeWalker(root, NodeFilter.SHOW_COMMENT);
  const open: Comment[] = [];
  while (walker.nextNode()) {
    const { currentNode: border } = walker as TreeWalker & { currentNode: Comment };
    if (starts.test(border.data)) open.push(border);
    else if (open.length && ends.test(border.data)) {
      const start = open.pop()!;
      if (!arrived.has(start)) late.set(start, border);
    }
  }
}

function arrive({ target }: Event) {
  if (!late.size) return;
  const around = () => Array.from(late).filter(([start, end]) => holds(start, end, target as Node));
  // A part that the server has sent later can bring others along.
  for (const [start] of around()) find(start.parentNode!);
  for (const [start] of around()) {
    late.delete(start);
    arrived.add(start);
    // Everyone who follows the page looks there again.
    const sign = start.ownerDocument.createComment('');
    signs.add(sign);
    start.after(sign);
    sign.remove();
  }
}

// Safari has no idle time to offer.
const whenIdle = (run: () => void) =>
  (globalThis as { requestIdleCallback?: typeof requestIdleCallback }).requestIdleCallback
    ? requestIdleCallback(run, { timeout: 2000 })
    : setTimeout(run);

/** React answers by taking the part over, if it can. So it is only asked when it has time. */
function ask(pause = 300) {
  asking ??= setTimeout(whenIdle, pause, () => {
    asking = undefined;
    for (const [start, end] of late) {
      const inside = start.nextElementSibling;
      // It does not bubble, so hardly anybody else hears of it.
      if (inside && holds(start, end, inside)) inside.dispatchEvent(new Event(question));
      else late.delete(start);
    }
    if (late.size) ask(pause * 2);
  });
}

/** Whether a change says that React has taken over the part it is in. */
/** @internal */
export const isArrival = ({ addedNodes }: MutationRecord) => signs.has(addedNodes[0]);

const drawn = new WeakSet<Element>();
/** Whether this component is one of React, which puts its own messages there and takes them away. */
/** @internal */
export const isDrawn = (root: Element) => drawn.has(root);

/** Leaves the parts below a root alone that React has yet to take over. */
/** @internal */
export function awaitLate(root: Element) {
  drawn.add(root);
  root.dispatchEvent(new Event('fui:hydrated'));
  find(root);
  const life = new AbortController();
  if (Array.from(late.keys()).some((start) => root.contains(start))) {
    for (const type of proofs)
      root.addEventListener(type, arrive, { capture: true, signal: life.signal });
    ask();
  }
  return () => life.abort();
}
