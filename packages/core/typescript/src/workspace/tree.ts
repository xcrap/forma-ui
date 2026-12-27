import { byKey } from '../by-key.js';
import { createMenuKeys } from '../menu-keys.js';
import { focusedIn } from '../focus.js';

const itemSelector = '[data-part="item"]';
const controls = 'a[href], button, input, select, textarea, label, dialog, [popover]';
/** What the script says about a row. Its label and its description are the page's. */
const states = 'level setsize posinset selected checked expanded busy disabled'.split(' ');

/** A refresh can follow every React render, even when no rows changed. */
function attribute(element: Element, name: string, value: string | null) {
  if (element.getAttribute(name) === value) return;
  if (value === null) element.removeAttribute(name);
  else element.setAttribute(name, value);
}

/*
  Turn a nested list into a tree. The list items hold the state; ARIA mirrors it here.

  With data-selection="multiple" the rows without a branch hold the choice, and every branch above
  follows from them. A branch can be chosen before its rows are there: they come in chosen.
*/
export function enhanceTree(root: HTMLElement) {
  const win = root.ownerDocument.defaultView!;
  const life = new AbortController();
  const { signal } = life;
  const doc = root.ownerDocument;
  let active: HTMLElement | undefined;
  let chosen: HTMLLIElement | undefined;
  let held: { item: HTMLElement; value?: string; way: HTMLElement[] } | null | undefined;

  const all = () => Array.from(root.querySelectorAll<HTMLElement>(itemSelector));
  const itemOf = (node?: Element | null) =>
    node?.querySelector<HTMLElement>(':scope > ' + itemSelector);
  const nodeOf = (item: HTMLElement) => item.closest('li')!;
  const rowOf = (node: Element | null) => {
    const item = node?.closest?.<HTMLElement>(itemSelector)!;
    return root.contains(item) ? item : undefined;
  };
  const branchOf = (item: HTMLElement) =>
    nodeOf(item).querySelector<HTMLUListElement>(':scope > ul');
  const isLazy = (item: HTMLElement) => !branchOf(item) && nodeOf(item).hasAttribute('data-lazy');
  const canExpand = (item: HTMLElement) => branchOf(item) || isLazy(item);
  const isMultiple = () => root.dataset.selection === 'multiple';
  // Branches whose rows have taken over the mark that the branch came with.
  const settled = new WeakSet<HTMLElement>();
  const isExpanded = (item: HTMLElement) => nodeOf(item).hasAttribute('data-expanded');
  const isDisabled = (item: HTMLElement) => nodeOf(item).hasAttribute('data-disabled');
  const parentOf = (item: HTMLElement) => itemOf(nodeOf(item).parentElement!.closest('li'));
  function isVisible(item: HTMLElement) {
    for (let parent = parentOf(item); parent; parent = parentOf(parent))
      if (!isExpanded(parent)) return false;
    return true;
  }
  const visible = () => all().filter(isVisible);
  const moveFocus = createMenuKeys(visible);

  /** Where the focus can go from a row that is taken away: down its list, else up to its parent. */
  function wayFrom(item: HTMLElement) {
    const way = [];
    for (let at: HTMLElement | null | undefined = item; at; at = parentOf(at)) {
      const beside = (next: 'nextElementSibling' | 'previousElementSibling') => {
        for (let node = nodeOf(at!)[next]; node; node = node[next]) way.push(itemOf(node)!);
      };
      beside('nextElementSibling');
      const parent = parentOf(at);
      if (parent) way.push(parent);
      else beside('previousElementSibling');
    }
    return way;
  }
  /** Read while the row is in the page, because it has no neighbors afterwards. */
  const hold = (item?: HTMLElement) =>
    (held = item && { item, value: nodeOf(item).dataset.value, way: wayFrom(item) });

  /** The row that takes over from one that code took away, or that it drew anew. */
  function heir() {
    const again = all().find((item) => nodeOf(item).dataset.value === held!.value);
    const isHere = (item: HTMLElement | '' | undefined): item is HTMLElement =>
      Boolean(item && root.contains(item) && isVisible(item));
    return [held!.value && again, ...held!.way].find(isHere);
  }

  function activate(item: HTMLElement) {
    if (active && active !== item && root.contains(active)) active.tabIndex = -1;
    active = item;
    attribute(item, 'tabindex', '0');
  }

  /** The rows below that can be chosen, or the row itself when nothing is below it. */
  function ends(item: HTMLElement): HTMLElement[] {
    if (isDisabled(item)) return [];
    const branch = branchOf(item);
    if (!branch) return [item];
    return [...branch.querySelectorAll<HTMLLIElement>(':scope > li')]
      .map(itemOf)
      .filter((row) => row != null)
      .flatMap(ends);
  }
  const isChosen = (item: HTMLElement) => nodeOf(item).hasAttribute('data-selected');

  // Send an initial choice down to the enabled leaves, then count them on the way back.
  // Disabled subtrees keep their own marks but do not contribute to their parent's totals.
  function syncChoice(list = root, inherited = false) {
    let count = 0;
    let selected = 0;
    for (const node of list.querySelectorAll<HTMLLIElement>(':scope > li')) {
      const item = itemOf(node);
      if (!item) continue;
      const branch = branchOf(item);
      const enabled = !isDisabled(item);
      let total = 1;
      let picked;
      if (branch) {
        const choose = inherited || (!settled.has(node) && isChosen(item));
        settled.add(node);
        const below = syncChoice(branch, enabled && choose);
        total = below.count;
        picked = below.selected;
      } else {
        if (enabled && inherited) node.toggleAttribute('data-selected', true);
        picked = Number(isChosen(item));
      }
      const full = total ? picked === total : isChosen(item);
      if (branch && total && enabled) node.toggleAttribute('data-selected', full);
      const checked =
        enabled && total ? (full ? 'true' : picked ? 'mixed' : 'false') : String(isChosen(item));
      attribute(item, 'aria-checked', checked);
      if (enabled) {
        count += total;
        selected += picked;
      }
    }
    return { count, selected };
  }

  function syncList(list: HTMLElement, level: number, multiple: boolean) {
    const nodes = list.querySelectorAll<HTMLLIElement>(':scope > li');
    nodes.forEach((node, index) => {
      const item = itemOf(node);
      const branch = node.querySelector<HTMLUListElement>(':scope > ul');
      attribute(node, 'role', 'none');
      if (branch) {
        attribute(branch, 'role', 'group');
        syncList(branch, level + 1, multiple);
      }
      if (!item) return;
      attribute(item, 'tabindex', item === active ? '0' : '-1');
      attribute(item, 'role', 'treeitem');
      attribute(item, 'aria-level', String(level));
      attribute(item, 'aria-setsize', String(nodes.length));
      attribute(item, 'aria-posinset', String(index + 1));
      attribute(item, 'aria-selected', multiple ? null : String(node === chosen));
      if (!multiple) item.removeAttribute('aria-checked');
      const expanded = node.hasAttribute('data-expanded');
      attribute(
        item,
        'aria-expanded',
        branch || node.hasAttribute('data-lazy') ? String(expanded) : null,
      );
      if (branch || !expanded) {
        if (node.hasAttribute('data-loading')) rest(node);
        node.removeAttribute('data-loading');
      }
      attribute(item, 'aria-busy', node.hasAttribute('data-loading') ? 'true' : null);
      attribute(item, 'aria-disabled', node.hasAttribute('data-disabled') ? 'true' : null);
    });
  }

  function sync() {
    // Read first, because the browser drops focus from a hidden row as soon as that row changes.
    const focused = focusedIn(root)?.closest<HTMLElement>(itemSelector);
    let lost = root.contains(focused!) && !isVisible(focused!);
    // An item that was away comes back with its old mark. The latest choice wins.
    const multiple = isMultiple();
    attribute(root, 'aria-multiselectable', multiple ? 'true' : null);
    if (multiple) {
      chosen = undefined;
      syncChoice();
    } else {
      const marked = Array.from(root.querySelectorAll<HTMLLIElement>('li[data-selected]'));
      if (!chosen || !marked.includes(chosen)) chosen = marked[0];
      for (const node of marked) if (node !== chosen) node.removeAttribute('data-selected');
    }
    attribute(root, 'role', 'tree');
    syncList(root, 1, multiple);
    // One item answers Tab: the last one used or what it folded into, the selection, or the top.
    let next = lost ? focused : active && root.contains(active) ? active : undefined;
    if (held && !root.contains(held.item)) {
      next = heir();
      const now = focusedIn(root);
      lost = !now || now === doc.body;
    }
    while (next && !isVisible(next)) next = parentOf(next);
    if (!next) {
      const shown = visible();
      next = shown.find(isChosen) ?? shown[0];
    }
    if (next) {
      activate(next);
      if (lost) next.focus();
    } else active = undefined;
    hold(rowOf(focusedIn(root)));
  }

  function emit(name: string, detail: unknown) {
    return root.dispatchEvent(new CustomEvent(name, { bubbles: true, cancelable: true, detail }));
  }

  /** Whether a branch grows and shrinks. A long one would have to draw too much on the way. */
  function glides(item: HTMLElement) {
    if (byKey()) return false;
    const rows = branchOf(item)?.querySelectorAll<HTMLElement>(itemSelector) ?? [];
    let shown = 0;
    for (const row of rows) {
      let parent = parentOf(row);
      while (parent && parent !== item && isExpanded(parent)) parent = parentOf(parent);
      if (parent === item && ++shown > 40) return false;
    }
    return true;
  }
  /** The mark goes when the branch has come to rest. While its rows load it stays, for them. */
  function rest(node: HTMLLIElement) {
    win.requestAnimationFrame(() => {
      if (node.hasAttribute('data-loading')) return;
      const moves = node.querySelector(':scope > ul')?.getAnimations?.() ?? [];
      if (!moves.length) return node.removeAttribute('data-glide');
      Promise.allSettled(moves.map(({ finished }) => finished)).then(() => rest(node));
    });
  }

  function expand(targets: HTMLElement[], expanded: boolean) {
    const changing = targets.filter((item) => canExpand(item) && isExpanded(item) !== expanded);
    if (!changing.length) return;
    const updated = new Set(changing);
    const values = all()
      .filter((item) => (updated.has(item) ? expanded : isExpanded(item)))
      .map((item) => nodeOf(item).dataset.value);
    const first = nodeOf(changing[0]);
    const { value } = first.dataset;
    // Before it is announced, because an app that keeps the state changes it by itself.
    const moves = changing.length === 1 && glides(changing[0]);
    for (const item of changing) nodeOf(item).toggleAttribute('data-glide', moves);
    if (moves) rest(first);
    if (!emit('fui:tree-expand', { value, expanded, values })) return;
    for (const item of changing) nodeOf(item).toggleAttribute('data-expanded', expanded);
    sync();
    if (expanded) for (const item of changing) if (isLazy(item)) load(item);
  }

  /** Ask the page for the rows of a branch. They count as here as soon as the list is. */
  function load(item: HTMLElement) {
    const node = nodeOf(item);
    if (node.hasAttribute('data-loading')) return;
    node.setAttribute('data-loading', '');
    attribute(item, 'aria-busy', 'true');
    root.dispatchEvent(
      new CustomEvent('fui:tree-load', {
        bubbles: true,
        // Without rows the branch folds again, and the next try asks once more.
        detail: { value: node.dataset.value, fail: () => expand([item], false) },
      }),
    );
  }

  /** Choose a row and everything below it, or let go of all of it. */
  function check(item: HTMLElement) {
    const leaves = ends(item);
    if (!leaves.length) return;
    const targets = new Set(leaves);
    const selected = !leaves.every(isChosen);
    const values = all()
      .filter((end) => !branchOf(end))
      .filter((end) => (targets.has(end) ? selected : isChosen(end)))
      .map((end) => nodeOf(end).dataset.value);
    const { value } = nodeOf(item).dataset;
    if (!emit('fui:tree-select', { value, selected, values })) return;
    for (const target of targets) nodeOf(target).toggleAttribute('data-selected', selected);
    syncChoice();
  }

  function select(item: HTMLElement) {
    if (isMultiple()) return check(item);
    const node = nodeOf(item);
    if (isDisabled(item) || isChosen(item)) return;
    if (!emit('fui:tree-select', { value: node.dataset.value })) return;
    // A single choice changes only these two rows, regardless of the size of the tree.
    if (chosen && root.contains(chosen)) {
      chosen.removeAttribute('data-selected');
      const previous = itemOf(chosen);
      if (previous) attribute(previous, 'aria-selected', 'false');
    }
    chosen = node;
    node.setAttribute('data-selected', '');
    attribute(item, 'aria-selected', 'true');
  }

  function click(event: MouseEvent) {
    const item = (event.target as HTMLElement).closest?.<HTMLElement>(itemSelector)!;
    if (!item) return;
    // A button or a field inside a row keeps its own clicks.
    const control = (event.target as HTMLElement).closest<HTMLElement>(controls);
    if (control !== item && item.contains(control)) return;
    // The page you are on stays selected when a link opens somewhere else.
    if (item.matches('a[href]') && (event.metaKey || event.ctrlKey || event.shiftKey)) return;
    activate(item);
    if ((event.target as HTMLElement).closest<HTMLElement>('[data-part="chevron"]')) {
      event.preventDefault();
      item.focus({ preventScroll: true });
      return expand([item], !isExpanded(item));
    }
    if (isDisabled(item)) return event.preventDefault();
    // Beside its box, a branch with boxes only folds and unfolds.
    if (
      isMultiple() &&
      canExpand(item) &&
      !(event.target as HTMLElement).closest<HTMLElement>('[data-part="check"]')
    )
      return expand([item], !isExpanded(item));
    select(item);
    if (isMultiple()) return;
    // A link opens its page and shows what is below it. It never folds the branch you chose.
    expand([item], item.matches('a[href]') || !isExpanded(item));
  }

  function keydown(event: KeyboardEvent) {
    const item = event.target as HTMLElement;
    // A button or a field inside a row keeps its own keys.
    if (!item.matches(itemSelector) || event.altKey || event.ctrlKey || event.metaKey) return;
    const rtl = win.getComputedStyle(root).direction === 'rtl';
    switch (event.key) {
      case 'ArrowDown':
      case 'ArrowUp': {
        const shown = visible();
        shown[shown.indexOf(item) + (event.key === 'ArrowDown' ? 1 : -1)]?.focus();
        break;
      }
      case rtl ? 'ArrowLeft' : 'ArrowRight':
        if (!canExpand(item)) break;
        if (isExpanded(item)) itemOf(branchOf(item)?.querySelector('li'))?.focus();
        else expand([item], true);
        break;
      case rtl ? 'ArrowRight' : 'ArrowLeft':
        if (canExpand(item) && isExpanded(item)) expand([item], false);
        else parentOf(item)?.focus();
        break;
      case 'Enter':
        // Links follow themselves.
        if (item.matches('a[href]')) return;
        item.click();
        break;
      case ' ':
        select(item);
        break;
      case '*':
        expand(
          visible().filter((other) => nodeOf(other).parentElement === nodeOf(item).parentElement),
          true,
        );
        break;
      default:
        moveFocus(event);
        return;
    }
    event.preventDefault();
  }

  sync();
  const observer = new win.MutationObserver(sync);
  observer.observe(root, { childList: true, subtree: true });
  root.addEventListener('fui:refresh', sync, { signal });
  root.addEventListener('click', click, { signal });
  root.addEventListener('keydown', keydown, { signal });
  root.addEventListener(
    'focusin',
    (event) => {
      if ((event.target as HTMLElement).matches(itemSelector))
        activate(event.target as HTMLElement);
      hold(rowOf(event.target as HTMLElement));
    },
    { signal },
  );
  root.addEventListener(
    'focusout',
    () => {
      // Chrome reports a row that is being removed like this too. The observer runs before the timer.
      const { item } = held ?? {};
      win.setTimeout(() => {
        if (held?.item === item && !root.contains(focusedIn(root))) held = undefined;
      });
    },
    { signal },
  );
  return () => {
    life.abort();
    observer.disconnect();
    root.removeAttribute('role');
    root.removeAttribute('aria-multiselectable');
    for (const node of root.querySelectorAll<HTMLElement>('li, ul')) node.removeAttribute('role');
    for (const item of all())
      for (const name of ['role', 'tabindex', ...states.map((state) => 'aria-' + state)] as const)
        item.removeAttribute(name);
  };
}
