// Without a target, links navigate normally and the server owns the current page.
export function enhancePagination(nav) {
  if (!nav.dataset.pageTarget) return () => {};
  const originalVisibility = new Map();
  function region() {
    return nav.getRootNode().getElementById?.(nav.dataset.pageTarget);
  }
  function select(link) {
    const host = region();
    if (!host) return false;
    const pages = Array.from(host.children).filter((el) => el.hasAttribute('data-page'));
    const key = link?.dataset.page;
    if (!pages.some((panel) => panel.dataset.page === key)) return false;
    for (const page of pages) {
      if (!originalVisibility.has(page)) originalVisibility.set(page, page.hidden);
      page.hidden = page.dataset.page !== key;
    }
    const links = Array.from(nav.querySelectorAll('a[data-page]'));
    for (const item of links) {
      if (item === link) item.setAttribute('aria-current', 'page');
      else item.removeAttribute('aria-current');
    }
    const index = links.indexOf(link);
    for (const control of nav.querySelectorAll('a[rel="prev"], a[rel="next"]')) {
      const to = links[index + (control.rel === 'next' ? 1 : -1)];
      if (to) {
        control.setAttribute('href', to.getAttribute('href'));
        control.removeAttribute('aria-disabled');
      } else {
        control.removeAttribute('href');
        control.setAttribute('aria-disabled', 'true');
      }
    }
    return true;
  }
  function click(event) {
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    )
      return;
    const clicked = event.target.closest('a[href]');
    if (!clicked || !nav.contains(clicked)) return;
    const link = clicked.hasAttribute('data-page')
      ? clicked
      : Array.from(nav.querySelectorAll('a[data-page]')).find((item) => item.href === clicked.href);
    if (!link || !select(link)) return;
    event.preventDefault();
    nav.dispatchEvent(
      new CustomEvent('ui:page-change', { bubbles: true, detail: { page: link.dataset.page } }),
    );
  }
  function sync(event) {
    const page = event?.detail?.page;
    const current =
      page == null
        ? nav.querySelector('a[aria-current="page"]')
        : Array.from(nav.querySelectorAll('a[data-page]')).find(
            (link) => link.dataset.page === String(page),
          );
    select(current ?? nav.querySelector('a[data-page]'));
  }
  sync();
  nav.addEventListener('ui:refresh', sync);
  nav.addEventListener('click', click);
  return () => {
    nav.removeEventListener('click', click);
    nav.removeEventListener('ui:refresh', sync);
    for (const [page, hidden] of originalVisibility) page.hidden = hidden;
  };
}
