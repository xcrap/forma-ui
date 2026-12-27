import { only } from '../catalog-browser.mjs';
import { mount, said } from './react.mjs';

export const fixture = true;
export default {
  pagination: only('React', async ({ page, expect }) => {
    const scene = await mount(
      { page },
      `const [current, setPage] = useState(1);
       const [options, setOptions] = useState({});
       window.options = (next) => change(() => setOptions(next));
       return <form onSubmit={event => { event.preventDefault(); said.push('submitted'); }}>
         <Pagination label="Rows" count={13} current={current} pageSize={20} pageSizes={[20, 50]}
           onPageChange={page => { said.push(page); if (page !== 3) setPage(page); }} {...options} />
       </form>;`,
    );
    const nav = scene.getByRole('navigation', { name: 'Rows' });
    const previous = nav.getByRole('button', { name: 'Previous' });
    const next = nav.getByRole('button', { name: 'Next' });
    const number = (page) => nav.getByRole('button', { name: 'Page ' + page, exact: true });
    const change = (options) => page.evaluate((value) => window.options(value), options);

    await expect(nav.locator('a, ol button:not([type="button"])')).toHaveCount(0);
    await expect(previous).toBeDisabled();
    await expect(number(1)).toHaveAttribute('aria-current', 'page');
    await expect(number(1)).toBeDisabled();
    await next.press('Enter');
    await expect(number(2)).toHaveAttribute('aria-current', 'page');
    await number(3).press('Space');
    await expect(number(2), 'the app refused page 3').toHaveAttribute('aria-current', 'page');
    await number(13).click();
    await expect(next).toBeDisabled();
    await previous.click();
    await expect(number(12)).toBeDisabled();
    expect(await said(page)).toEqual([2, 3, 13, 12]);

    for (const option of ['loading', 'disabled']) {
      await change({ [option]: true });
      if (option === 'loading') await expect(nav).toHaveAttribute('aria-busy', 'true');
      else await expect(nav).not.toHaveAttribute('aria-busy');
      await expect(nav.locator('ol button:enabled')).toHaveCount(0);
      await expect(nav.getByRole('button', { name: /Rows per page/ })).toBeDisabled();
      await previous.evaluate((button) => button.click());
      await nav.evaluate((node) =>
        node.dispatchEvent(new CustomEvent('fui:before-page-change', { detail: { page: '1' } })),
      );
      expect(await said(page)).toEqual([2, 3, 13, 12]);
    }

    await change({ layout: 'compact' });
    await expect(nav.locator('ol').getByRole('button')).toHaveCount(2);
    const status = nav.locator('[data-part="status"]');
    await expect(status).toHaveText('12 of 13');
    await next.click();
    await expect(status).toHaveText('13 of 13');
    await change({});
    await scene.evaluate((root) => (root.style.inlineSize = '300px'));
    await expect(status).toBeVisible();
    await expect(nav.locator('ol').getByRole('button')).toHaveCount(2);

    // A real address keeps the link, even when the app handles the request.
    await page.evaluate(() => window.options({ href: (page) => '#page' + page }));
    const back = nav.getByRole('link', { name: 'Previous' });
    await expect(back).toHaveAttribute('href', '#page12');
    await back.press('Enter');
    await expect(status).toHaveText('12 of 13');
    await change({ count: 2, current: 1, pages: [{ href: '#one' }, { href: '#two' }] });
    await scene.evaluate((root) => root.style.removeProperty('inline-size'));
    const second = nav.getByRole('link', { name: 'Page 2' });
    await expect(second).toHaveAttribute('href', '#two');
    await change({
      count: 2,
      current: 1,
      pages: [{ href: '#one' }, { href: '#two' }],
      loading: true,
    });
    await expect(second).toBeDisabled();
    await expect(second).not.toHaveAttribute('href');
    await second.evaluate((link) => link.click());
    expect(await said(page)).toEqual([2, 3, 13, 12, 13, 12]);
    expect(new URL(page.url()).hash).toBe('');
  }),
};
