/*
  Draws the pages of the magazine. A layout is a list of boxes measured in hundredths of the page
  width, so the same page works 56 pixels wide in the plan and 172 pixels wide as a proof.
  pages.css turns the numbers into sizes and shows how finished a page is.
*/

const shots = {
  vineyard: new URL('./art/vineyard.webp', import.meta.url).href,
  harbour: new URL('./art/harbour.webp', import.meta.url).href,
  type: new URL('./art/type.webp', import.meta.url).href,
  flores: new URL('./art/flores.webp', import.meta.url).href,
};
/** Page height, in the same units as the boxes. */
const H = 130;

export function make(tag, attributes = {}, ...children) {
  const element = document.createElement(tag);
  for (const [name, value] of Object.entries(attributes))
    if (value != null) element.setAttribute(name, value);
  element.append(...children);
  return element;
}

/* Boxes. x, y, width and height, then what is in them. */
const photo = (x, y, w, h, shot, focus = '50% 50%', zoom = 1) => ({
  is: 'photo',
  x,
  y,
  w,
  h,
  shot,
  focus,
  zoom,
});
const art = (x, y, w, h, name) => ({ is: 'art', x, y, w, h, name });
const text = (x, y, w, h, cols = 2, more) => ({ is: 'text', x, y, w, h, cols, ...more });
const head = (x, y, w, size, more) => ({ is: 'head', x, y, w, size, ...more });
const intro = (x, y, w, more) => ({ is: 'intro', x, y, w, ...more });
const quote = (x, y, w, words) => ({ is: 'quote', x, y, w, words });

/* Whole pages. */
const full = (...picture) => [photo(0, 0, 100, H, ...picture)];
const columns = (cols = 3) => [text(9, 12, 82, 106, cols)];
const above = (...picture) => [photo(9, 12, 82, 54, ...picture), text(9, 74, 82, 44, 3)];
const below = (...picture) => [text(9, 12, 82, 40, 3), photo(0, 60, 100, 70, ...picture)];
const pulled = (words) => [quote(9, 22, 78, words), text(9, 78, 82, 40, 2)];
const last = () => [text(9, 12, 82, 62, 3, { ends: true })];
/** One composition across the fold: each page shows its own half. */
const across = (...boxes) => [boxes, boxes.map((box) => ({ ...box, x: box.x - 100 }))];

const layouts = {
  street: () => [
    [
      photo(9, 12, 39.5, 49, 'harbour', '10% 88%', 3),
      photo(51.5, 12, 39.5, 49, 'harbour', '64% 92%', 3.2),
      photo(9, 64, 82, 54, 'harbour', '38% 100%', 1.7),
    ],
    [head(9, 12, 78, 15), intro(9, 47, 60), text(9, 72, 82, 46, 3, { cap: true })],
  ],
  regatta: () => [
    ...across(
      photo(0, 0, 200, 90, 'harbour', '50% 18%', 1.15),
      head(9, 97, 90, 15),
      intro(109, 98.5, 70),
    ),
    pulled('Seven people, one boat, no engine.'),
    full('harbour', '88% 30%', 2.3),
  ],
  bread: () => [
    [art(0, 0, 100, H, 'bread')],
    [head(9, 12, 82, 15), intro(9, 47, 62), text(9, 72, 82, 46, 2, { cap: true })],
  ],
  tea: () => [
    [art(0, 0, 100, 60, 'tea'), head(9, 67, 82, 11.5), text(9, 97, 82, 21, 3, { ends: true })],
  ],
  weather: () =>
    across(
      art(0, 0, 142, H, 'weather'),
      head(151, 12, 42, 11),
      text(151, 62, 40, 56, 1, { cap: true, ends: true }),
    ),
  cheese: () => [
    [art(0, 0, 100, H, 'cheese')],
    [head(9, 12, 82, 14.5), intro(9, 58, 60), text(9, 84, 82, 34, 3, { cap: true })],
    columns(),
    [text(9, 12, 82, 40, 3, { ends: true }), art(9, 60, 82, 58, 'wheels')],
  ],
  vineyard: () => [
    ...across(
      photo(0, 0, 175, 90, 'vineyard', '50% 40%'),
      head(9, 97, 90, 16),
      intro(109, 98.5, 72),
    ),
    [text(9, 12, 82, 106, 3, { cap: true })],
    full('vineyard', '6% 100%', 1.5),
    above('vineyard', '74% 62%', 2.1),
    pulled('The wall is the farm. The vine is a guest.'),
    below('vineyard', '34% 24%', 2.2),
    last(),
  ],
  ferry: () => [[art(0, 0, 100, 74, 'ferry'), head(9, 82, 82, 10.5), text(9, 107, 82, 12, 3)]],
  flores: () => [
    full('flores', '50% 40%'),
    [head(9, 12, 80, 18), intro(9, 54, 60), text(9, 80, 82, 38, 3, { cap: true })],
    [art(0, 0, 100, H, 'walks')],
    columns(),
    [photo(9, 12, 82, 70, 'flores', '100% 88%', 1.9), text(9, 90, 82, 28, 3)],
    [text(9, 12, 82, 48, 3, { ends: true }), photo(38, 68, 53, 50, 'flores', '10% 72%', 2.4)],
  ],
  harbour: () =>
    across(
      art(0, 0, 200, 74, 'tide'),
      head(9, 82, 96, 14),
      text(118, 83, 73, 35, 3, { cap: true, ends: true }),
    ),
  type: () => [
    full('type', '40% 50%', 1.05),
    [head(9, 12, 72, 18), intro(9, 54, 60), text(9, 80, 82, 38, 2, { cap: true })],
    pulled('You can hear a worn letter.'),
    [photo(9, 12, 82, 62, 'type', '26% 82%', 2), text(9, 82, 82, 36, 3, { ends: true })],
  ],
  lookout: () =>
    across(
      art(0, 0, 200, H, 'lookout'),
      head(9, 12, 86, 17, { light: true }),
      intro(9, 52, 58, { light: true }),
    ),
  post: () => [
    [art(9, 12, 82, 58, 'stamp'), head(9, 78, 82, 10.5), text(9, 94, 82, 24, 3, { ends: true })],
  ],
  ridge: () => [
    [head(9, 12, 82, 16.5), intro(9, 50, 60), text(9, 78, 82, 40, 3, { cap: true })],
    full('flores', '4% 66%', 2.1),
    [photo(0, 0, 100, 62, 'flores', '30% 46%', 1.6), text(9, 72, 82, 46, 3)],
    [
      quote(9, 14, 80, 'Cut in March, or lose the road by June.'),
      text(9, 72, 82, 46, 2, { ends: true }),
    ],
  ],
  walls: () => [
    [head(9, 12, 82, 16), intro(9, 58, 60), text(9, 82, 82, 36, 2, { cap: true, ends: true })],
    full('vineyard', '88% 86%', 1.9),
  ],
  letters: () =>
    across(
      art(0, 0, 200, H, 'lighthouse'),
      head(112, 78, 80, 15, { light: true }),
      intro(112, 111, 74, { light: true }),
    ),
  clay: () => across(art(0, 0, 200, H, 'clay'), head(9, 12, 84, 18)),
  mills: () => [
    [art(0, 0, 100, H, 'mill')],
    [head(9, 12, 80, 16.5), intro(9, 48, 62), text(9, 76, 82, 42, 2, { cap: true, ends: true })],
  ],
  cover: () => [
    [
      head(8, 7, 84, 17.6, { words: 'Island Journal', centered: true }),
      photo(8, 28, 84, 84, 'vineyard', '36% 40%', 1.04),
      intro(8, 116, 84, { words: 'Working the black sand', centered: true }),
    ],
  ],
  contents: () => [
    [head(9, 10, 82, 15, { words: 'Contents' }), { is: 'list', x: 9, y: 31, w: 82, h: 90 }],
  ],
  letter: () => [
    [
      head(9, 14, 70, 14, { words: 'From the desk' }),
      text(9, 50, 54, 64, 1, { cap: true, ends: true }),
    ],
  ],
  credits: () => [[head(9, 10, 82, 12, { words: 'Credits' }), text(9, 34, 82, 84, 4)]],
  back: () => [[art(0, 0, 100, H, 'crossing')]],
};
/* Pages added in the plan, and stories nobody has designed yet. */
const spare = [
  (story) => [
    head(9, 12, 82, story.title.length > 48 ? 10.5 : 14.5),
    intro(9, 62, 66),
    text(9, 88, 82, 30, 3),
  ],
  () => columns(),
  () => [text(9, 12, 82, 106, 2)],
  () => [text(9, 12, 82, 48, 3), text(9, 68, 82, 50, 3)],
];

function boxesFor(item, index) {
  const pages = layouts[item.id]?.();
  // A story cut shorter keeps its opening and its ending.
  if (pages && item.pages < pages.length && index > 0 && index === item.pages - 1 && item.pages > 2)
    return pages.at(-1);
  return pages?.[index] ?? spare[pages ? 1 + (index % 3) : Math.min(index, 1 + (index % 3))](item);
}

function draw(box, item, issue) {
  const { is, x, y, w, h } = box;
  const style = `--x:${+x.toFixed(2)};--y:${y};--w:${w}` + (h ? `;--h:${h}` : '');
  const classes = (...more) => ['box', is, ...more.filter(Boolean)].join(' ');
  if (is === 'photo')
    return make(
      'span',
      { class: classes('picture'), style },
      make('img', {
        src: shots[box.shot],
        alt: '',
        draggable: 'false',
        decoding: 'async',
        style: `--focus:${box.focus};--zoom:${box.zoom}`,
      }),
    );
  if (is === 'art') {
    const drawing = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    drawing.setAttribute('viewBox', `0 0 ${w} ${h}`);
    drawing.setAttribute('preserveAspectRatio', 'xMidYMid slice');
    const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
    use.setAttribute('href', '#art-' + box.name);
    drawing.append(use);
    return make('span', { class: classes('picture'), style }, drawing);
  }
  if (is === 'text') {
    const block = make('span', {
      class: classes(box.cap && 'opens', box.ends && 'ends'),
      style: style + ';--cols:' + box.cols,
    });
    if (box.cap) block.append(make('b', {}, item.title.trim()[0].toUpperCase()));
    return block;
  }
  if (is === 'list') {
    const lines = issue
      .filter(({ item, over }) => item.kind === 'story' && !over)
      .map(({ item, start }) =>
        make('span', {}, make('b', {}, String(start)), make('span', {}, item.title)),
      );
    return make('span', { class: classes(), style: style + ';--rows:' + lines.length }, ...lines);
  }
  const words =
    box.words ?? (is === 'head' ? item.title : is === 'intro' ? (item.summary ?? '') : '');
  return make(
    'span',
    {
      class: classes(box.light && 'light', box.centered && 'centered'),
      style: style + (box.size ? ';--size:' + box.size : ''),
    },
    words,
  );
}

/**
 * One page. `status` decides how finished it looks, and `issue` is the paginated plan, which the
 * contents page prints.
 */
export function drawPage(item, index, { side, number, issue = [] } = {}) {
  const page = make('span', {
    class: 'page',
    'data-kind': item.kind,
    'data-state': item.status,
    'data-side': side,
  });
  if (item.kind === 'open') return page;
  if (item.kind === 'ad') {
    page.append(make('span', { class: 'ad' }, 'Ad'));
    return page;
  }
  const typed = make('span', { class: 'typed' });
  if (index === 0) typed.append(make('b', {}, item.title));
  const set = make(
    'span',
    { class: 'set' },
    ...boxesFor(item, index).map((box) => draw(box, item, issue)),
  );
  if (number && index > 0 && item.kind === 'story')
    set.append(make('span', { class: 'number' }, String(number)));
  page.append(typed, set);
  return page;
}
