/*
  The winter issue as data: what is on every page, when each printed section closes, and what
  happens to the pages when something moves, grows or is cut. Nothing here touches the document.
  index.html holds a saved copy of the plan: scripts/copy-desk-plan.mjs brings it up to date.
*/

/** A printer takes the issue in sections of 16 pages, and each has its own closing time. */
export const sectionSize = 16;

/*
  Back to front. The first section closes last, because its contents page lists all the others.
  The last one has gone to press, so its pages keep their numbers.
*/
export const sections = [
  { closes: 'Closes Friday at 17:00', short: 'closes Friday', datetime: '2026-11-27T17:00' },
  { closes: 'Closes Thursday at 17:00', short: 'closes Thursday', datetime: '2026-11-26T17:00' },
  {
    closes: 'Closes tomorrow at 17:00',
    short: 'closes tomorrow',
    datetime: '2026-11-25T17:00',
    next: true,
  },
  {
    closes: 'On press since Friday',
    short: 'on press',
    datetime: '2026-11-20',
    printed: true,
  },
];
const printedFrom = sections.findIndex((section) => section.printed) * sectionSize + 1;

/** Drafts are typed, stories in review are set without pictures, and the rest is in color. */
export const statuses = {
  draft: { label: 'Draft', done: 'returned to drafts' },
  review: { label: 'In review', variant: 'warning', done: 'sent to review' },
  'laid-out': { label: 'Laid out', variant: 'info', done: 'laid out' },
  sent: { label: 'Sent to print', variant: 'success', done: 'sent to print' },
};
/** The next step comes first. */
export const moves = {
  draft: [['review', 'Send to review', 'send']],
  review: [
    ['laid-out', 'Approve layout', 'check'],
    ['draft', 'Return to draft', 'pencil'],
  ],
  'laid-out': [
    ['sent', 'Send to print', 'circle-check'],
    ['review', 'Return to review', 'eye'],
  ],
  sent: [['laid-out', 'Recall from print', 'rotate-ccw']],
};

/*
  In page order. A story takes its title, section, editor and state from its row in the register;
  the rest of the magazine is described here. "keep" holds the front pages where they are.
*/
export const issue = [
  {
    id: 'cover',
    kind: 'cover',
    title: 'Cover',
    slug: 'Cover',
    pages: 1,
    status: 'laid-out',
    keep: true,
    note: 'Pico on the cover, and one line of type.',
  },
  { id: 'ad-front', kind: 'ad', pages: 1 },
  {
    id: 'contents',
    kind: 'contents',
    title: 'Contents',
    slug: 'Contents',
    pages: 1,
    status: 'laid-out',
    keep: true,
    note: 'The page numbers follow the plan, so this page goes to print last.',
  },
  {
    id: 'letter',
    kind: 'letter',
    title: 'From the desk',
    slug: 'Letter',
    pages: 1,
    status: 'draft',
    keep: true,
    note: 'The letter to readers, by Leonor Melo.',
  },
  { id: 'ad-contents', kind: 'ad', pages: 1 },
  { id: 'street', slug: 'Festival', pages: 2 },
  { id: 'regatta', slug: 'Whaling boats', pages: 4 },
  { id: 'bread', slug: 'Sweet bread', pages: 2 },
  { id: 'open-1', kind: 'open', pages: 1 },
  { id: 'open-2', kind: 'open', pages: 1 },
  { id: 'tea', slug: 'Tea', pages: 1 },
  { id: 'ad-feature', kind: 'ad', pages: 1 },
  { id: 'weather', slug: 'Weather', pages: 2 },
  { id: 'cheese', slug: 'Cheese cellar', pages: 4 },
  { id: 'vineyard', slug: 'Black sand', pages: 8 },
  { id: 'ferry', slug: 'Ferry', pages: 1 },
  { id: 'ad-middle', kind: 'ad', pages: 1 },
  { id: 'flores', slug: 'Flores', pages: 6 },
  { id: 'harbour', slug: 'Tide tables', pages: 2 },
  { id: 'type', slug: 'Type cabinet', pages: 4 },
  { id: 'lookout', slug: 'Lookouts', pages: 2 },
  { id: 'post', slug: 'Post', pages: 1 },
  { id: 'ad-late', kind: 'ad', pages: 1, printed: true },
  { id: 'ridge', slug: 'Hydrangeas', pages: 4, printed: true },
  { id: 'walls', slug: 'Stone walls', pages: 2, printed: true },
  { id: 'letters', slug: 'Lighthouse', pages: 2, printed: true },
  { id: 'clay', slug: 'Red clay', pages: 2, printed: true },
  { id: 'mills', slug: 'Windmills', pages: 2, printed: true },
  {
    id: 'credits',
    kind: 'credits',
    title: 'Credits',
    slug: 'Credits',
    pages: 1,
    status: 'sent',
    printed: true,
    note: 'Everyone who wrote, drew and photographed the issue.',
  },
  { id: 'ad-end', kind: 'ad', pages: 1, printed: true },
  {
    id: 'back',
    kind: 'back',
    title: 'Back cover',
    slug: 'Back',
    pages: 1,
    status: 'sent',
    printed: true,
    note: 'The view from the ferry, without a word on it.',
  },
].map((item) => {
  if (item.kind === 'ad')
    return {
      ...item,
      title: 'Advertisement',
      slug: 'Ad',
      status: 'sent',
      note: 'A full page, booked and paid. The file is with the printer.',
    };
  if (item.kind === 'open')
    return {
      ...item,
      title: 'Open page',
      slug: 'Open',
      status: 'open',
      note: 'Nothing is planned here yet. A new draft takes the open pages first.',
    };
  return { kind: 'story', ...item };
});

/**
 * Give every item its page numbers. Pages that have gone to press keep theirs, so whatever does
 * not fit in front of them is over.
 */
export function paginate(items) {
  let page = 1;
  let printed = printedFrom;
  return items.map((item) => {
    const start = item.printed ? printed : page;
    if (item.printed) printed += item.pages;
    else page += item.pages;
    const end = start + item.pages - 1;
    return { item, start, end, over: item.printed ? 0 : Math.max(0, end - printedFrom + 1) };
  });
}
/** How many pages do not fit, or 0. */
export const pagesOver = (items) =>
  Math.max(
    0,
    items.reduce((sum, item) => sum + (item.printed ? 0 : item.pages), 0) - printedFrom + 1,
  );

export const canMove = (item) =>
  Boolean(item) && item.kind !== 'open' && !item.keep && !item.printed;
/** The places a story can go: behind the front pages and before the section on press. */
export function bounds(items) {
  const last = items.findIndex((item) => item.printed);
  let first = items.findLastIndex((item) => item.keep) + 1;
  // The advertisement beside the contents page was booked for that place.
  if (items[first]?.id === 'ad-contents') first++;
  return { first, last };
}

/** Put an item before the one that is now at `index`. */
export function place(items, item, index) {
  const from = items.indexOf(item);
  const next = items.filter((other) => other !== item);
  next.splice(index > from ? index - 1 : index, 0, item);
  return next;
}

/** Whether the open pages from `index` on are enough for the story. */
export function fits(items, item, index) {
  const run = items.slice(index, index + item.pages);
  return run.length === item.pages && run.every(({ kind }) => kind === 'open');
}
/**
 * Drop a story at `index`. On open pages that are enough for it, it takes them and leaves its own
 * pages open. Anywhere else the pages in between move up.
 */
export function drop(items, item, index) {
  if (!fits(items, item, index)) return place(items, item, index);
  const open = items.slice(index, index + item.pages);
  return items.flatMap((other, at) => {
    if (other === item) return open;
    if (at === index) return [item];
    return open.includes(other) ? [] : [other];
  });
}

let opened = 2;
const openPage = () => ({ ...issue.find((item) => item.kind === 'open'), id: 'open-' + ++opened });

/** Extra pages take the nearest open ones. What is left over runs past the end. */
function takeOpen(items, near, count) {
  const next = [...items];
  for (; count > 0; count--) {
    const open = next
      .map((item, index) => ({ item, index }))
      .filter(({ item }) => item.kind === 'open')
      .sort((a, b) => Math.abs(a.index - near) - Math.abs(b.index - near))[0];
    if (!open) break;
    next.splice(open.index, 1);
    if (open.index < near) near--;
  }
  return next;
}
export function resize(items, id, pages) {
  const index = items.findIndex((item) => item.id === id);
  const before = items[index].pages;
  const next = items.with(index, { ...items[index], pages });
  if (pages > before) return takeOpen(next, index, pages - before);
  // Pages that were over disappear. The others stay behind as open ones.
  const freed = Math.max(0, before - pages - pagesOver(items));
  next.splice(index + 1, 0, ...Array.from({ length: freed }, openPage));
  return next;
}
export function add(items, item) {
  let index = items.findIndex((other) => other.kind === 'open');
  if (index < 0) index = bounds(items).last;
  return takeOpen(items.toSpliced(index, 0, item), index, item.pages);
}
export function remove(items, id) {
  const index = items.findIndex((item) => item.id === id);
  return resize(items, id, 0).filter((item) => item.id !== id || index < 0);
}

/* ---------- A plan kept for the next visit ---------- */

export const longestStory = 12;
const isOpen = ({ kind }) => kind === 'open';

/** The issue a kept plan was made from. After a change to it, plans kept before no longer fit. */
const editionOf = (issue) =>
  JSON.stringify(
    issue.map(({ id, pages, status, keep, printed }) => [id, pages, status, keep, printed]),
  );

/** Whether two plans have the same pages in the same order and state. */
export function samePlan(one, other) {
  const outline = (items) =>
    JSON.stringify(items.map((item) => isOpen(item) || [item.id, item.pages, item.status]));
  return outline(one) === outline(other);
}
/** Only what a person can change. Words come from the register and the drafts. */
export const pack = (items, issue) => ({
  edition: editionOf(issue),
  items: items.map((item) => {
    const { id, pages, status, updated } = item;
    return isOpen(item) ? { open: true } : { id, pages, status, updated };
  }),
});
/**
 * A kept plan, with the drafts in it. It is rebuilt from the issue and checked as a whole, so
 * anything that is not a complete plan of this issue gives null.
 */
export function unpack(kept, issue, drafts) {
  if (kept?.edition !== editionOf(issue) || !Array.isArray(kept.items)) return null;
  const known = new Map(
    [...issue, ...drafts].filter((item) => !isOpen(item)).map((item) => [item.id, item]),
  );
  const items = [];
  for (const entry of kept.items) {
    if (entry?.open === true) {
      items.push(openPage());
      continue;
    }
    const item = known.get(entry?.id);
    const { pages, status, updated } = entry ?? {};
    if (!item || !Object.hasOwn(statuses, status)) return null;
    if (!Number.isInteger(pages) || pages < 1 || pages > longestStory) return null;
    const fixed = item.printed || item.kind === 'ad';
    if (fixed && status !== item.status) return null;
    if ((fixed || item.kind !== 'story') && pages !== item.pages) return null;
    known.delete(item.id);
    items.push({
      ...item,
      pages,
      status,
      updated: Number.isFinite(Date.parse(updated)) ? updated : item.updated,
    });
  }
  const missing = [...known.values()];
  if (missing.some((item) => issue.includes(item))) return null;
  // The front pages and the section on press never move, and no page can be unaccounted for.
  const ends = (list) => {
    const { first, last } = bounds(list);
    return [...list.slice(0, first), null, ...list.slice(last)].map((item) => item?.id).join();
  };
  const planned = items.reduce((sum, item) => sum + (item.printed ? 0 : item.pages), 0);
  if (ends(items) !== ends(issue) || planned < printedFrom - 1) return null;
  if (planned >= printedFrom && items.some(isOpen)) return null;
  return missing.reduce(add, items);
}

export const range = (start, end, words) =>
  start === end
    ? String(start)
    : start + (words ? (end - start > 1 ? ' to ' : ' and ') : '–') + end;
export const pagesLabel = (start, end, words) =>
  (start === end ? 'Page ' : 'Pages ') + range(start, end, words);
export const sectionOf = (page) => sections[Math.floor((page - 1) / sectionSize)];
