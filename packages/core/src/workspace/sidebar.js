import { composing } from '../composing.js';
import { focusedIn } from '../focus.js';
import { isLate } from '../late.js';
import { watchFade } from '../reveal.js';
import { attachTips } from '../tips.js';

const focusable =
  'a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), summary, [tabindex="0"]';

/*
  One toggle serves two layouts. A wide shell folds the panel to an icon rail; a narrow one opens
  it as a modal sheet inside the shell. The stylesheet picks the layout from the shell's width.
*/
export function enhanceSidebar(root) {
  const panel = root.querySelector(':scope > [data-part="panel"]');
  if (!panel) return () => {};
  const groups = panel.querySelector(':scope > nav > [data-part="groups"]');
  const content = root.querySelector(':scope > [data-part="content"]');
  const win = root.ownerDocument.defaultView;
  const life = new AbortController();
  const { signal } = life;
  let returnFocus;

  const isSheet = () => win.getComputedStyle(panel).getPropertyValue('--_sheet').trim() === '1';
  const isOpen = () => root.hasAttribute('data-open');
  const isCollapsed = () => root.hasAttribute('data-collapsed') && !isSheet();
  const hides = () => root.dataset.collapseMode === 'hide';
  const isRail = () => isCollapsed() && !hides();
  // Menus and dialogs can live in the panel, but what is inside them is not part of the shell.
  const isWithin = (node, selector) => panel.contains(node.closest?.(selector));
  const owns = (node) => panel.contains(node) && !isWithin(node, 'dialog, [popover]');
  const toggles = () =>
    Array.from(root.querySelectorAll('[data-sidebar-toggle]')).filter(
      (toggle) => toggle.closest('[data-fui="sidebar"]') === root,
    );
  const outerToggle = () => toggles().find((toggle) => !panel.contains(toggle));
  const stops = () =>
    Array.from(panel.querySelectorAll(focusable)).filter(
      (stop) =>
        stop.tabIndex >= 0 &&
        stop.checkVisibility() &&
        // Of a set of radio buttons only the chosen one answers Tab.
        (stop.type !== 'radio' ||
          stop.checked ||
          !panel.querySelector(`input[name="${win.CSS.escape(stop.name)}"]:checked`)),
    );

  function emit(name, detail, cancelable = true) {
    return root.dispatchEvent(new CustomEvent(name, { bubbles: true, cancelable, detail }));
  }

  /** Focus leaves what has just gone: the whole panel, or the links inside a section. */
  function rescueFocus() {
    const focused = focusedIn(root);
    if (!panel.contains(focused)) return;
    // The rail has no room for the buttons of the header, and the styles say which ones leave.
    const leaves = () => win.getComputedStyle(focused).getPropertyValue('--_leaves').trim() === '1';
    if ((isSheet() ? !isOpen() : isCollapsed() && hides()) || leaves()) outerToggle()?.focus();
    else if (isRail())
      focused.closest('details > ul')?.parentElement.querySelector('summary').focus();
  }

  // Also those of the groups at the end.
  const sections = (state) =>
    panel.querySelectorAll(
      ':scope > nav > [data-part="groups"] > [data-part="group"] > ul > li > details' + state,
    );

  /**
   * The rail has no room for the links of a section. The stylesheet folds a marked one together
   * with the panel, and then it closes, so it is not announced as open.
   */
  function foldSections() {
    if (!isRail()) return unfoldSections();
    const open = [...sections('[open]:not([data-folded])')];
    if (!open.length) return;
    for (const section of open) section.setAttribute('data-folded', '');
    const close = () => {
      for (const section of open)
        if (isRail() && section.hasAttribute('data-folded')) section.open = false;
    };
    // A toggle in between cancels the movement of the panel, and with it the closing.
    const moves = panel.getAnimations().filter((move) => 'transitionProperty' in move);
    Promise.all(moves.map((move) => move.finished)).then(close, () => {});
  }

  function unfoldSections() {
    const folded = sections('[data-folded]');
    if (!folded.length) return;
    for (const section of folded) section.open = true;
    // Reading the layout starts the movement, in time with the panel. The mark has then done its job.
    panel.getBoundingClientRect();
    for (const section of folded) section.removeAttribute('data-folded');
  }

  /*
    With data-remember the folded panel and the open sections come back on the next page. A person's
    choice is kept by the words on a section, so it survives a new order of the list.
  */
  const key = root.dataset.remember && 'fui-sidebar:' + root.dataset.remember;
  const nameOf = (section) =>
    section.querySelector('summary [data-part="label"]')?.textContent.trim();

  function remember() {
    if (!key || signal.aborted) return;
    const open = {};
    for (const section of sections(''))
      open[nameOf(section)] = section.open || section.hasAttribute('data-folded');
    try {
      win.localStorage.setItem(
        key,
        JSON.stringify({ collapsed: root.hasAttribute('data-collapsed'), open }),
      );
    } catch {
      // Private windows can refuse. The page then starts as it was written.
    }
  }

  // What an app that keeps the state itself was asked for. It follows with its next render.
  let asked;

  /** It was like this before the page changed, so nothing moves. */
  function settle() {
    panel.getBoundingClientRect();
    for (const move of root.getAnimations({ subtree: true }))
      if ('transitionProperty' in move) move.finish();
  }

  function recall() {
    if (!key) return;
    let known;
    try {
      known = JSON.parse(win.localStorage.getItem(key));
    } catch {
      return;
    }
    if (!known) return;
    let changed = false;
    for (const section of sections('')) {
      const open = known.open?.[nameOf(section)] ?? section.open;
      // The section with the page on screen stays open, whatever it was before.
      if (open === section.open || (section.open && section.querySelector('[aria-current="page"]')))
        continue;
      section.open = open;
      changed = true;
    }
    const { collapsed } = known;
    if (root.hasAttribute('data-collapsed') !== collapsed)
      if (emit('fui:sidebar-change', { collapsed })) {
        root.toggleAttribute('data-collapsed', collapsed);
        changed = true;
      } else asked = { collapsed, then: settle };
    if (changed) settle();
  }

  function sync() {
    // First, because the browser drops focus from what is hidden as soon as that changes.
    rescueFocus();
    const open = isOpen();
    const expanded = isSheet() ? open : !isCollapsed();
    for (const toggle of toggles()) {
      if (toggle.dataset.part === 'close' || isLate(toggle)) continue;
      toggle.setAttribute('aria-expanded', String(expanded));
      if (panel.id) toggle.setAttribute('aria-controls', panel.id);
    }
    if (content) content.inert = open;
    if (open) {
      // From now on it also closes with a movement.
      root.setAttribute('data-slides', '');
      const name = panel.querySelector('nav')?.getAttribute('aria-label');
      panel.setAttribute('role', 'dialog');
      panel.setAttribute('aria-modal', 'true');
      // A click beside the links leaves focus here, so Escape and Tab still arrive.
      panel.tabIndex = -1;
      if (name) panel.setAttribute('aria-label', name);
    } else {
      for (const name of ['role', 'aria-modal', 'tabindex', 'aria-label'])
        panel.removeAttribute(name);
    }
    foldSections();
  }

  function collapse(collapsed) {
    if (!emit('fui:sidebar-change', { collapsed })) {
      asked = { collapsed, then: remember };
      return;
    }
    root.toggleAttribute('data-collapsed', collapsed);
    sync();
    remember();
  }

  function openSheet(trigger) {
    if (!emit('fui:sidebar-sheet', { open: true })) return;
    returnFocus = trigger;
    root.setAttribute('data-open', '');
    sync();
    const all = stops();
    (all.find((stop) => stop.hasAttribute('aria-current')) ?? all[0])?.focus({
      preventScroll: true,
    });
  }

  function closeSheet() {
    if (!isOpen() || !emit('fui:sidebar-sheet', { open: false })) return;
    root.removeAttribute('data-open');
    sync();
    returnFocus?.focus({ preventScroll: true });
  }

  function click(event) {
    if (event.target === root) return closeSheet();
    const toggle = event.target.closest?.('[data-sidebar-toggle]');
    if (toggle && toggles().includes(toggle)) {
      if (!isSheet()) collapse(!isCollapsed());
      else if (isOpen()) closeSheet();
      else openSheet(toggle);
      return;
    }
    if (!panel.contains(event.target)) return;
    const summary = event.target.closest('summary');
    if (summary && owns(summary) && isRail()) {
      // A section has nowhere to unfold on the rail, so the panel makes room for it.
      event.preventDefault();
      summary.parentElement.setAttribute('data-folded', '');
      collapse(false);
    }
    const link = event.target.closest('a[href]');
    const newTab = event.metaKey || event.ctrlKey || event.shiftKey;
    if (link && !newTab && !isWithin(link, 'dialog')) closeSheet();
  }

  function keydown(event) {
    if (!isOpen() || event.defaultPrevented || composing(event)) return;
    // What is open on top of the sheet has Escape and Tab to itself.
    if (isWithin(event.target, 'dialog[open], [popover]')) return;
    if (event.key === 'Escape') {
      // So does a menu or a tip that leaves focus on its button.
      if (panel.querySelector(':popover-open')) return;
      event.preventDefault();
      closeSheet();
    }
    if (event.key !== 'Tab' || event.ctrlKey || event.metaKey) return;
    const all = stops();
    const focused = focusedIn(root);
    const at = all.indexOf(focused);
    if (at < 0 && focused !== panel && panel.contains(focused)) return;
    // Every step is taken here. Safari passes over links, and would leave from the last button.
    event.preventDefault();
    const next = event.shiftKey ? (at < 0 ? -1 : at - 1) : at + 1;
    all.at(next % all.length)?.focus();
  }

  /** A long list starts at the page on screen. Only the list scrolls, never the window. */
  function showCurrent() {
    const row = groups?.querySelector('[aria-current]');
    if (!row?.checkVisibility()) return;
    const list = groups.getBoundingClientRect();
    const { top, bottom, height } = row.getBoundingClientRect();
    if (top < list.top || bottom > list.bottom)
      groups.scrollTop += top - list.top - (list.height - height) / 2;
  }

  let shown = false;
  const resize = new win.ResizeObserver(() => {
    if (isOpen() && !isSheet()) {
      // A wide shell has no sheet, so there is nothing to refuse here.
      emit('fui:sidebar-sheet', { open: false }, false);
      root.removeAttribute('data-open');
    }
    if (!isSheet()) root.removeAttribute('data-slides');
    sync();
    if (!shown) showCurrent();
    shown = true;
  });
  const attributes = new win.MutationObserver(() => {
    sync();
    if (asked?.collapsed !== root.hasAttribute('data-collapsed')) return;
    asked.then();
    asked = undefined;
  });
  // The words the rail hides, or the name of a button without any, unless the page shows that one
  // itself. A link keeps its full name, so they only serve the eye.
  const textOf = (row, part) => row.querySelector(part)?.textContent.trim() ?? '';
  const words = '[data-part="label"], [data-part="identity"] > strong, [data-part="mark"] + span';
  const stopTips = attachTips(panel, {
    selector: 'a[href], button, summary',
    label: (row) =>
      isRail() && owns(row)
        ? textOf(row, words) ||
          (!row.closest('[data-tips]') && row.getAttribute('aria-label')) ||
          ''
        : '',
    count: (row) =>
      textOf(row, '[data-part="count"]') ||
      Array.from(row.querySelectorAll('[data-fui="kbd"]:not(:has(kbd)), [data-fui="kbd"] > kbd'))
        .map((cap) => cap.textContent.trim())
        .join(' '),
    outside: true,
  });

  recall();
  // A page that starts as a rail has nothing to fold on screen.
  if (isRail())
    for (const section of sections('[open]')) {
      section.setAttribute('data-folded', '');
      section.open = false;
    }
  // Its first call comes before the shell is painted, and once the page has been laid out. To ask for
  // the width here would lay it out twice.
  resize.observe(root);
  const stopFade = groups && watchFade(groups, 'Height');
  attributes.observe(root, { attributes: true, attributeFilter: ['data-collapsed', 'data-open'] });
  root.addEventListener('fui:refresh', sync, { signal });
  panel.addEventListener(
    'toggle',
    ({ target }) => target.matches('details') && owns(target) && (isRail() || remember()),
    { signal, capture: true },
  );
  root.addEventListener('click', click, { signal });
  root.addEventListener('keydown', keydown, { signal });
  // When the focused element goes away, the keys arrive at the page.
  root.ownerDocument.addEventListener(
    'keydown',
    (event) => {
      if (event.target === root.ownerDocument.body) keydown(event);
    },
    { signal },
  );
  return () => {
    life.abort();
    resize.disconnect();
    stopFade?.();
    attributes.disconnect();
    stopTips();
    root.removeAttribute('data-open');
    root.removeAttribute('data-slides');
    sync();
    unfoldSections();
  };
}
