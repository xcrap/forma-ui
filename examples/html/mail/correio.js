import { enhance, notify, reportProblems } from '../../../packages/core/src/index.js';
import {
  readAppearance,
  saveAppearance,
  watchAppearance,
} from '../../../packages/core/src/theme.js';
import { saved, team } from './saved.js';

enhance();
const root = document.documentElement;
const $ = (selector) => document.querySelector(selector);
const here = (path) => new URL(path, import.meta.url).href;
root.dataset.theme = readAppearance();
watchAppearance((value) => (root.dataset.theme = value));

/* What this browser remembers: where every letter is, who answers it, and what was written. */
const me = 'leonor';
const empty = () => ({ box: {}, who: {}, read: [], added: {}, settings: {}, draft: null });
const memory = (() => {
  try {
    return { ...empty(), ...JSON.parse(localStorage.getItem('correio') ?? '{}') };
  } catch {
    return empty();
  }
})();
function remember() {
  try {
    localStorage.setItem('correio', JSON.stringify(memory));
  } catch {
    // Without storage it lasts as long as the page.
  }
}
const signature = () => memory.settings.signature ?? 'Leonor Melo\nIsland Journal, Horta';
const clock = () =>
  'Today, ' + new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });

/* ---------- letters ---------- */
const rows = $('#rows');
if (rows) {
  const links = [...rows.querySelectorAll('.row')];
  const first = new Map(links.map((row) => [row.dataset.id, { ...row.dataset }]));
  const threadOf = (id) => document.getElementById(id);
  const boxOf = (id) => memory.box[id] ?? first.get(id).box;
  const whoOf = (id) => memory.who[id] ?? first.get(id).who;
  const isUnread = (id) => 'unread' in first.get(id) && !memory.read.includes(id);
  const isIn = {
    inbox: (id) => boxOf(id) === 'inbox',
    mine: (id) => boxOf(id) === 'inbox' && whoOf(id) === me,
    open: (id) => boxOf(id) === 'inbox' && !whoOf(id),
    waiting: (id) => boxOf(id) === 'waiting',
    done: (id) => boxOf(id) === 'done',
  };
  const isWide = () => innerWidth >= 1088;
  const plain = (text) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  const words = new Map(
    links.map((row) => [
      row.dataset.id,
      plain(row.textContent + threadOf(row.dataset.id).innerText),
    ]),
  );
  const asked = () => new URLSearchParams(location.search);
  const boxNow = () => (isIn[asked().get('box')] ? asked().get('box') : 'inbox');
  const addressOf = (id) => {
    const query = new URLSearchParams();
    if (boxNow() !== 'inbox') query.set('box', boxNow());
    if (id) query.set('letter', id);
    return query.size ? `?${query}` : location.pathname;
  };

  /** The newest letter is at the end. */
  const toEnd = (id) =>
    threadOf(id).querySelector('.items').lastElementChild.scrollIntoView({ block: 'nearest' });
  function add(id, { by, at, text, note }) {
    const letter = document.createElement('article');
    letter.className = 'letter';
    if (note) letter.dataset.note = '';
    letter.innerHTML = '<header><h3></h3><span></span><time></time></header>';
    letter.querySelector('h3').textContent = by;
    letter.querySelector('span').textContent = note
      ? 'Only for us'
      : `to ${rows.querySelector(`[data-id="${id}"] strong`).textContent}`;
    letter.querySelector('time').textContent = at;
    for (const part of text.split(/\n{2,}/)) {
      const line = document.createElement('p');
      line.textContent = part;
      line.style.whiteSpace = 'pre-line';
      letter.append(line);
    }
    threadOf(id).querySelector('.items').append(letter);
  }

  function show() {
    const box = boxNow();
    const id = asked().get('letter');
    const find = plain($('#find').value.trim());
    let shown = 0;
    for (const row of links) {
      const key = row.dataset.id;
      row.toggleAttribute('data-unread', isUnread(key));
      row.parentElement.hidden = !(find ? words.get(key).includes(find) : isIn[box](key));
      if (!row.parentElement.hidden) shown++;
      row.href = addressOf(key);
      if (key === id) row.setAttribute('aria-current', 'true');
      else row.removeAttribute('aria-current');
      const thread = threadOf(key);
      thread.toggleAttribute('data-open', key === id);
      // Where a letter stands alone, its subject is the title of the page, and its parts come next.
      for (const title of thread.querySelectorAll('h2, h3'))
        title.setAttribute('aria-level', Number(title.tagName[1]) - (isWide() ? 0 : 1));
      const who = whoOf(key);
      thread.querySelector('[data-who-name]').textContent = !who
        ? 'Who answers?'
        : who === me
          ? 'You answer'
          : `${team[who].split(' ')[0]} answers`;
      thread.querySelector('.back').href = addressOf();
      for (const button of thread.querySelectorAll('[data-move]')) {
        const isThere = boxOf(key) === button.dataset.move;
        button.textContent = isThere
          ? 'Back to the inbox'
          : button.dataset.move === 'done'
            ? 'Done'
            : 'Waiting';
      }
    }
    for (const link of document.querySelectorAll('nav [data-box]')) {
      const count = links.filter((row) => isIn[link.dataset.box](row.dataset.id)).length;
      link.querySelector('[data-part="count"]').textContent =
        link.dataset.box === 'done' || !count ? '' : count;
      if (link.dataset.box === box) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    }
    const name = find
      ? shown === 1
        ? 'One letter'
        : `${shown} letters`
      : $(`nav [data-box="${box}"] [data-part="label"]`).textContent;
    $('#box-name').textContent = name;
    $('#none').hidden = Boolean(shown);
    $('#none').textContent = find ? 'No letter has these words.' : 'Nothing here.';
    document.title = `${name}. Correio`;
  }

  /** Opens a letter, or the list when there is no id. A phone can go back to where it was. */
  function open(id, { focus = true } = {}) {
    if (id && isUnread(id)) {
      memory.read.push(id);
      remember();
    }
    history[asked().get('letter') && isWide() ? 'replaceState' : 'pushState'](
      null,
      '',
      addressOf(id),
    );
    show();
    if (!id) return;
    $('#reading').scrollTop = threadOf(id).querySelector('.words').scrollTop = 0;
    rows.querySelector(`[data-id="${id}"]`).scrollIntoView({ block: 'nearest' });
    if (focus) document.getElementById(`${id}-title`).focus({ preventScroll: true });
  }
  const visible = () => links.filter((row) => !row.parentElement.hidden);
  const step = (by) => {
    const list = visible();
    const at = list.findIndex((row) => row.dataset.id === asked().get('letter'));
    const next = list[at < 0 ? 0 : at + by];
    if (next) open(next.dataset.id);
  };

  function move(id, box) {
    const before = boxOf(id);
    const list = visible();
    const at = list.findIndex((row) => row.dataset.id === id);
    const next = list[at + 1] ?? list[at - 1];
    memory.box[id] = before === box ? 'inbox' : box;
    remember();
    // The next letter takes its place, on a wide window. On a phone the list comes back.
    open(isWide() ? next?.dataset.id : undefined);
    const says = { inbox: 'Back in the inbox', done: 'Done', waiting: 'Waiting for an answer' };
    notify(says[memory.box[id]], {
      id: 'moved',
      action: {
        label: 'Undo',
        onClick: () => {
          memory.box[id] = before;
          remember();
          open(id);
        },
      },
    });
  }

  rows.addEventListener('click', (event) => {
    const row = event.target.closest('.row');
    if (!row || event.metaKey || event.ctrlKey || event.shiftKey) return;
    event.preventDefault();
    open(row.dataset.id);
  });
  rows.addEventListener('keydown', (event) => {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    const list = visible();
    const next = list[list.indexOf(document.activeElement) + (event.key === 'ArrowDown' ? 1 : -1)];
    if (!next) return;
    event.preventDefault();
    next.focus();
  });
  $('#reading').addEventListener('click', (event) => {
    const { id } = event.target.closest('.thread')?.dataset ?? {};
    const button = event.target.closest('[data-move]');
    if (button) move(id, button.dataset.move);
    if (event.target.closest('.back')) {
      event.preventDefault();
      open();
      rows.querySelector(`[data-id="${id}"]`)?.focus();
    }
  });
  $('#reading').addEventListener('ui:dropdown-select', ({ target, detail }) => {
    const thread = target.closest('.thread');
    if (target.matches('.who')) {
      memory.who[thread.dataset.id] = detail.value;
      remember();
      show();
      return;
    }
    const area = thread.querySelector('textarea');
    area.value = saved[detail.value][1];
    area.dispatchEvent(new Event('input', { bubbles: true }));
    area.focus();
  });
  $('#reading').addEventListener('ui:compose', (event) => {
    event.preventDefault();
    const { id } = event.target.closest('.thread').dataset;
    const note = event.detail.formData.has('note');
    const letter = {
      by: 'Leonor Melo',
      at: clock(),
      text: event.detail.text + (note ? '' : '\n\n' + signature()),
      note,
    };
    (memory.added[id] ??= []).push(letter);
    if (!note && !whoOf(id)) memory.who[id] = me;
    remember();
    add(id, letter);
    toEnd(id);
    event.target.reset();
    show();
    notify(note ? 'Note added' : 'Answer sent', {
      description: note ? undefined : 'Only in this example. No letter left your computer.',
      action: {
        label: 'Undo',
        onClick: () => {
          memory.added[id].pop();
          remember();
          const area = threadOf(id).querySelector('textarea');
          threadOf(id).querySelector('.items').lastElementChild.remove();
          area.value = event.detail.text;
          area.dispatchEvent(new Event('input', { bubbles: true }));
          area.focus();
        },
      },
    });
  });
  $('#find').addEventListener('input', show);
  addEventListener('popstate', show);
  document.querySelector('nav [aria-labelledby="boxes"]').addEventListener('click', (event) => {
    const link = event.target.closest('[data-box]');
    if (!link || event.metaKey || event.ctrlKey || event.shiftKey) return;
    event.preventDefault();
    $('#find').value = '';
    history.pushState(null, '', link.href);
    show();
    // On a phone the menu lies over the list.
    const close = $('#mail-panel [data-part="close"]');
    if (close.checkVisibility()) close.click();
  });

  /* Single keys, as in the settings. They wait while somebody is writing. */
  document.addEventListener('keydown', (event) => {
    if (memory.settings.keys === false || event.defaultPrevented) return;
    if (event.metaKey || event.ctrlKey || event.altKey || event.isComposing) return;
    if (event.target.closest('input, textarea, select, dialog, [role="menu"], [popover]')) return;
    const id = asked().get('letter');
    const run = {
      j: () => step(1),
      k: () => step(-1),
      e: () => id && move(id, 'done'),
      w: () => id && move(id, 'waiting'),
      r: () => id && threadOf(id).querySelector('textarea').focus(),
      c: () => (location.href = here('write/')),
      '/': () => $('#find').focus(),
    }[event.key.toLowerCase()];
    if (!run) return;
    event.preventDefault();
    run();
  });

  for (const [id, list] of Object.entries(memory.added))
    if (first.has(id)) for (const letter of list) add(id, letter);
  const linked = asked().get('letter');
  if (first.has(linked) && isUnread(linked)) memory.read.push(linked);
  // A wide window has room for a letter, so the first one is open.
  if (!linked && isWide()) {
    const start = links.find((row) => isIn[boxNow()](row.dataset.id));
    if (start) history.replaceState(null, '', addressOf(start.dataset.id));
  }
  show();
}

/* ---------- write ---------- */
const write = $('#write');
if (write) {
  const names = ['to', 'about', 'text'];
  const fields = names.map((name) => write.elements[name]);
  write.elements.text.value = '\n\n' + signature();
  if (memory.draft)
    for (const [index, field] of fields.entries()) field.value = memory.draft[index] ?? '';
  let timer;
  write.addEventListener('input', () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      memory.draft = fields.map((field) => field.value);
      remember();
      $('#draft').textContent = 'Draft kept in this browser';
    }, 600);
  });
  const clear = () => {
    clearTimeout(timer);
    memory.draft = null;
    remember();
  };
  $('#drop').addEventListener('click', () => {
    clear();
    location.href = here('./');
  });
  write.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!reportProblems(write)) return;
    const to = write.elements.to.value;
    clear();
    write.reset();
    write.elements.text.value = '\n\n' + signature();
    $('#draft').textContent = '';
    notify(`Sent to ${to}`, {
      description: 'Only in this example. No letter left your computer.',
    });
  });
}

/* ---------- settings ---------- */
const settings = $('#settings');
if (settings) {
  for (const input of settings.elements) {
    if (!input.name || input.name === 'appearance') continue;
    const value = memory.settings[input.name];
    if (value === undefined) continue;
    if (input.type === 'checkbox') input.checked = value;
    else input.value = value;
  }
  const look = settings.querySelector(`[name="appearance"][value="${readAppearance()}"]`);
  if (look) look.checked = true;
  settings.addEventListener('submit', (event) => event.preventDefault());
  settings.addEventListener('change', ({ target }) => {
    if (target.name === 'appearance') {
      root.dataset.theme = target.value;
      saveAppearance(target.value);
      return;
    }
    memory.settings[target.name] = target.type === 'checkbox' ? target.checked : target.value;
    remember();
    notify('Saved', { id: 'saved' });
  });
  $('#again-yes').addEventListener('click', () => {
    Object.assign(memory, empty());
    remember();
    settings.reset();
    notify('Everything is as it was');
  });
}
