import { timeOf } from './motion.js';
import { reveal, unfade } from './reveal.js';

const tabSelector = 'button[role="tab"]';

function ownedTabs(root: HTMLElement) {
  return Array.from(root.querySelectorAll<HTMLButtonElement>(tabSelector)).filter(
    (tab) => tab.closest<HTMLElement>('[data-fui="tabs"]') === root,
  );
}

function panelFor(root: HTMLElement, tab: HTMLElement) {
  const id = tab.getAttribute('aria-controls');
  if (!id) return null;
  const panel = root.querySelector<HTMLElement>(`#${CSS.escape(id)}`);
  return panel?.closest<HTMLElement>('[data-fui="tabs"]') === root ? panel : null;
}

/** Links that look like tabs need nothing but the current one in view. */
function enhanceLinks(root: HTMLElement) {
  const observer = new root.ownerDocument.defaultView!.ResizeObserver(() => {
    unfade(root);
    reveal(root, root.querySelector<HTMLElement>(':scope > [aria-current]'));
  });
  observer.observe(root);
  return () => {
    observer.disconnect();
    root.style.animationName = '';
  };
}

export function enhanceTabs(root: HTMLElement) {
  if ((root as Element).matches('nav')) return enhanceLinks(root);
  const win = root.ownerDocument.defaultView!;
  const life = new AbortController();
  const { signal } = life;
  let activeTab: HTMLButtonElement | null | undefined;
  let seen: HTMLButtonElement | undefined;
  let closing:
    { tab: HTMLButtonElement; index: number; selected: boolean; focused: boolean } | undefined;

  /** Once for each choice, or a list that someone scrolls would jump back. */
  function showActive() {
    if (!activeTab?.offsetWidth) return;
    const list = activeTab.closest<HTMLElement>('[role="tablist"]');
    unfade(list!);
    if (seen === activeTab) return;
    seen = activeTab;
    reveal(list!, activeTab);
  }
  const resize = new win.ResizeObserver(showActive);

  function select(active: HTMLButtonElement, announce?: boolean) {
    if (announce && active) {
      const change = new CustomEvent('fui:before-tab-change', {
        bubbles: true,
        cancelable: true,
        detail: { value: active.dataset.value ?? active.id },
      });
      if (!root.dispatchEvent(change)) return;
    }
    activeTab = active;
    for (const tab of ownedTabs(root)) {
      const selected = tab === active;
      tab.setAttribute('aria-selected', String(selected));
      tab.tabIndex = selected ? 0 : -1;
      const panel = panelFor(root, tab);
      if (!panel) continue;
      // The page search looks into closed panels too. Browsers without that read it as `true`.
      panel.hidden = selected ? false : 'until-found';
      // Only what is in it is hidden then. The panel itself stays, for Tab and for a screen reader.
      panel.ariaHidden = selected ? null : 'true';
      if (panel.hasAttribute('tabindex')) panel.tabIndex = selected ? 0 : -1;
    }
    showActive();
    if (announce && active) {
      root.dispatchEvent(
        new CustomEvent('fui:tab-change', {
          bubbles: true,
          detail: { value: active.dataset.value ?? active.id },
        }),
      );
    }
  }

  function refresh() {
    const all = ownedTabs(root);
    const tabs = all.filter((tab) => !tab.disabled);
    inherit(tabs);
    const selected = tabs.find((tab) => tab.getAttribute('aria-selected') === 'true');
    select(selected ?? tabs[0], false);
  }

  /** Without an app the tab goes, together with its panel. An app can refuse, or remove it itself. */
  function close(tab: HTMLButtonElement) {
    closing = {
      tab,
      index: ownedTabs(root)
        .filter((item) => !item.disabled)
        .indexOf(tab),
      selected: tab.getAttribute('aria-selected') === 'true',
      focused: tab === (tab.getRootNode() as Document | ShadowRoot).activeElement,
    };
    const event = new CustomEvent('fui:tab-close', {
      bubbles: true,
      cancelable: true,
      detail: { value: tab.dataset.value ?? tab.id },
    });
    if (!root.dispatchEvent(event)) return;
    panelFor(root, tab)?.remove();
    tab.remove();
    refresh();
  }

  /** Once a tab has really gone, its neighbor takes over what it had. */
  function inherit(tabs: HTMLButtonElement[]) {
    if (!closing || root.contains(closing.tab)) return;
    const { index, selected, focused } = closing;
    closing = undefined;
    const next = tabs[Math.min(index, tabs.length - 1)];
    if (selected && next) select(next, true);
    if (focused) next?.focus();
  }

  function handleClick(event: MouseEvent) {
    const tab = (event.target as HTMLElement).closest?.<HTMLButtonElement>(tabSelector);
    if (!tab || tab.disabled || tab.closest<HTMLElement>('[data-fui="tabs"]') !== root) return;
    if ((event.target as HTMLElement).closest<HTMLButtonElement>('[data-part="close"]'))
      return close(tab);
    if (tab.getAttribute('aria-selected') === 'true') return;
    // Only a click sends the mark across. After a key, or when the tabs change size, it is there.
    const list = tab.closest<HTMLElement>('[role="tablist"]');
    if (list) {
      list.toggleAttribute('data-glide', event.detail > 0);
      const mark = getComputedStyle(list, '::before');
      // Without a time nothing says that the mark has arrived.
      if (!timeOf(mark.transitionDuration)) list.removeAttribute('data-glide');
      // Safari glides only when it knew of the transition before the mark moves.
      mark.left;
    }
    select(tab, true);
  }
  function handleArrival({ target, pseudoElement }: TransitionEvent) {
    if (pseudoElement) (target as HTMLElement).removeAttribute('data-glide');
  }

  /** The browser found a word in a closed panel, and shows it after this. */
  function handleMatch({ target }: Event) {
    const tab = ownedTabs(root).find((item) => panelFor(root, item) === target);
    if (!tab) return;
    select(tab, true);
    // Also when an app refuses the change, so then the panel has to be closed again.
    win.setTimeout(() => signal.aborted || refresh(), 100);
  }

  function handleKey(event: KeyboardEvent) {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const tab = (event.target as HTMLElement).closest?.<HTMLButtonElement>(tabSelector);
    if (!tab || tab.closest<HTMLElement>('[data-fui="tabs"]') !== root) return;
    const tabs = ownedTabs(root).filter((item) => !item.disabled);
    const index = tabs.indexOf(tab);
    const list = tab.closest<HTMLElement>('[role="tablist"]');
    const vertical = list?.getAttribute('aria-orientation') === 'vertical';
    const rtl = !vertical && getComputedStyle(tab).direction === 'rtl';
    const next = vertical ? 'ArrowDown' : rtl ? 'ArrowLeft' : 'ArrowRight';
    const previous = vertical ? 'ArrowUp' : rtl ? 'ArrowRight' : 'ArrowLeft';
    let target;
    switch (event.key) {
      case next:
        target = tabs[(index + 1) % tabs.length];
        break;
      case previous:
        target = tabs[(index - 1 + tabs.length) % tabs.length];
        break;
      case 'Home':
        target = tabs[0];
        break;
      case 'End':
        target = tabs.at(-1);
        break;
      case 'Delete':
        if (!tab.querySelector<HTMLButtonElement>('[data-part="close"]')) return;
        event.preventDefault();
        return close(tab);
      default:
        return;
    }
    if (!target) return;
    event.preventDefault();
    list?.removeAttribute('data-glide');
    target.focus();
    // Panels that take a while to load wait for Enter or Space, which the button turns into a click.
    if (root.dataset.activation !== 'manual') select(target, tab !== target);
  }

  refresh();
  resize.observe(root);
  root.addEventListener('fui:refresh', refresh, { signal });
  root.addEventListener('click', handleClick, { signal });
  root.addEventListener('keydown', handleKey, { signal });
  root.addEventListener('transitionend', handleArrival, { signal });
  root.addEventListener('beforematch', handleMatch, { signal });
  const observer = new MutationObserver(refresh);
  observer.observe(root, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['disabled', 'aria-controls'],
  });
  return () => {
    life.abort();
    observer.disconnect();
    resize.disconnect();
    for (const list of root.querySelectorAll<HTMLElement>('[role="tablist"]'))
      list.style.animationName = '';
  };
}
