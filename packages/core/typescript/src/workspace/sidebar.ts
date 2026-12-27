import { byKey, followInput } from '../by-key.js';
import { doneClosing, pressSection } from '../closing.js';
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
export function enhanceSidebar(root: HTMLElement) {
  const panel = root.querySelector<HTMLElement>(':scope > [data-part="panel"]')!;
  if (!panel) return () => {};
  const groups = panel.querySelector<HTMLElement>(':scope > nav > [data-part="groups"]')!;
  const content = root.querySelector<HTMLElement>(':scope > [data-part="content"]');
  const win = root.ownerDocument.defaultView!;
  const life = new AbortController();
  const { signal } = life;
  let returnFocus: HTMLElement | undefined;

  const isSheet = () => win.getComputedStyle(panel).getPropertyValue('--_sheet').trim() === '1';
  const isOpen = () => root.hasAttribute('data-open');
  const isCollapsed = () => root.hasAttribute('data-collapsed') && !isSheet();
  const hides = () => root.dataset.collapseMode === 'hide';
  const isRail = () => isCollapsed() && !hides();
  // Menus and dialogs can live in the panel, but what is inside them is not part of the shell.
  const isWithin = (node: Element, selector: string) =>
    panel.contains(node.closest?.<HTMLElement>(selector));
  const owns = (node: Element) => panel.contains(node) && !isWithin(node, 'dialog, [popover]');
  const toggles = () =>
    Array.from(root.querySelectorAll<HTMLElement>('[data-sidebar-toggle]')).filter(
      (toggle) => toggle.closest<HTMLElement>('[data-fui="sidebar"]') === root,
    );
  const outerToggle = () => toggles().find((toggle) => !panel.contains(toggle));
  const stops = () =>
    Array.from(panel.querySelectorAll<HTMLElement>(focusable)).filter(
      (stop) =>
        stop.tabIndex >= 0 &&
        stop.checkVisibility() &&
        // Of a set of radio buttons only the chosen one answers Tab.
        ((stop as HTMLInputElement).type !== 'radio' ||
          (stop as HTMLInputElement).checked ||
          !panel.querySelector<HTMLInputElement>(
            `input[name="${win.CSS.escape((stop as HTMLInputElement).name)}"]:checked`,
          )),
    );

  function emit(name: string, detail: unknown, cancelable: boolean = true) {
    return root.dispatchEvent(new CustomEvent(name, { bubbles: true, cancelable, detail }));
  }

  /** Focus leaves what has just gone: the whole panel, or the links inside a section. */
  function rescueFocus() {
    const focused = focusedIn(root);
    if (!panel.contains(focused)) return;
    // The rail has no room for the buttons of the header, and the styles say which ones leave.
    const leaves = () =>
      win.getComputedStyle(focused!).getPropertyValue('--_leaves').trim() === '1';
    if ((isSheet() ? !isOpen() : isCollapsed() && hides()) || leaves()) outerToggle()?.focus();
    else if (isRail())
      focused!
        .closest<HTMLUListElement>('details > ul')
        ?.parentElement!.querySelector('summary')!
        .focus();
  }

  // Also those of the groups at the end.
  const sections = (state: string) =>
    panel.querySelectorAll<HTMLDetailsElement>(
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
  const nameOf = (section: HTMLElement) =>
    section.querySelector<HTMLElement>('summary [data-part="label"]')?.textContent.trim();

  function remember() {
    if (!key || signal.aborted) return;
    const open: Record<string, boolean> = {};
    for (const section of sections(''))
      open[nameOf(section)!] = section.open || section.hasAttribute('data-folded');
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
  let asked: { collapsed: boolean; still: boolean } | undefined;

  /** It was like this before the page changed, so nothing moves. */
  function still(change: () => void) {
    root.setAttribute('data-instant', '');
    change();
    panel.getBoundingClientRect();
    root.removeAttribute('data-instant');
  }

  function recall() {
    if (!key) return;
    let known: { collapsed: boolean; open?: Record<string, boolean> } | null;
    try {
      known = JSON.parse(win.localStorage.getItem(key)!);
    } catch {
      return;
    }
    if (!known) return;
    const { collapsed } = known;
    const closes = root.hasAttribute('data-collapsed') !== collapsed;
    const allowed = closes && emit('fui:sidebar-change', { collapsed });
    if (closes && !allowed) asked = { collapsed, still: true };
    const changed = Array.from(sections('')).filter((section) => {
      const open = known.open?.[nameOf(section)!] ?? section.open;
      // The section with the page on screen stays open, whatever it was before.
      const stays = section.open && section.querySelector<HTMLElement>('[aria-current="page"]');
      return open !== section.open && !stays;
    });
    if (!allowed && !changed.length) return;
    still(() => {
      for (const section of changed) section.open = !section.open;
      if (allowed) root.toggleAttribute('data-collapsed', collapsed);
    });
  }

  function sync() {
    // A changed breakpoint can turn a sheet into a desktop panel at the very same width.
    const sheet = isSheet();
    if (!sheet) {
      if (isOpen()) {
        root.removeAttribute('data-open');
        emit('fui:sidebar-sheet', { open: false }, false);
      }
      root.removeAttribute('data-slides');
    }
    // First, because the browser drops focus from what is hidden as soon as that changes.
    rescueFocus();
    const open = isOpen();
    const expanded = sheet ? open : !isCollapsed();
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
      for (const name of ['role', 'aria-modal', 'tabindex', 'aria-label'] as const)
        panel.removeAttribute(name);
    }
    foldSections();
  }

  function collapse(collapsed: boolean) {
    if (!emit('fui:sidebar-change', { collapsed })) {
      asked = { collapsed, still: false };
      return;
    }
    // Before anything changes, because reading the styles starts the movement.
    followInput(root);
    root.toggleAttribute('data-collapsed', collapsed);
    sync();
    remember();
  }

  function openSheet(trigger?: HTMLElement) {
    if (!emit('fui:sidebar-sheet', { open: true })) return;
    returnFocus = trigger;
    followInput(root);
    root.setAttribute('data-open', '');
    sync();
    const all = stops();
    (all.find((stop) => stop.hasAttribute('aria-current')) ?? all[0])?.focus({
      preventScroll: true,
    });
  }

  function closeSheet() {
    if (!isOpen() || !emit('fui:sidebar-sheet', { open: false })) return;
    followInput(root);
    root.removeAttribute('data-open');
    sync();
    returnFocus?.focus({ preventScroll: true });
  }

  function click(event: MouseEvent) {
    if (event.target === root) return closeSheet();
    const toggle = (event.target as HTMLElement).closest?.<HTMLElement>('[data-sidebar-toggle]');
    if (toggle && toggles().includes(toggle)) {
      if (!isSheet()) collapse(!isCollapsed());
      else if (isOpen()) closeSheet();
      else openSheet(toggle);
      return;
    }
    if (!panel.contains(event.target as Node)) return;
    const summary = (event.target as HTMLElement).closest('summary');
    if (summary && owns(summary)) {
      const section = summary.parentElement as HTMLDetailsElement;
      if (isRail()) {
        // A section has nowhere to unfold on the rail, so the panel makes room for it.
        event.preventDefault();
        section.setAttribute('data-folded', '');
        collapse(false);
      } else if (!event.defaultPrevented) {
        followInput(root);
        if (!byKey()) pressSection(section);
      }
    }
    const link = (event.target as HTMLElement).closest<HTMLAnchorElement>('a[href]');
    const newTab = event.metaKey || event.ctrlKey || event.shiftKey;
    if (link && !newTab && !isWithin(link, 'dialog')) closeSheet();
  }

  function keydown(event: KeyboardEvent) {
    if (!isOpen() || event.defaultPrevented || composing(event)) return;
    // What is open on top of the sheet has Escape and Tab to itself.
    if (isWithin(event.target as Element, 'dialog[open], [popover]')) return;
    if (event.key === 'Escape') {
      // So does a menu or a tip that leaves focus on its button.
      if (panel.querySelector<HTMLElement>(':popover-open')) return;
      event.preventDefault();
      closeSheet();
    }
    if (event.key !== 'Tab' || event.ctrlKey || event.metaKey) return;
    const all = stops();
    const focused = focusedIn(root);
    const at = all.indexOf(focused as HTMLElement);
    if (at < 0 && focused !== panel && panel.contains(focused)) return;
    // Every step is taken here. Safari passes over links, and would leave from the last button.
    event.preventDefault();
    const next = event.shiftKey ? (at < 0 ? -1 : at - 1) : at + 1;
    all.at(next % all.length)?.focus();
  }

  /** A long list starts at the page on screen. Only the list scrolls, never the window. */
  function showCurrent() {
    const row = groups?.querySelector<HTMLElement>('[aria-current]');
    if (!row?.checkVisibility()) return;
    const list = groups.getBoundingClientRect();
    const { top, bottom, height } = row.getBoundingClientRect();
    if (top < list.top || bottom > list.bottom)
      groups.scrollTop += top - list.top - (list.height - height) / 2;
  }

  let shown = false;
  const resize = new win.ResizeObserver(() => {
    sync();
    if (!shown) showCurrent();
    shown = true;
  });
  const attributes = new win.MutationObserver(() => {
    const answer = asked?.collapsed === root.hasAttribute('data-collapsed') ? asked : undefined;
    if (answer) asked = undefined;
    if (answer?.still) return still(sync);
    // An app changes the attributes by itself, often after its own key.
    followInput(root);
    sync();
    if (answer) remember();
  });
  // The words the rail hides, or the name of a button without any, unless the page shows that one
  // itself. A link keeps its full name, so they only serve the eye.
  const textOf = (row: HTMLElement, part: string) =>
    row.querySelector<HTMLElement>(part)?.textContent.trim() ?? '';
  const words = '[data-part="label"], [data-part="identity"] > strong, [data-part="mark"] + span';
  const stopTips = attachTips(panel, {
    selector: 'a[href], button, summary',
    label: (row: HTMLElement) =>
      isRail() && owns(row)
        ? textOf(row, words) ||
          (!row.closest<HTMLElement>('[data-tips]') && row.getAttribute('aria-label')) ||
          ''
        : '',
    count: (row: HTMLElement) =>
      textOf(row, '[data-part="count"]') ||
      Array.from(
        row.querySelectorAll<HTMLElement>(
          '[data-fui="kbd"]:not(:has(kbd)), [data-fui="kbd"] > kbd',
        ),
      )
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
  attributes.observe(root, {
    attributes: true,
    attributeFilter: ['data-collapsed', 'data-open', 'data-breakpoint'],
  });
  root.addEventListener('fui:refresh', sync, { signal });
  panel.addEventListener(
    'toggle',
    ({ target }) => {
      const section = target as HTMLDetailsElement;
      if (!section.matches('details') || !owns(section)) return;
      if (section.open) doneClosing(section);
      if (!isRail()) remember();
    },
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
