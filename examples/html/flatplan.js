/*
  The flatplan: every page of the issue in order, one row for each printed section. It draws the
  plan and turns a drag, a held finger or the keyboard into "put this story before that one".
*/
import {
  bounds,
  canMove,
  drop as dropAt,
  fits,
  pagesLabel,
  pagesOver,
  paginate,
  place,
  range,
  sectionOf,
  sections,
  sectionSize,
  statuses,
} from './plan.js';
import { drawPage, make } from './pages.js';

const lastOpenPage = sections.findIndex((section) => section.printed) * sectionSize;
/** A press that moves this far is a drag. A finger has to rest first, because it also scrolls. */
const slack = 5;
const holdTime = 320;
/** This close to the top or bottom of the window, a drag scrolls the page. */
const edge = 72;

const plural = (count, word) => count + ' ' + word + (count === 1 ? '' : 's');
const stateLabel = (item) =>
  item.kind === 'open' ? '' : statuses[item.status].label.toLowerCase();

/** What still has to happen before a section closes. */
export function sectionNote(section, entries) {
  if (section.printed) return { text: 'All 16 pages are printed' };
  const waiting = entries.filter(({ item }) => item.status !== 'sent');
  const pages = waiting.reduce((sum, { count }) => sum + count, 0);
  if (!pages) return { text: 'All 16 pages are sent', tone: 'success' };
  const left = plural(pages, 'page') + ' to send';
  const stories = (status) =>
    waiting.filter(({ item }) => item.status === status).map(({ item }) => item.slug);
  const drafts = stories('draft');
  const reviews = stories('review');
  if (section.next && drafts.length)
    return {
      text: left,
      alert:
        drafts.length === 1
          ? drafts[0] + ' is still a draft'
          : drafts.length + ' stories are still drafts',
      tone: 'warning',
    };
  const open = waiting.reduce(
    (sum, { item, count }) => sum + (item.kind === 'open' ? count : 0),
    0,
  );
  if (section.next && open)
    return {
      text: left,
      alert: open === 1 ? '1 page is open' : open + ' pages are open',
      tone: 'warning',
    };
  if (section.next && reviews.length)
    return {
      text: left,
      alert:
        reviews.length === 1
          ? reviews[0] + ' is still in review'
          : reviews.length + ' stories are still in review',
      tone: 'warning',
    };
  return { text: left };
}

export function createFlatplan(root, { onSelect, onOpen, onMove, onSettle, announce }) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  /** Page elements outlive a redraw, so pictures do not load again and pages can travel. */
  const drawn = new Map();
  let entries = [];
  let selected = { id: null, page: 0 };
  let matches = () => true;
  let lifted = null;
  let drag = null;
  let settled;

  for (const page of root.querySelectorAll('.page[data-key]')) drawn.set(page.dataset.key, page);

  const items = () => entries.map(({ item }) => item);
  const leaves = () => [...root.querySelectorAll('.leaf')];
  const leafOf = (id) => root.querySelector(`.leaf[data-id="${CSS.escape(id)}"]`);

  /* ---------- Drawing ---------- */

  function pageElement(entry, index) {
    const { item, start } = entry;
    const number = start + index;
    const key = item.id + ':' + index;
    const side = number % 2 ? 'right' : 'left';
    const face = [item.pages, item.title].join('|');
    let page = drawn.get(key);
    // The pages that came with the document show the issue as it is planned here.
    if (page && !page.dataset.face) page.dataset.face = face;
    // The contents page lists the others, so it is printed again every time.
    if (!page || page.dataset.face !== face || item.kind === 'contents') {
      const old = page;
      page = drawPage(item, index, { issue: entries });
      if (old) page.dataset.state = old.dataset.state;
      page.dataset.key = key;
      page.dataset.face = face;
      drawn.set(key, page);
    }
    page.dataset.side = side;
    return page;
  }

  function leaf(entry, from, to) {
    const { item } = entry;
    const pages = [];
    for (let number = from; number <= to; number++)
      pages.push(pageElement(entry, number - entry.start));
    const story = item.kind === 'story';
    const name = [pagesLabel(from, to, true), item.title, story && item.section, stateLabel(item)]
      .filter(Boolean)
      .join(', ');
    // The cover, the contents and the advertisements already say on the page what they are.
    // Open pages that face each other share one name.
    const facesOpen =
      item.kind === 'open' && from % 2 && entries[entries.indexOf(entry) - 1]?.item.kind === 'open';
    const named =
      from === entry.start &&
      !facesOpen &&
      (story || item.kind === 'open' || item.status === 'draft');
    const slug = make('span', { class: 'slug' }, named ? item.slug : '');
    const folio = (number) => make('span', { class: 'folio' }, String(number));
    const caption = make('span', { class: 'caption', 'aria-hidden': 'true' });
    if (from !== to) caption.append(folio(from), slug, folio(to));
    else if (from % 2) caption.append(slug, folio(from));
    else caption.append(folio(from), slug);
    return make(
      story ? 'a' : 'span',
      {
        class: 'leaf',
        href: story ? '#story-' + item.id : null,
        draggable: story ? 'false' : null,
        role: 'option',
        tabindex: '-1',
        'data-id': item.id,
        'data-page': from,
        'data-kind': item.kind,
        'data-state': item.status,
        'data-section': item.section,
        'data-pages': to - from + 1,
        'data-movable': canMove(item) ? '' : null,
        'data-runs-on': to < entry.end && to % sectionSize ? '' : null,
      },
      make('span', { class: 'visually-hidden' }, name),
      make('span', { class: 'paper', 'aria-hidden': 'true' }, ...pages),
      make('span', { class: 'mark', 'aria-hidden': 'true' }),
      caption,
    );
  }

  /** Two pages that face each other, or the single one a section starts or ends with. */
  function spread(numbers, printed) {
    // Pages that are over have the numbers of printed ones, so a row says which it shows.
    const found = numbers.map((number) =>
      entries.find(
        ({ item, start, end }) =>
          number >= start && number <= end && Boolean(item.printed) === printed,
      ),
    );
    const parts = [];
    found.forEach((entry, index) => {
      const part = parts.at(-1);
      if (part && part.entry === entry) part.to = numbers[index];
      else if (entry) parts.push({ entry, from: numbers[index], to: numbers[index] });
    });
    return make(
      'li',
      {
        class: 'spread',
        role: 'none',
        'data-single': numbers.length > 1 ? null : numbers[0] % 2 ? 'right' : 'left',
      },
      ...parts.map(({ entry, from, to }) => leaf(entry, from, to)),
    );
  }
  function spreads(first, last, printed = false) {
    const list = [];
    for (let page = first; page <= last;) {
      const pair = page % 2 === 0 && page < last;
      list.push(spread(pair ? [page, page + 1] : [page], printed));
      page += pair ? 2 : 1;
    }
    return make('ol', { class: 'spreads', role: 'none' }, ...list);
  }

  function sectionRow(section, index) {
    const first = index * sectionSize + 1;
    const last = first + sectionSize - 1;
    const inside = entries
      .filter(
        ({ item, start, end }) =>
          Boolean(item.printed) === Boolean(section.printed) && start <= last && end >= first,
      )
      .map(({ item, start, end }) => ({
        item,
        count: Math.min(end, last) - Math.max(start, first) + 1,
      }));
    const { text, alert, tone } = sectionNote(section, inside);
    const id = 'section-' + first;
    const note = make('p', { class: 'section-note', id: id + '-note', 'data-tone': tone }, text);
    if (alert)
      note.append(
        make(
          'span',
          { class: 'section-alert' },
          make('span', { 'data-ui': 'icon', 'data-icon': 'triangle-alert', 'aria-hidden': 'true' }),
          alert,
        ),
      );
    if (tone === 'success')
      note.prepend(
        make('span', { 'data-ui': 'icon', 'data-icon': 'circle-check', 'aria-hidden': 'true' }),
      );
    return make(
      'section',
      {
        class: 'plan-section',
        'data-printed': section.printed ? '' : null,
        'data-next': section.next ? '' : null,
      },
      make(
        'header',
        {},
        make('h3', { id }, pagesLabel(first, last)),
        make(
          'time',
          { datetime: section.datetime },
          ...(section.printed
            ? [make('span', { 'data-ui': 'icon', 'data-icon': 'lock', 'aria-hidden': 'true' })]
            : []),
          section.closes,
        ),
        note,
      ),
      listbox(spreads(first, last, Boolean(section.printed)), id),
    );
  }
  function listbox(list, id) {
    return make(
      'div',
      { role: 'listbox', 'aria-labelledby': id, 'aria-describedby': id + '-note' },
      list,
    );
  }
  function overRow(over) {
    return make(
      'section',
      { class: 'plan-section', 'data-over': '' },
      make(
        'header',
        {},
        make('h3', { id: 'section-over' }, plural(over, 'page') + ' over'),
        make(
          'p',
          { class: 'section-note', id: 'section-over-note' },
          'Pages 49 to 64 are printed, so the rest has to fit on 48. Cut a page or delete a draft.',
        ),
      ),
      listbox(spreads(lastOpenPage + 1, lastOpenPage + over), 'section-over'),
    );
  }

  const boxes = () =>
    new Map(
      [...drawn]
        .filter(([, page]) => page.isConnected)
        .map(([key, page]) => [key, page.getBoundingClientRect()]),
    );

  /**
   * Show another plan. With `travel`, pages glide along their row and fade in when they change
   * rows; `from` is where the pointer let the story go.
   */
  function render(next, { travel = false, from } = {}) {
    const focused =
      root.contains(document.activeElement) && document.activeElement.closest('.leaf');
    const focus = focused && {
      id: focused.dataset.id,
      at:
        Number(focused.dataset.page) -
        (entries.find(({ item }) => item.id === focused.dataset.id)?.start ?? 0),
    };
    const before = travel && !reduced.matches ? boxes() : null;
    entries = paginate(next);
    const over = pagesOver(next);
    const rows = sections.map(sectionRow);
    if (over) rows.splice(lastOpenPage / sectionSize, 0, overRow(over));
    root.replaceChildren(...rows);
    for (const [key, page] of drawn) if (!page.isConnected) drawn.delete(key);
    // A page changes state after it is back in the plan, so its pictures can fade in.
    root.getBoundingClientRect();
    for (const { item } of entries)
      for (let index = 0; index < item.pages; index++)
        drawn.get(item.id + ':' + index).dataset.state = item.status;
    root.toggleAttribute('data-over', over > 0);
    show();
    if (focus) {
      const entry = entries.find(({ item }) => item.id === focus.id);
      const target = entry && leafAt(entry.start + Math.max(0, focus.at));
      (target ?? leafOf(focus.id) ?? root.querySelector('.leaf[tabindex="0"]'))?.focus({
        preventScroll: true,
      });
    }
    if (before) glide(before, from);
  }
  function glide(before, from) {
    // Frames around the selected story wait until its pages have arrived.
    root.dataset.traveling = '';
    clearTimeout(settled);
    settled = setTimeout(() => delete root.dataset.traveling, 260);
    for (const [key, page] of drawn) {
      page.getAnimations().forEach((animation) => animation.id === 'travel' && animation.cancel());
      const now = page.getBoundingClientRect();
      const own = from && key.startsWith(from.id + ':');
      const was = own ? from.box : before.get(key);
      if (!was) {
        page.animate([{ opacity: 0 }, {}], { duration: 200, easing: 'ease-out', id: 'travel' });
        continue;
      }
      const x = was.left - now.left;
      const y = was.top - now.top;
      if (Math.abs(x) < 1 && Math.abs(y) < 1) continue;
      // Pages that wrap to another row would cross the whole plan, so they fade in instead.
      if (!own && Math.abs(y) > now.height / 2)
        page.animate([{ opacity: 0 }, {}], { duration: 260, easing: 'ease-out', id: 'travel' });
      else
        page.animate(
          [
            { transform: `translate(${x}px, ${y}px)`, zIndex: own ? 1 : 0 },
            { transform: 'none', zIndex: own ? 1 : 0 },
          ],
          {
            duration: own ? 320 : 280,
            easing: 'cubic-bezier(0.23, 1, 0.32, 1)',
            id: 'travel',
          },
        );
    }
  }

  /** Mark the selected story, the spread on the proof, and what the filters leave out. */
  function show() {
    let stop;
    for (const element of leaves()) {
      const { id, page, pages } = element.dataset;
      const own = id === selected.id;
      const current = own && selected.page >= +page && selected.page < +page + +pages;
      element.toggleAttribute('data-selected', own);
      element.toggleAttribute('data-current', current);
      element.setAttribute('aria-selected', String(current));
      element.toggleAttribute('data-lifted', id === lifted?.id);
      element.toggleAttribute(
        'data-faded',
        !matches(entries.find(({ item }) => item.id === id)?.item),
      );
      element.tabIndex = -1;
      if (current) stop = element;
    }
    // One tab stop for each section; arrow keys do the rest.
    for (const list of root.querySelectorAll('[role="listbox"]'))
      (list.contains(stop) ? stop : list.querySelector('.leaf'))?.setAttribute('tabindex', '0');
  }
  const leafAt = (page) =>
    leaves().find(({ dataset }) => page >= +dataset.page && page < +dataset.page + +dataset.pages);

  /* ---------- Keyboard ---------- */

  const describe = (id) => {
    const entry = entries.find(({ item }) => item.id === id);
    const where = pagesLabel(entry.start, entry.end, true);
    return entry.end > lastOpenPage && !entry.item.printed
      ? where + ', past the last open page'
      : where + ', ' + sectionOf(entry.end).short;
  };
  function lift(id) {
    const item = items().find((other) => other.id === id);
    if (!canMove(item)) {
      announce(
        item.printed
          ? 'Pages 49 to 64 are on press and cannot move.'
          : item.kind === 'open'
            ? 'This page is open. There is nothing to move.'
            : item.title + ' keeps its place at the front of the issue.',
      );
      return;
    }
    lifted = { id, before: items() };
    root.dataset.moving = 'keyboard';
    show();
    announce(
      item.title +
        ' lifted from ' +
        pagesLabel(...span(id), true).toLowerCase() +
        '. Arrow keys move it, Enter drops it, Escape puts it back.',
    );
  }
  const span = (id) => {
    const { start, end } = entries.find(({ item }) => item.id === id);
    return [start, end];
  };
  /** Each press takes the story past its neighbor, and the plan follows at once. */
  function step(id, direction) {
    const list = items();
    const from = list.findIndex((item) => item.id === id);
    const { first, last } = bounds(list);
    const to = direction < 0 ? from - 1 : from + 2;
    if (to < first || to > last)
      return announce(
        direction < 0 ? 'The front pages keep their place.' : 'Pages 49 to 64 are on press.',
      );
    render(place(list, list[from], to));
    follow(id);
    announce(describe(id));
  }
  function follow(id) {
    const target = leafOf(id);
    target.focus({ preventScroll: true });
    onSettle?.(id);
    target.scrollIntoView({ block: 'nearest', behavior: 'instant' });
  }
  function drop(keep) {
    const { id, before } = lifted;
    const next = items();
    lifted = null;
    delete root.dataset.moving;
    const changed = next.some((item, index) => item !== before[index]);
    if (!keep) {
      render(before);
      follow(id);
      announce('Put back on ' + pagesLabel(...span(id), true).toLowerCase() + '.');
    } else {
      show();
      if (changed) onMove(id, next, { before });
      else announce('Dropped where it was.');
    }
  }

  /** The leaf above or below, by its place on screen. */
  function vertical(from, direction) {
    const box = from.getBoundingClientRect();
    const middle = box.left + box.width / 2;
    let best;
    for (const other of leaves()) {
      const { left, width, top } = other.getBoundingClientRect();
      const away = (top - box.top) * direction;
      if (away < box.height / 2) continue;
      const score = away * 1000 + Math.abs(left + width / 2 - middle);
      if (!best || score < best.score) best = { other, score };
    }
    return best?.other;
  }
  let typed = '';
  let typedAt = 0;
  root.addEventListener('keydown', (event) => {
    const current = event.target.closest('.leaf');
    if (!current || event.metaKey || event.ctrlKey || event.altKey) return;
    const { key } = event;
    const rtl = getComputedStyle(root).direction === 'rtl';
    const along = { ArrowRight: rtl ? -1 : 1, ArrowLeft: rtl ? 1 : -1 }[key];
    if (lifted) {
      const direction = along ?? { ArrowDown: 1, ArrowUp: -1 }[key];
      if (direction) step(lifted.id, direction);
      else if (key === 'Enter' || key === ' ') drop(true);
      else if (key === 'Escape') drop(false);
      else if (key === 'Tab') return drop(true);
      else return;
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    const all = leaves();
    let target;
    if (along) target = all[all.indexOf(current) + along];
    else if (key === 'ArrowDown') target = vertical(current, 1);
    else if (key === 'ArrowUp') target = vertical(current, -1);
    else if (key === 'Home') target = all[0];
    else if (key === 'End') target = all.at(-1);
    else if (key === ' ') lift(current.dataset.id);
    else if (key === 'Enter') onOpen(current.dataset.id, Number(current.dataset.page));
    else if (key.length === 1) {
      // Typing the start of a name goes to it, as in any list.
      typed = event.timeStamp - typedAt > 700 ? key : typed + key;
      typedAt = event.timeStamp;
      const fits = ({ dataset }) =>
        items()
          .find(({ id }) => id === dataset.id)
          .slug.toLowerCase()
          .startsWith(typed.toLowerCase());
      const after = all.indexOf(current) + (typed.length > 1 ? 0 : 1);
      target = [...all.slice(after), ...all.slice(0, after)].find(fits);
    } else return;
    event.preventDefault();
    if (!target) return;
    onSelect(target.dataset.id, Number(target.dataset.page));
    target.focus();
  });
  root.addEventListener('focusout', (event) => {
    // A redraw also moves focus, but then it lands on the plan again.
    if (lifted && event.relatedTarget && !root.contains(event.relatedTarget)) drop(true);
  });

  /* ---------- Pointer ---------- */

  root.addEventListener('click', (event) => {
    const target = event.target.closest('.leaf');
    if (!target || event.metaKey || event.ctrlKey || event.shiftKey) return;
    event.preventDefault();
    if (lifted) drop(true);
    const page = pageUnder(event) ?? Number(target.dataset.page);
    onSelect(target.dataset.id, page, { pointer: true });
    leafOf(target.dataset.id) && (leafAt(page) ?? target).focus({ preventScroll: true });
  });
  function pageUnder(event) {
    const page = event.target.closest('.page');
    if (!page) return null;
    const target = page.closest('.leaf');
    return Number(target.dataset.page) + [...page.parentElement.children].indexOf(page);
  }

  function press(target, x, y, touch) {
    const id = target.dataset.id;
    drag = { id, x, y, startX: x, startY: y, touch, target };
    if (touch) drag.timer = setTimeout(begin, holdTime);
  }
  function begin() {
    const { id, x, y, target } = drag;
    if (!canMove(items().find((item) => item.id === id))) return cancel();
    const paper = target.querySelector('.paper');
    const box = paper.getBoundingClientRect();
    const entry = entries.find(({ item }) => item.id === id);
    const ghost = make('div', { class: 'ghost', 'aria-hidden': 'true' }, paper.cloneNode(true));
    if (entry.item.pages > 2) ghost.classList.add('thick');
    ghost.toggleAttribute('data-touch', drag.touch);
    drag.label = make('span', { class: 'ghost-label' });
    ghost.append(drag.label);
    ghost.style.setProperty('--page', box.width / paper.children.length + 'px');
    Object.assign(drag, { active: true, ghost, box, gripX: x - box.left, gripY: y - box.top });
    // Nothing in the plan moves until the drop, so places are measured once, in page coordinates.
    drag.pages = entries.flatMap(({ item, start }) =>
      [...Array(item.pages).keys()].map((index) => {
        const { left, right, top, bottom, width } = drawn
          .get(item.id + ':' + index)
          .getBoundingClientRect();
        return {
          item,
          index,
          number: start + index,
          left,
          right,
          width,
          top: top + scrollY,
          bottom: bottom + scrollY,
        };
      }),
    );
    drag.marker = make('div', { class: 'marker', 'aria-hidden': 'true' });
    root.append(drag.marker, ghost);
    root.dataset.moving = 'pointer';
    document.documentElement.classList.add('is-dragging');
    for (const element of leaves())
      element.toggleAttribute('data-lifted', element.dataset.id === id);
    getSelection()?.removeAllRanges();
    if (drag.touch) navigator.vibrate?.(8);
    track();
    drag.frame = requestAnimationFrame(scrollNearEdge);
  }
  /** Follow the pointer and work out where the story would land. */
  function track() {
    const { x, y, ghost, gripX, gripY, pages, id } = drag;
    ghost.style.transform = `translate(${x - gripX}px, ${y - gripY}px)`;
    const height = pages[0].bottom - pages[0].top;
    const documentY = y + scrollY;
    let near;
    for (const page of pages) {
      const dx = Math.max(page.left - x, 0, x - page.right);
      const dy = Math.max(page.top - documentY, 0, documentY - page.bottom - height * 0.4);
      const distance = dx + dy * 3;
      if (!near || distance < near.distance) near = { page, distance };
    }
    const list = items();
    const { first, last } = bounds(list);
    const rtl = getComputedStyle(root).direction === 'rtl';
    let index = -1;
    if (near && near.distance < height * 2) {
      const { page } = near;
      const half = (rtl ? page.right - x : x - page.left) / page.width;
      const at = list.indexOf(page.item);
      index = at + (page.index + half > page.item.pages / 2 ? 1 : 0);
      // Over open pages the story takes them, whichever of them the pointer is on.
      if (page.item.kind === 'open') {
        const moving = list.find((item) => item.id === id);
        for (let start = Math.max(0, at - moving.pages + 1); start <= at; start++)
          if (fits(list, moving, start)) index = start;
      }
      if (index < first || index > last || page.item.printed) index = -1;
    }
    drag.index = index;
    const from = list.findIndex((item) => item.id === id);
    const still = index === from || index === from + 1;
    drag.changes = index >= 0 && !still;
    ghost.toggleAttribute('data-refused', index < 0);
    if (index < 0) {
      drag.marker.hidden = true;
      drag.label.textContent = near?.page.item.printed ? 'On press' : 'Not here';
      return;
    }
    const landed = paginate(dropAt(list, list[from], index)).find(({ item }) => item.id === id);
    drag.label.textContent =
      pagesLabel(landed.start, landed.end) +
      ', ' +
      (landed.over ? 'over' : sectionOf(landed.end).short);
    // The label is as wide as its words, so near the side of the window it moves in.
    const half = drag.label.offsetWidth / 2 + 8;
    const middle = x - gripX + drag.box.width / 2;
    const kept = Math.min(Math.max(middle, half), innerWidth - half);
    drag.label.style.translate = `calc(-50% + ${kept - middle}px)`;
    drag.marker.hidden = still;
    if (still) return;
    const origin = root.getBoundingClientRect();
    const fill = fits(list, list[from], index);
    drag.marker.toggleAttribute('data-fill', fill);
    // The bar stands before the page it would push along, or after the last one in the row.
    const next = pages.find((page) => page.item === list[index] && page.index === 0);
    const previous = pages.findLast((page) => page.item === list[index - 1]);
    const after = !fill && (near.page.item === previous?.item || !next);
    const beside = after ? previous : next;
    let left = after === rtl ? beside.left : beside.right;
    let width = 0;
    if (fill) {
      const taken = pages.filter(
        ({ item, top }) =>
          list.indexOf(item) >= index &&
          list.indexOf(item) < index + list[from].pages &&
          top === beside.top,
      );
      left = Math.min(...taken.map((page) => page.left));
      width = Math.max(...taken.map((page) => page.right)) - left;
    } else {
      // Between two spreads it stands in the middle of the gap.
      const facing = beside.number % 2 === (after ? 0 : 1);
      if (!facing) left += (after === rtl ? -1 : 1) * 5;
    }
    Object.assign(drag.marker.style, {
      transform: `translate(${left - origin.left}px, ${beside.top - scrollY - origin.top}px)`,
      blockSize: beside.bottom - beside.top + 'px',
      inlineSize: width ? width + 'px' : '',
    });
  }
  function scrollNearEdge() {
    if (!drag?.active) return;
    const { y } = drag;
    const depth = y < edge ? y - edge : y > innerHeight - edge ? y - innerHeight + edge : 0;
    if (depth) {
      scrollBy({ top: Math.max(-16, Math.min(16, depth / 5)), behavior: 'instant' });
      track();
    }
    drag.frame = requestAnimationFrame(scrollNearEdge);
  }
  function finish(keep) {
    if (!drag) return;
    clearTimeout(drag.timer);
    if (!drag.active) {
      drag = null;
      return;
    }
    const { id, index, changes, ghost, marker, frame, box } = drag;
    const from = ghost.firstElementChild.getBoundingClientRect();
    cancelAnimationFrame(frame);
    const list = items();
    ghost.remove();
    marker.remove();
    delete root.dataset.moving;
    document.documentElement.classList.remove('is-dragging');
    drag = null;
    if (keep && changes)
      onMove(
        id,
        dropAt(
          list,
          list.find((item) => item.id === id),
          index,
        ),
        { before: list, from: { id, box: from } },
      );
    else {
      show();
      const lead = drawn.get(id + ':0');
      const now = lead.getBoundingClientRect();
      if (!reduced.matches)
        for (const page of lead.parentElement.children)
          page.animate(
            [
              { transform: `translate(${from.left - now.left}px, ${from.top - now.top}px)` },
              { transform: 'none' },
            ],
            {
              duration: 260,
              easing: 'cubic-bezier(0.23, 1, 0.32, 1)',
              id: 'travel',
            },
          );
    }
  }
  const cancel = () => finish(false);

  root.addEventListener('pointerdown', (event) => {
    if (event.pointerType === 'touch' || event.button || drag) return;
    const target = event.target.closest('.leaf');
    if (target) press(target, event.clientX, event.clientY, false);
  });
  addEventListener('pointermove', (event) => {
    if (!drag || drag.touch) return;
    Object.assign(drag, { x: event.clientX, y: event.clientY });
    if (drag.active) track();
    else if (Math.hypot(drag.x - drag.startX, drag.y - drag.startY) > slack) begin();
  });
  addEventListener('pointerup', (event) => {
    if (!drag || drag.touch) return;
    if (drag.active) {
      // The click that ends a drag is not a selection.
      addEventListener('click', stopClick, { capture: true, once: true });
      setTimeout(() => removeEventListener('click', stopClick, { capture: true }));
      event.preventDefault();
    }
    finish(true);
  });
  const stopClick = (event) => {
    event.preventDefault();
    event.stopPropagation();
  };
  addEventListener('pointercancel', () => drag && !drag.touch && cancel());
  addEventListener('blur', () => drag && cancel());
  addEventListener(
    'keydown',
    (event) => {
      if (event.key !== 'Escape' || !drag?.active) return;
      event.preventDefault();
      event.stopPropagation();
      cancel();
    },
    { capture: true },
  );

  root.addEventListener(
    'touchstart',
    (event) => {
      if (drag) return cancel();
      const target = event.target.closest('.leaf');
      if (target && event.touches.length === 1)
        press(target, event.touches[0].clientX, event.touches[0].clientY, true);
    },
    { passive: true },
  );
  root.addEventListener(
    'touchmove',
    (event) => {
      if (!drag?.touch) return;
      const { clientX: x, clientY: y } = event.touches[0];
      if (!drag.active) {
        // The finger is scrolling the page.
        if (Math.hypot(x - drag.startX, y - drag.startY) > 8) cancel();
        return;
      }
      event.preventDefault();
      Object.assign(drag, { x, y });
      track();
    },
    { passive: false },
  );
  root.addEventListener('touchend', (event) => {
    if (!drag?.touch) return;
    if (drag.active) event.preventDefault();
    finish(true);
  });
  root.addEventListener('touchcancel', () => drag?.touch && cancel());
  root.addEventListener('contextmenu', (event) => drag?.touch && event.preventDefault());
  root.addEventListener('dragstart', (event) => event.preventDefault());

  return {
    render,
    /** Which spread is on the proof. */
    select(id, page) {
      selected = { id, page };
      show();
    },
    filter(test) {
      matches = test;
      show();
    },
    leafOf,
    describe,
    get entries() {
      return entries;
    },
  };
}
