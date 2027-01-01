import { createElement, Fragment, isValidElement, type ReactNode } from 'react';
import { isBlockName, write, type AnswerWriter } from 'formafui/pour';
import type { AnswerEnd, AnswerStream } from './work-steps.js';

// Loaded by a WorkSteps whose answer is a stream, so that no other one brings it along.

type Show = (shown: ReactNode) => void;
type Item = { key: number; text: string } | { key: number; node: ReactNode };
/** A paragraph that is being written, or an element that stands by itself. */
type Block = { key: number; items: Item[] } | { key: number; node: ReactNode };
interface Writing {
  shown: ReactNode;
  box: HTMLElement;
  isOver: boolean;
  readers: Set<Show>;
  life: AbortController;
}

// A stream can be read once, and StrictMode and a new `key` ask for it again.
const all = new WeakMap<AnswerStream, Writing>();
// Whose words an element shows. The next answer can begin before the last one has ended.
const inside = new WeakMap<HTMLElement, Writing>();

const whole = ({ key, node }: { key: number; node: ReactNode }) =>
  createElement(Fragment, { key }, node);

/** The words of each group have an element of their own, which fades in, until all are there. */
function draw(blocks: Block[], isOver: boolean) {
  return blocks.map((block) => {
    if ('node' in block) return whole(block);
    const inside = block.items.map((item) => {
      if ('node' in item) return whole(item);
      return isOver ? item.text : createElement('span', { key: item.key }, item.text);
    });
    return createElement('p', { key: block.key }, inside);
  });
}

/** The element is free again. What the page shows there next has not failed or been stopped. */
function release(own: Writing) {
  if (inside.get(own.box) !== own) return;
  own.box.removeAttribute('aria-busy');
  if (!own.readers.size) delete own.box.dataset.state;
}

function begin(from: AnswerStream, box: HTMLElement, onEnd: (end: AnswerEnd) => void) {
  const blocks: Block[] = [];
  const life = new AbortController();
  const own: Writing = { shown: null, box, isOver: false, readers: new Set(), life };
  let count = 0;
  function update(isOver = false) {
    own.shown = draw(blocks, isOver);
    for (const show of own.readers) show(own.shown);
  }
  function add(item: { text: string } | { node: ReactNode }) {
    const last = blocks.at(-1);
    if (last && 'items' in last) last.items.push({ key: count++, ...item });
    update();
  }
  const writer: AnswerWriter<ReactNode> = {
    paragraph: () => void blocks.push({ key: count++, items: [] }),
    line: () => add({ node: createElement('br') }),
    words: (text) => add({ text }),
    node(node, isBlock) {
      if (!isBlock) return add({ node });
      blocks.push({ key: count++, node });
      update();
    },
    // A component does not say what it is. After an empty line it stands by itself.
    isBlock: (node, isFirst) =>
      isValidElement(node) && (typeof node.type === 'string' ? isBlockName(node.type) : isFirst),
    join: () => update(true),
  };
  function end(result: AnswerEnd) {
    own.isOver = true;
    release(own);
    onEnd(result);
  }
  write(box, from as AsyncIterable<ReactNode>, writer, life.signal).then(
    (reason) => end({ reason }),
    (error) => end({ reason: 'failed', error }),
  );
  return own;
}

/** Shows an answer as it is written. Returns how to leave, which also stops it if nobody is left. */
export function follow(
  from: AnswerStream,
  box: HTMLElement,
  show: Show,
  onEnd: (end: AnswerEnd) => void,
) {
  const known = all.get(from);
  const writing = known ?? begin(from, box, onEnd);
  all.set(from, writing);
  inside.set(box, writing);
  // The message has a new `key`, and its answer goes on in another element.
  if (!writing.isOver && writing.box !== box) {
    writing.box = box;
    box.setAttribute('aria-busy', 'true');
  }
  writing.readers.add(show);
  show(writing.shown);
  return () => {
    writing.readers.delete(show);
    setTimeout(() => {
      if (writing.readers.size) return;
      if (writing.isOver) release(writing);
      else writing.life.abort();
    });
  };
}

/** What there is of an answer that has been shown before, so it is there at once. */
export const shownOf = (from: AnswerStream) => all.get(from)?.shown;

export const stop = (from: AnswerStream) => all.get(from)?.life.abort();
