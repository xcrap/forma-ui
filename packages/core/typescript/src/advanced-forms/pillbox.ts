import { byKey, followInput } from '../by-key.js';
import { composing } from '../composing.js';
import { made } from '../enhance.js';
import { focusedIn } from '../focus.js';
import { fold, folder } from '../fold.js';
import { longList } from '../long-list.js';
import { watchFade } from '../reveal.js';
import { standFor } from '../validation.js';
import { word } from '../words.js';
import { createTagTrip } from './tag-trip.js';
import { closeOnEscape, focusLeft, formScope, glyph } from './shared.js';

export function enhancePillbox(root: HTMLElement) {
  const list = root.querySelector<HTMLElement>('[data-part="pills"]')!;
  const details = root.querySelector('details')!;
  const choices = details?.querySelector<HTMLElement>('[data-part="choices"]')!;
  const summary = details?.querySelector('summary')!;
  if (!list || !summary || !choices) return () => {};
  const doc = root.ownerDocument;
  const search = doc.createElement('input');
  search.type = 'search';
  search.dataset.fui = 'input';
  search.dataset.part = 'option-search';
  const empty = doc.createElement('span');
  empty.dataset.part = 'empty';
  empty.setAttribute('role', 'status');
  empty.hidden = true;
  choices.before(made(search));
  choices.after(made(empty));
  const counter = doc.createElement('small');
  counter.dataset.part = 'selection-count';
  counter.setAttribute('role', 'status');
  list.after(made(counter));
  const long = longList(choices, 'label');
  const wordsIn = folder();
  const limited = new Set<HTMLInputElement>();
  // What each pill says, to tell whether it can stay.
  const drawn = new WeakMap<Element, string>();
  const trip = createTagTrip(() => Array.from(list.children) as HTMLElement[]);
  // A closed list cannot take focus, so problems with a choice show on the button that opens it.
  let stands: Array<() => void> = [];
  const release = () => stands.forEach((stop) => stop());
  const releaseLimit = () => {
    for (const input of limited) input.disabled = false;
    limited.clear();
  };
  const isOff = () => root.matches(':disabled');
  const enabledChips = () =>
    Array.from(list.querySelectorAll<HTMLButtonElement>('button:not(:disabled)'));
  const visibleOptions = () =>
    Array.from(
      choices.querySelectorAll<HTMLInputElement>('label:not([hidden]) input:not(:disabled)'),
    );
  // The open list lies over what is below it, so opening and filtering move nothing on the page.
  function settle() {
    const over = details.open && details.clientHeight - summary.offsetHeight;
    details.style.setProperty('--_beyond', (over || 0) + 'px');
  }
  function filter() {
    const term = fold(search.value.trim());
    const rows = Array.from(choices.querySelectorAll('label'));
    for (const row of rows) {
      const misses = Boolean(term) && !wordsIn(row, row.textContent).includes(term);
      if (row.hidden !== misses) row.hidden = misses;
    }
    empty.hidden = !rows.length || rows.some((row) => !row.hidden);
    long.arrange();
    settle();
  }
  /** The page can have other words later. */
  function rename() {
    const [asks, none] = ['searchLabel', 'emptyLabel'].map((name) => word(root, name));
    if (search.placeholder !== asks) search.placeholder = asks;
    if (search.ariaLabel !== asks) search.ariaLabel = asks;
    if (empty.textContent !== none) empty.textContent = none;
  }
  function render() {
    rename();
    releaseLimit();
    release();
    stands = Array.from(choices.querySelectorAll('input'), (input) => standFor(input, summary));
    const checked = choices.querySelectorAll<HTMLInputElement>('input:checked');
    const limit = Number(root.dataset.limit);
    counter.hidden = !(limit > 0);
    if (limit > 0) {
      const words = word(root, 'countLabel', { count: checked.length, limit });
      // The attribute may also hold just the word after 2/3.
      const count = /\d/.test(words) ? words : checked.length + '/' + limit + ' ' + words;
      if (counter.textContent !== count) counter.textContent = count;
      if (checked.length >= limit) {
        for (const input of choices.querySelectorAll<HTMLInputElement>(
          'input:not(:checked):enabled',
        )) {
          input.disabled = true;
          limited.add(input);
        }
      }
    }
    const wanted = Array.from(checked, (checkbox) => {
      const label = checkbox.labels![0]?.textContent.trim() || checkbox.value;
      const off = checkbox.matches(':disabled');
      const key = JSON.stringify([checkbox.value, label, off]);
      // One that stays also keeps the focus.
      const known = Array.from(list.children).find((chip) => drawn.get(chip) === key);
      if (known) return known;
      const button = doc.createElement('button');
      button.type = 'button';
      button.dataset.value = checkbox.value;
      button.disabled = off;
      button.setAttribute('aria-label', off ? label : word(root, 'removeLabel', { name: label }));
      button.append(label);
      if (!off) button.append(glyph(doc, 'x'));
      drawn.set(button, key);
      return button;
    });
    const gone = Array.from(list.children).filter((chip) => !wanted.includes(chip));
    // Under the open list the pills cannot be seen, so there they only change.
    const follow = gone.length && !byKey() && !details.open ? trip.note() : trip.end;
    for (const chip of gone) chip.remove();
    wanted.forEach((chip, index) => {
      if (list.children[index] !== chip) list.insertBefore(chip, list.children[index] ?? null);
    });
    if (gone.length) follow();
    if (isOff()) {
      details.open = false;
      summary.setAttribute('aria-disabled', 'true');
      summary.tabIndex = -1;
    } else if (summary.hasAttribute('aria-disabled')) {
      summary.removeAttribute('aria-disabled');
      summary.removeAttribute('tabindex');
    }
    filter();
  }
  function remove(chip: HTMLElement | null | undefined, retainSearch: boolean = false) {
    if (!chip) return;
    const index = enabledChips().indexOf(chip as HTMLButtonElement);
    const checkbox = Array.from(choices.querySelectorAll<HTMLInputElement>('input:checked')).find(
      (item) => item.value === chip.dataset.value,
    );
    checkbox?.click();
    const chips = enabledChips();
    (retainSearch ? search : chips[index] || chips.at(-1) || summary).focus();
  }

  const scope = formScope(root, root, render);
  root.addEventListener('change', render, scope.options);
  // Safari does not focus a checkbox that is clicked, and the keys work from the focused one.
  choices.addEventListener(
    'change',
    ({ target }) => {
      if (!root.contains(focusedIn(root))) (target as HTMLElement).focus({ preventScroll: true });
    },
    scope.options,
  );
  doc.addEventListener(
    'pointerdown',
    (event) => {
      if (details.open && !event.composedPath().includes(root)) details.open = false;
    },
    { ...scope.options, capture: true },
  );
  search.addEventListener(
    'input',
    () => {
      // Another search starts at its first match.
      choices.scrollTop = 0;
      filter();
    },
    scope.options,
  );
  // Like every other field that is switched off, it does not open.
  summary.addEventListener(
    'click',
    (event) => {
      if (isOff()) event.preventDefault();
    },
    scope.options,
  );
  // The change of the attribute is heard before the next frame, the `toggle` event only after it.
  const { MutationObserver, ResizeObserver } = doc.defaultView!;
  const opened = new MutationObserver(() => {
    // Before anything is measured, because that is when it would begin to move.
    followInput(details);
    if (details.open) long.measure();
    settle();
  });
  opened.observe(details, { attributeFilter: ['open'] });
  const sized = new ResizeObserver(settle);
  sized.observe(details);
  const stopFade = watchFade(choices, 'Height');
  let layer: AbortController | undefined;
  details.addEventListener(
    'toggle',
    () => {
      layer?.abort();
      if (details.open) {
        // The toggle event can arrive after the user has already moved to a choice.
        if (!choices.contains(focusedIn(root))) search.focus({ preventScroll: true });
        layer = new AbortController();
        closeOnEscape(
          root,
          () => {
            layer!.abort();
            details.open = false;
            summary.focus();
          },
          layer.signal,
        );
      } else if (search.value) {
        search.value = '';
        filter();
      }
    },
    scope.options,
  );
  list.addEventListener(
    'click',
    (event) =>
      remove((event.target as HTMLElement).closest<HTMLButtonElement>('button[data-value]')),
    scope.options,
  );
  root.addEventListener(
    'keydown',
    (event) => {
      if (composing(event) || event.ctrlKey || event.metaKey || event.altKey) return;
      const chip = (event.target as HTMLElement).closest<HTMLButtonElement>('button[data-value]');
      if (chip && ['Backspace', 'Delete'].includes(event.key)) {
        event.preventDefault();
        remove(chip);
        return;
      }
      if (search === event.target && !search.value && event.key === 'Backspace') {
        event.preventDefault();
        remove(enabledChips().at(-1), true);
        return;
      }
      const items = visibleOptions();
      const index = items.indexOf(event.target as HTMLInputElement);
      if (event.key === 'Enter' && (event.target === search || index >= 0)) {
        // The browser would send the form, which is not what somebody asks for in a list.
        event.preventDefault();
        if (index >= 0) (event.target as HTMLElement).click();
        else if (search.value.trim()) {
          if (items[0] && !items[0].checked) items[0].click();
          // The next letters look for another one.
          search.select();
        }
        return;
      }
      if ((event.target === search || index >= 0) && ['ArrowDown', 'ArrowUp'].includes(event.key)) {
        event.preventDefault();
        const target =
          event.key === 'ArrowDown'
            ? items[Math.min(index + 1, items.length - 1)]
            : items[index - 1] || search;
        target?.focus();
      }
    },
    scope.options,
  );
  root.addEventListener(
    'focusout',
    (event) => {
      if (focusLeft(root, event)) details.open = false;
    },
    scope.options,
  );
  render();
  return () => {
    scope.dispose();
    layer?.abort();
    opened.disconnect();
    sized.disconnect();
    stopFade();
    details.style.removeProperty('--_beyond');
    release();
    releaseLimit();
    counter.remove();
    search.remove();
    empty.remove();
    list.replaceChildren();
    if (summary.hasAttribute('aria-disabled')) {
      summary.removeAttribute('aria-disabled');
      summary.removeAttribute('tabindex');
    }
    for (const row of choices.querySelectorAll<HTMLElement>('[hidden]')) row.hidden = false;
    long.dispose();
  };
}
