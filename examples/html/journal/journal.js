import { enhance, notify, reportProblems } from '../../../packages/core/src/index.js';
import {
  readAppearance,
  saveAppearance,
  syncTheme,
  watchAppearance,
} from '../../../packages/core/src/theme.js';

enhance();
// The colors, corners and sizes chosen in the library's theme editor hold here too.
// The script in the head set the mode before the first paint. syncTheme keeps it from now on.
delete document.documentElement.dataset.theme;
syncTheme();
const root = document.documentElement;
const $ = (selector) => document.querySelector(selector);
const store = {
  get: (key) => {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  set: (key, value) => {
    try {
      localStorage.setItem(key, value);
    } catch {
      // The choice lasts as long as the page when storage is unavailable.
    }
  },
};

/* Reading settings: the size of the text and the page behind it. */
const settings = $('#reading');
const choose = (name, value) => {
  const input = settings.querySelector(`[name="${name}"][value="${value}"]`);
  if (input) input.checked = true;
};
choose('reading', root.dataset.reading ?? 'medium');
choose('appearance', readAppearance());
watchAppearance((value) => choose('appearance', value));
settings.addEventListener('change', ({ target }) => {
  if (target.name === 'appearance') {
    root.dataset.theme = target.value;
    saveAppearance(target.value);
  } else {
    root.dataset.reading = target.value;
    store.set('journal-reading', target.value);
  }
});

/* The library's documentation links here with ?story=, ?author= and ?status=. */
const asked = new URLSearchParams(location.search);
if ($('.lead')) {
  const stories = { sand: 'black-sand', map: 'flores-walk', ferry: 'winter-ferry' };
  if (stories[asked.get('story')]) location.replace(`journal/${stories[asked.get('story')]}/`);
  else if (asked.get('author')) location.replace(`journal/issues/?author=${asked.get('author')}`);
}

/* ---------- a story ---------- */
const keep = $('[data-keep]');
if (keep) {
  const list = () => JSON.parse(store.get('journal-kept') ?? '[]');
  const show = (on) => {
    keep.setAttribute('aria-pressed', String(on));
    keep.lastElementChild.textContent = on ? 'Kept for later' : 'Keep for later';
  };
  show(list().includes(keep.dataset.keep));
  keep.addEventListener('click', () => {
    const rest = list().filter((slug) => slug !== keep.dataset.keep);
    const on = rest.length === list().length;
    store.set('journal-kept', JSON.stringify(on ? [...rest, keep.dataset.keep] : rest));
    show(on);
  });
  $('[data-copy]').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(location.href.split('#')[0]);
      notify('Link copied');
    } catch {
      notify('The link could not be copied', { description: 'Copy it from the address bar.' });
    }
  });
  /* The part that is being read is marked beside the text. */
  const links = new Map(
    [...document.querySelectorAll('.parts a')].map((link) => [link.hash.slice(1), link]),
  );
  const heads = [...document.querySelectorAll('.body h2[id]')];
  const mark = () => {
    const at = heads.findLast((head) => head.getBoundingClientRect().top < innerHeight * 0.4);
    for (const [id, link] of links)
      if (id === at?.id) link.setAttribute('aria-current', 'true');
      else link.removeAttribute('aria-current');
  };
  let waiting = false;
  addEventListener(
    'scroll',
    () => {
      if (waiting) return;
      waiting = true;
      requestAnimationFrame(() => {
        waiting = false;
        mark();
      });
    },
    { passive: true },
  );
  mark();
}

/* ---------- order in print ---------- */
const order = $('#order-form');
if (order) {
  const plans = {
    one: { price: 9, copies: 1, button: 'Order the winter issue' },
    year: { price: 32, copies: 4, button: 'Subscribe for a year' },
    two: { price: 58, copies: 8, button: 'Subscribe for two years' },
  };
  const sum = () => {
    const plan = plans[order.elements.plan.value];
    return { ...plan, total: plan.price + plan.copies * Number(order.elements.where.value) };
  };
  const update = () => {
    const { button, total } = sum();
    order.querySelector('[type="submit"]').textContent = button;
    order.querySelector('output').textContent = `€${total}`;
  };
  order.addEventListener('change', update);
  update();
  order.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!reportProblems(order)) return;
    const { copies, total } = sum();
    const done = $('#order-done');
    done.innerHTML =
      '<h3></h3><p></p><button type="button" data-ui="button" data-variant="secondary">Change the order</button>';
    done.querySelector('h3').textContent =
      copies === 1 ? 'One issue, €' + total : `${copies} issues, €${total}`;
    done.querySelector('p').textContent =
      `We would now write to ${order.elements.email.value} for the postal address. This is an example, so nothing was sent.`;
    done.querySelector('button').addEventListener('click', () => {
      done.hidden = true;
      order.hidden = false;
      order.elements.email.focus();
    });
    order.hidden = true;
    done.hidden = false;
    done.focus();
  });
}

/* ---------- every issue ---------- */
const filters = $('#filters');
if (filters) {
  const open = (id) => {
    const sheet = document.getElementById(id);
    if (sheet?.matches('dialog') && !sheet.open) sheet.showModal();
  };
  for (const link of document.querySelectorAll('[data-issue]'))
    link.addEventListener('click', (event) => {
      if (event.metaKey || event.ctrlKey || event.shiftKey) return;
      event.preventDefault();
      open(link.dataset.issue);
    });

  const rows = [...document.querySelectorAll('#stories tbody tr')];
  const plain = (text) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  const show = ({ save = true } = {}) => {
    // The filter bar leaves empty fields out of its data.
    const { q = '', author = '', island = '' } = Object.fromEntries(new FormData(filters));
    let shown = 0;
    for (const row of rows) {
      row.hidden = !(
        plain(row.cells[0].textContent).includes(plain(q.trim())) &&
        (!author || row.dataset.author === author) &&
        (!island || row.dataset.island === island)
      );
      if (!row.hidden) shown++;
    }
    $('#count').textContent = shown === 1 ? '1 story' : `${shown} stories`;
    $('#stories').parentElement.hidden = !shown;
    $('#none').hidden = Boolean(shown);
    if (!save) return;
    const query = new URLSearchParams(Object.entries({ q, author, island }).filter(([, v]) => v));
    history.replaceState(null, '', query.size ? `?${query}` : location.pathname);
  };
  for (const name of ['q', 'author', 'island'])
    if (asked.get(name)) filters.elements[name].value = asked.get(name);
  filters.addEventListener('input', () => show());
  filters.addEventListener('change', () => show());
  filters.addEventListener('submit', (event) => {
    event.preventDefault();
    show();
  });
  $('#clear').addEventListener('click', () => {
    for (const name of ['q', 'author', 'island']) {
      filters.elements[name].value = '';
      filters.elements[name].dispatchEvent(new Event('change', { bubbles: true }));
    }
    filters.elements.q.focus();
  });
  if (asked.size) show({ save: false });
  if (asked.get('issue')) open(asked.get('issue'));
  if (asked.get('author') || asked.get('q') || asked.get('island')) $('.index').scrollIntoView();
}
