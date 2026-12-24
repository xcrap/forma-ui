const tabSelector = 'button[role="tab"]';

function ownedTabs(root) {
  return Array.from(root.querySelectorAll(tabSelector)).filter(
    (tab) => tab.closest('[data-ui="tabs"]') === root,
  );
}

function panelFor(root, tab) {
  const id = tab.getAttribute('aria-controls');
  if (!id) return null;
  const panel = root.querySelector(`#${CSS.escape(id)}`);
  return panel?.closest('[data-ui="tabs"]') === root ? panel : null;
}

export function enhanceTabs(root) {
  const win = root.ownerDocument.defaultView;
  let activeTab;
  let observedList;

  // Only a click sends the marker across. After a key, or when the tabs change size, it is there.
  function placeIndicator(glide) {
    const list = activeTab?.closest('[role="tablist"]');
    if (observedList && observedList !== list) observedList.removeAttribute('data-indicator');
    observedList = list;
    if (!list || !activeTab.offsetWidth) return;
    const box = {
      x: activeTab.offsetLeft,
      y: activeTab.offsetTop,
      width: activeTab.offsetWidth,
      height: activeTab.offsetHeight,
    };
    const moved = Object.entries(box).filter(
      ([key, value]) => list.style.getPropertyValue('--ui-tab-' + key) !== value + 'px',
    );
    // New content in a panel comes through here too, and must not stop a marker on its way.
    if (moved.length) list.toggleAttribute('data-instant', glide !== true);
    for (const [key, value] of moved) list.style.setProperty('--ui-tab-' + key, value + 'px');
    list.setAttribute('data-indicator', '');
  }
  const resize = new win.ResizeObserver(placeIndicator);

  function select(active, announce, glide = false) {
    if (announce && active) {
      const change = new CustomEvent('ui:before-tab-change', {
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
      if (panel) panel.hidden = !selected;
    }
    placeIndicator(glide);
    if (announce && active) {
      root.dispatchEvent(
        new CustomEvent('ui:tab-change', {
          bubbles: true,
          detail: { value: active.dataset.value ?? active.id },
        }),
      );
    }
  }

  function refresh() {
    const all = ownedTabs(root);
    resize.disconnect();
    resize.observe(root);
    for (const tab of all) resize.observe(tab);
    const tabs = all.filter((tab) => !tab.disabled);
    const selected = tabs.find((tab) => tab.getAttribute('aria-selected') === 'true');
    select(selected ?? tabs[0], false);
  }

  function handleClick(event) {
    const tab = event.target.closest?.(tabSelector);
    if (!tab || tab.disabled || tab.closest('[data-ui="tabs"]') !== root) return;
    if (tab.getAttribute('aria-selected') !== 'true') select(tab, true, event.detail > 0);
  }

  function handleKey(event) {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const tab = event.target.closest?.(tabSelector);
    if (!tab || tab.closest('[data-ui="tabs"]') !== root) return;
    const tabs = ownedTabs(root).filter((item) => !item.disabled);
    const index = tabs.indexOf(tab);
    const list = tab.closest('[role="tablist"]');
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
      default:
        return;
    }
    if (!target) return;
    event.preventDefault();
    target.focus();
    select(target, tab !== target);
  }

  refresh();
  root.addEventListener('ui:refresh', refresh);
  root.addEventListener('click', handleClick);
  root.addEventListener('keydown', handleKey);
  const observer = new MutationObserver(refresh);
  observer.observe(root, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['disabled', 'aria-controls'],
  });
  return () => {
    observer.disconnect();
    resize.disconnect();
    observedList?.removeAttribute('data-indicator');
    observedList?.removeAttribute('data-instant');
    for (const key of ['x', 'y', 'width', 'height']) {
      observedList?.style.removeProperty('--ui-tab-' + key);
    }
    root.removeEventListener('ui:refresh', refresh);
    root.removeEventListener('click', handleClick);
    root.removeEventListener('keydown', handleKey);
  };
}
