import { isStill, play } from './motion.js';

/*
  An answer that is still being written. The words come in groups at an even pace, however the
  network sends them, and each group only fades in where it will stay. So nothing that somebody has
  begun to read ever moves.
*/

/** Milliseconds from one group to the next, and the letters that a group has at least. */
const PACE = 75;
const GROUP = 14;
const FADE = 420;

type Chunk<N> = string | Uint8Array | N;
/** What an answer comes from: a stream, or anything that can be gone through now or later. */
export type AnswerParts<N> =
  | string
  | ReadableStream<Chunk<N>>
  | AsyncIterable<Chunk<N>>
  | Iterable<Chunk<N> | Promise<Chunk<N>>>;
/** `stopped` is an answer that somebody has cut short. */
export type AnswerEnd = 'done' | 'stopped';

/** An element, the way into one that is written from the inside, and the way out of it. */
export type AnswerPiece<N> = string | { node: N; way?: 'in' } | { way: 'out' };
/** What puts the pieces on the page. React has one of its own. */
export interface AnswerWriter<N> {
  paragraph(): void;
  line(): void;
  words(text: string): void;
  node(node: N, isBlock: boolean, way?: 'in'): void;
  out?(): void;
  /** Whether it stands between the paragraphs. `isFirst` is true after an empty line. */
  isBlock(node: N, isFirst: boolean): boolean;
  /** Makes plain text of the groups again, for who copies it or has it read aloud. */
  join(): void;
}

/** Takes the next chunk of any source, and can let go of it half way. */
function open<N>(parts: AnswerParts<N>) {
  const quiet = (ended: unknown) => void Promise.resolve(ended).catch(() => {});
  if (typeof parts === 'string') parts = [parts];
  // Safari cannot go through a stream with for await.
  if ('getReader' in parts) {
    const reader = parts.getReader();
    return { next: () => reader.read(), cancel: () => quiet(reader.cancel()) };
  }
  const later = (parts as AsyncIterable<Chunk<N>>)[Symbol.asyncIterator];
  const all = later ? later.call(parts) : (parts as Iterable<Chunk<N>>)[Symbol.iterator]();
  return {
    next: async () => {
      const { done, value } = await all.next();
      return { done, value: await value };
    },
    cancel: () => quiet(all.return?.()),
  };
}

// A group ends before a space, so no word is cut or moves to the next line. Some scripts have none.
// There it ends before the next letter that has come, or a vowel sign would stand without its letter.
const end =
  /(?=\s)|(?<=[\p{sc=Han}\p{sc=Hira}\p{sc=Kana}\p{sc=Thai}\p{sc=Lao}\p{sc=Khmr}\p{sc=Mymr}])(?<![\u17d2\u1039])(?=\P{M})/u;

async function run<N>(
  parts: AnswerParts<N>,
  writer: AnswerWriter<N>,
  signal: AbortSignal,
  piecesOf: (node: N) => Iterable<AnswerPiece<N>>,
) {
  const queue: AnswerPiece<N>[] = [];
  const decoder = new TextDecoder();
  const source = open(parts);
  let isOver = false;
  let fault: { error: unknown } | undefined;
  let wake = () => {};
  signal.addEventListener('abort', () => wake());
  const news = () => new Promise<void>((done) => (wake = done));
  function add(piece: AnswerPiece<N>) {
    const last = queue.length - 1;
    if (typeof piece === 'string' && typeof queue[last] === 'string') queue[last] += piece;
    else if (piece) queue.push(piece);
  }
  async function read() {
    try {
      for (;;) {
        const { done, value } = await source.next();
        if (done || signal.aborted) break;
        if (value instanceof Uint8Array) add(decoder.decode(value, { stream: true }));
        else if (typeof value === 'string') add(value);
        else if (value != null) for (const piece of piecesOf(value as N)) add(piece);
        wake();
      }
      add(decoder.decode());
    } catch (error) {
      fault = { error };
    }
    isOver = true;
    wake();
  }
  read();

  // An empty line begins a paragraph. Inside of an element of the page, its own markup does that.
  let depth = 0;
  let isOpen = false;
  let breaks = 0;
  function begin() {
    if (!isOpen || breaks > 1) writer.paragraph();
    else if (breaks) writer.line();
    isOpen = true;
    breaks = 0;
  }
  function put(text: string) {
    if (depth) return writer.words(text);
    for (const bit of text.replaceAll('\r', '').split(/(\n)/)) {
      const words = isOpen && !breaks ? bit : bit.trimStart();
      if (bit === '\n') breaks++;
      else if (words) {
        begin();
        writer.words(words);
      }
    }
  }
  while (!signal.aborted) {
    const [head] = queue;
    if (head === undefined) {
      if (isOver) break;
      await news();
      continue;
    }
    if (typeof head !== 'string') {
      queue.shift();
      if (!('node' in head)) {
        depth--;
        writer.out!();
        continue;
      }
      const isBlock = !depth && writer.isBlock(head.node, !isOpen || breaks > 1);
      if (isBlock) isOpen = false;
      else if (!depth) begin();
      writer.node(head.node, isBlock, head.way);
      if (head.way) {
        depth++;
        continue;
      }
    } else {
      // After a wait there can be a lot, which then comes in larger groups.
      const size = Math.max(GROUP, Math.round(head.length / 20));
      let at = head.slice(size).search(end);
      if (at >= 0) at += size;
      else if (isOver || queue.length > 1) at = head.length;
      // Nothing else is there yet, so the whole words of it do not wait.
      else at = Math.max(0, head.search(/\s\S*$/));
      if (!at) {
        await news();
        continue;
      }
      if (at < head.length) queue[0] = head.slice(at);
      else queue.shift();
      put(head.slice(0, at));
    }
    // Nobody sees the pace in a tab behind another one, where every wait would take a second.
    if (!document.hidden) await wait(PACE);
  }
  if (!isOver) source.cancel();
  if (fault && !signal.aborted) throw fault.error;
}
const wait = (time: number) => new Promise((done) => setTimeout(done, time));

/** The steps above an answer fold first, or its first words would move. */
async function afterFold(root: Element | null, signal: AbortSignal) {
  // What the page has just said about the steps is heard before this.
  await null;
  while (root?.hasAttribute('data-folding') && !signal.aborted) await wait(20);
}

const writing = new WeakMap<Element, AbortController>();

/** Goes through the parts of an answer with a writer. `pour()` is this with the one of the page. */
export async function write<N>(
  answer: HTMLElement,
  parts: AnswerParts<N>,
  writer: AnswerWriter<N>,
  signal?: AbortSignal,
  piecesOf: (node: N) => Iterable<AnswerPiece<N>> = (node) => [{ node }],
): Promise<AnswerEnd> {
  writing.get(answer)?.abort();
  const life = new AbortController();
  writing.set(answer, life);
  const stop = signal ? AbortSignal.any([signal, life.signal]) : life.signal;
  const root = answer.closest<HTMLElement>('[data-fui="work-steps"]');
  const watch = new MutationObserver(() => root!.dataset.state === 'stopped' && life.abort());
  if (root) watch.observe(root, { attributeFilter: ['data-state'] });
  const time = isStill(answer) ? 100 : FADE;
  const fresh = new MutationObserver((records) => {
    const added = new Set(records.flatMap(({ addedNodes }) => Array.from(addedNodes)));
    for (const node of added)
      if (node.nodeType === 1 && !added.has(node.parentNode!))
        play(node as Element, [{ opacity: 0 }, {}], time, 'ease-out');
  });
  fresh.observe(answer, { childList: true, subtree: true });
  delete answer.dataset.state;
  answer.setAttribute('aria-busy', 'true');
  let state: 'failed' | 'stopped' | undefined;
  try {
    await afterFold(root, stop);
    if (root?.dataset.state === 'stopped') life.abort();
    await run(parts, writer, stop, piecesOf);
    if (stop.aborted) state = 'stopped';
  } catch (error) {
    state = 'failed';
    throw error;
  } finally {
    watch.disconnect();
    // Another answer may have taken the place of this one, also while its last words fade in.
    const isHere = () => writing.get(answer) === life;
    if (isHere()) {
      if (state) answer.dataset.state = state;
      await wait(time);
    }
    fresh.disconnect();
    if (isHere()) {
      writing.delete(answer);
      const selection = answer.ownerDocument.getSelection();
      // What somebody has selected would be lost with the elements around it.
      if (selection?.isCollapsed !== false || !selection.containsNode(answer, true)) writer.join();
      answer.removeAttribute('aria-busy');
    }
  }
  return state === 'stopped' ? state : 'done';
}

/** Whether an element stands between the paragraphs by its name. */
export const isBlockName = (name: string) =>
  /^(address|article|aside|blockquote|details|div|dl|fieldset|figure|form|h[1-6]|hr|ol|p|pre|section|table|ul)$/.test(
    name,
  );
// What is a thing of its own comes whole.
const whole = '[data-fui], :empty, table, pre, figure, svg, math, video, audio, picture, select';

function* piecesOf(node: Node): Generator<AnswerPiece<Node>> {
  const inside = Array.from(node.childNodes);
  if (node.nodeType === 3) yield (node as Text).data;
  else if (node.nodeType === 11) for (const child of inside) yield* piecesOf(child);
  else if (node.nodeType === 1) {
    if ((node as Element).matches(whole)) return yield { node };
    (node as Element).replaceChildren();
    yield { node, way: 'in' };
    for (const child of inside) yield* piecesOf(child);
    yield { way: 'out' };
  }
}

/**
 * Writes an answer into an element as it arrives: text, and elements such as a source mark. An empty
 * line in the text begins a paragraph. Text is always set as text and never read as HTML.
 *
 * It ends with `done`, or with `stopped` after `signal` or once the work steps around it have
 * `data-state="stopped"`. What is there by then stays. It fails when the stream does.
 */
export function pour(
  answer: HTMLElement,
  parts: AnswerParts<Node>,
  { signal }: { signal?: AbortSignal | undefined } = {},
): Promise<AnswerEnd> {
  const doc = answer.ownerDocument;
  const groups: HTMLElement[] = [];
  const inside: Node[] = [];
  let paragraph: Node = answer;
  const place = () => inside.at(-1) ?? paragraph;
  answer.replaceChildren();
  const writer: AnswerWriter<Node> = {
    paragraph: () => void (paragraph = answer.appendChild(doc.createElement('p'))),
    line: () => void place().appendChild(doc.createElement('br')),
    words(text) {
      const group = doc.createElement('span');
      group.textContent = text;
      groups.push(group);
      place().appendChild(group);
    },
    node(node, isBlock, way) {
      (isBlock ? answer : place()).appendChild(node);
      if (way) inside.push(node);
    },
    out: () => void inside.pop(),
    isBlock: (node) => isBlockName((node as Element).localName),
    join() {
      for (const group of groups) group.replaceWith(...group.childNodes);
      answer.normalize();
    },
  };
  return write(answer, parts, writer, signal, piecesOf);
}
