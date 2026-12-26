// Without a target, links navigate normally and the server owns the current page, unless a listener
// of `fui:before-page-change` cancels that and shows the page itself.
export function enhancePagination(nav: HTMLElement) {
  const originalVisibility = new Map<HTMLElement, HTMLElement['hidden']>();
  const links = () =>
    Array.from(nav.querySelectorAll<HTMLAnchorElement>('a[data-page]:not([rel])'));
  function region() {
    return (nav.getRootNode() as Document | ShadowRoot).getElementById?.(nav.dataset.pageTarget!);
  }
  function select(link: HTMLAnchorElement) {
    const host = region();
    if (!host) return false;
    const pages = Array.from(host.children as HTMLCollectionOf<HTMLElement>).filter((el) =>
      el.hasAttribute('data-page'),
    );
    const key = link?.dataset.page;
    if (!pages.some((panel) => panel.dataset.page === key)) return false;
    for (const page of pages) {
      if (!originalVisibility.has(page)) originalVisibility.set(page, page.hidden);
      page.hidden = page.dataset.page !== key;
    }
    const listed = links();
    for (const item of listed) {
      if (item === link) item.setAttribute('aria-current', 'page');
      else item.removeAttribute('aria-current');
    }
    const index = listed.indexOf(link);
    const status = nav.querySelector<HTMLElement>('[data-part="status"]');
    if (status) status.textContent = status.textContent.replace(/\p{N}+/u, String(index + 1));
    for (const control of nav.querySelectorAll<HTMLAnchorElement>('a[rel="prev"], a[rel="next"]')) {
      const to = listed[index + (control.rel === 'next' ? 1 : -1)];
      // An arrow at the end keeps its address, because without one it would lose the focus.
      if (to) control.setAttribute('href', to.getAttribute('href')!);
      if (to) control.removeAttribute('aria-disabled');
      else control.setAttribute('aria-disabled', 'true');
    }
    return true;
  }
  /** The page of an arrow that does not say so. */
  function pageBeside(arrow: HTMLAnchorElement) {
    const listed = links();
    const index = listed.findIndex((link) => link.getAttribute('aria-current') === 'page');
    return listed[index + (arrow.rel === 'next' ? 1 : -1)]?.dataset.page;
  }
  function click(event: MouseEvent) {
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    )
      return;
    const clicked = (event.target as HTMLElement).closest<HTMLAnchorElement>('a[href]');
    if (!clicked || !nav.contains(clicked)) return;
    if (clicked.getAttribute('aria-disabled') === 'true') return event.preventDefault();
    const link =
      nav.dataset.pageTarget && clicked.rel
        ? links().find((item) => item.href === clicked.href)
        : clicked;
    const page = link?.dataset.page ?? pageBeside(clicked);
    if (!page) return;
    const before = new CustomEvent('fui:before-page-change', {
      bubbles: true,
      cancelable: true,
      detail: { page },
    });
    if (!nav.dispatchEvent(before)) return event.preventDefault();
    if (!nav.dataset.pageTarget || !link || !select(link)) return;
    event.preventDefault();
    nav.dispatchEvent(
      new CustomEvent('fui:page-change', { bubbles: true, detail: { page: link.dataset.page } }),
    );
  }
  function sync(event?: Event) {
    if (!nav.dataset.pageTarget) return;
    const page = (event as CustomEvent<{ page: string }> | undefined)?.detail?.page;
    const current =
      page == null
        ? nav.querySelector<HTMLAnchorElement>('a[aria-current="page"]')
        : links().find((link) => link.dataset.page === String(page));
    select(current ?? links()[0]);
  }
  sync();
  nav.addEventListener('fui:refresh', sync);
  nav.addEventListener('click', click);
  return () => {
    nav.removeEventListener('click', click);
    nav.removeEventListener('fui:refresh', sync);
    for (const [page, hidden] of originalVisibility) page.hidden = hidden;
  };
}
