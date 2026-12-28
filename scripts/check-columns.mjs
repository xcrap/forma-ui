import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { createElement as element } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { ColumnManager, Popover, useColumns } from 'formafui/react';
import { launch } from './engine.mjs';
import { expect, patience } from './patience.mjs';

const fixture = `
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { enhance } from 'formafui';
import { createColumns, columnState } from 'formafui/columns';
import { ColumnManager, Popover, Table, TableFrame, TableScroll, useColumns } from 'formafui/react';

const labels = { status:'Status', author:'Author', reads:'Reads' };
const options = { storageKey:'articles', narrowHidden:['reads'], allowEmpty:true, narrowAt:40 };
function Preview() {
  const columns = useColumns(Object.keys(labels), options);
  return <TableFrame>
    <Popover modal trigger="Columns" label="Columns" align="end" narrow="sheet"
      style={{'--fui-popover-width':'17.5rem'}}>
      <ColumnManager columns={columns} labels={{...labels}} words={{title:'Columns'}} />
    </Popover>
    <TableScroll><Table narrow="cards"><thead><tr>
      <th>Article</th>{columns.visible.map(key => <th key={key}>{labels[key]}</th>)}
    </tr></thead><tbody><tr>
      <th>Story</th>{columns.visible.map(key => <td key={key}>{key}</td>)}
    </tr></tbody></Table></TableScroll>
  </TableFrame>;
}
if (location.pathname === '/react') {
  createRoot(document.querySelector('main')).render(<StrictMode><Preview/></StrictMode>);
} else {
  enhance();
  const table = document.querySelector('table');
  window.columns = createColumns(table, {...options, panel:document.querySelector('#manage')});
  window.columnState = columnState;
}`;
const cells = (title, author, reads) => `
  <td><input data-fui="checkbox" type="checkbox" aria-label="Select ${title}" value="${title}"></td>
  <td>Image</td><th scope="row">${title}</th>
  <td>Draft</td><td>${author}</td><td>${reads}</td>`;
const row = (...values) => `<tr>${cells(...values)}</tr>`;
const html = `<div data-fui="table-frame">
  <div data-fui="popover" data-align="end" data-narrow="sheet" style="--fui-popover-width:17.5rem" hidden>
    <button data-fui="button" type="button" commandfor="manage" command="show-modal">Columns</button>
    <dialog data-part="surface" id="manage" closedby="any" aria-label="Columns"></dialog>
  </div>
  <div data-fui="table-scroll">
    <table data-fui="table" data-sortable data-selectable data-resizable data-narrow="cards">
      <thead><tr>
        <td><input data-fui="checkbox" type="checkbox" aria-label="Select page"></td>
        <th data-fixed data-key="title" colspan="2">Article</th>
        <th data-key="status">Status</th>
        <th data-key="author"><button type="button">Author</button></th>
        <th data-key="reads" data-numeric>Reads</th>
      </tr></thead>
      <tbody>${row('First', 'Zoe', 1)}${row('Second', 'Amy', 2)}</tbody>
    </table>
  </div>
</div>`;
const { outputFiles } = await build({
  stdin: { contents: fixture, resolveDir: process.cwd(), loader: 'jsx' },
  jsx: 'automatic',
  format: 'esm',
  bundle: true,
  write: false,
});
function ServerColumns() {
  const columns = useColumns(['title']);
  return element(
    Popover,
    { modal: true, label: 'Columns', trigger: 'Columns' },
    element(ColumnManager, { columns, labels: { title: 'Title' } }),
  );
}
const browser = await launch();
try {
  const route = (request) => {
    const path = new URL(request.request().url()).pathname;
    if (path === '/test.js')
      return request.fulfill({ contentType: 'text/javascript', body: outputFiles[0].text });
    if (path.startsWith('/styles/') || path.startsWith('/src/essentials/assets/'))
      return request.fulfill({ path: 'packages/core' + path });
    return request.fulfill({
      contentType: 'text/html',
      body: `<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1">
      <link rel="stylesheet" href="/styles/index.css">
      ${path === '/no-script' ? renderToStaticMarkup(element(ServerColumns)) : ''}
      <main>${path === '/react' ? '' : html}</main><script type="module" src="/test.js"></script>`,
    });
  };
  const basic = await browser.newPage({ javaScriptEnabled: false });
  await basic.route('https://columns.test/**', route);
  await basic.goto('https://columns.test/no-script');
  await expect(basic.locator('[data-fui="popover"]')).toHaveCount(2);
  await expect(basic.getByRole('button', { name: 'Columns' })).toHaveCount(0);
  await expect(basic.locator('tbody th')).toHaveText(['First', 'Second']);
  await basic.close();
  const page = await browser.newPage({
    viewport: { width: 1024, height: 810 },
    reducedMotion: 'reduce',
    hasTouch: true,
  });
  page.setDefaultTimeout(patience);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route('https://columns.test/**', route);
  const button = (name) => page.getByRole('button', { name, exact: true });
  const field = (name) => page.getByRole('switch', { name });
  const headers = page.locator('thead th:not([hidden])');
  for (const mode of ['html', 'react']) {
    await page.goto('https://columns.test/' + mode);
    await expect(headers).toHaveText(['Article', 'Status', 'Author', 'Reads']);
    await button('Columns').press('Enter');
    await expect(button('Reset')).toBeDisabled();
    await expect(button('Move Status up')).toBeDisabled();
    await expect(button('Move Author up').locator('[data-fui="icon"]')).toHaveCSS(
      'mask-position',
      /%/,
    );
    await button('Move Author up').press('Enter');
    await expect(button('Move Author down')).toBeFocused();
    await expect(page.getByRole('status')).toHaveText('Author, 1 of 3');
    await field('Status').press('Space');
    await expect(field('Status')).not.toBeChecked();
    await page.keyboard.press('Escape');
    await expect(button('Columns')).toBeFocused();
    await expect(headers).toHaveText(['Article', 'Author', 'Reads']);
    await page.reload();
    await expect(headers).toHaveText(['Article', 'Author', 'Reads']);
    if (mode === 'html') {
      // Replace one cell in the displayed order, then all cells in the original markup order.
      const first = page.locator('tbody tr').first();
      const visible = first.locator(':scope > :not([hidden])');
      await first.evaluate((tr) => {
        const author = document.createElement('td');
        author.textContent = 'Eva';
        tr.cells[3].replaceWith(author);
      });
      await expect(visible).toHaveText(['', 'Image', 'First', 'Eva', '1']);
      await first.evaluate(
        (tr, markup) => {
          tr.innerHTML = markup;
        },
        cells('First', 'Zoe', 1),
      );
      await expect(visible).toHaveText(['', 'Image', 'First', 'Zoe', '1']);
      await button('Author').click();
      await expect(page.locator('tbody th')).toHaveText(['Second', 'First']);
      await page
        .locator('tbody')
        .evaluate(
          (body, markup) => body.insertAdjacentHTML('beforeend', markup),
          row('Third', 'Ben', 3),
        );
      await expect(page.locator('tbody th')).toHaveText(['Second', 'Third', 'First']);
      await expect(page.locator('tbody tr:nth-child(2) > :not([hidden])')).toHaveText([
        '',
        'Image',
        'Third',
        'Ben',
        '3',
      ]);
      // The title can also occupy a single spanning cell if there is no image.
      await page
        .locator('tbody')
        .evaluate(
          (body, markup) => body.insertAdjacentHTML('beforeend', markup),
          row('Fourth', 'Cal', 4).replace('<td>Image</td><th', '<th colspan="2"'),
        );
      await expect(page.locator('tbody th')).toHaveText(['Second', 'Third', 'Fourth', 'First']);
      const grip = page.getByRole('separator', { name: 'Author' });
      await grip.press('ArrowRight');
      await expect(page.locator('table')).toHaveAttribute('data-sized', '');
      await page.getByRole('checkbox', { name: 'Select Third' }).check();
    } else {
      await expect(page.locator('tbody td')).toHaveText(['author', 'reads']);
    }
    await page.evaluate(() => {
      document.documentElement.dir = 'rtl';
      document.documentElement.dataset.theme = 'dark';
    });
    await page.setViewportSize({ width: 639, height: 844 });
    await expect(headers).toHaveText(['Article', 'Author', 'Status']);
    await page.setViewportSize({ width: 320, height: 844 });
    await button('Columns').tap();
    await expect(field('Reads')).not.toBeChecked();
    await expect(field('Status')).toBeChecked();
    await expect
      .poll(() =>
        button('Reset').evaluate((reset) => {
          const text = document.createRange();
          text.selectNodeContents(reset);
          const edge = document.querySelector('[data-fui="switch"]').getBoundingClientRect().left;
          return Math.abs(text.getBoundingClientRect().left - edge);
        }),
      )
      .toBeLessThan(1);
    if (await page.evaluate(() => matchMedia('(pointer: coarse)').matches)) {
      for (const control of [
        button('Move Status up'),
        button('Move Status down'),
        field('Status'),
      ]) {
        await expect
          .poll(
            () =>
              control.evaluate((node) => {
                const box = node.getBoundingClientRect();
                const x = box.left + box.width / 2,
                  y = box.top + box.height / 2;
                return [
                  [-21, 0],
                  [21, 0],
                  [0, -21],
                  [0, 21],
                ].every(([dx, dy]) => {
                  const hit = document.elementFromPoint(x + dx, y + dy);
                  return node.contains(hit) || hit?.closest('label')?.control === node;
                });
              }),
            'Each column control has a 44px touch target',
          )
          .toBe(true);
      }
    }
    await field('Reads').tap();
    await field('Author').tap();
    await button('Done').click();
    await expect(headers).toHaveText(['Article', 'Status', 'Reads']);
    await page.setViewportSize({ width: 1024, height: 810 });
    await expect(headers).toHaveText(['Article', 'Author', 'Reads']);
    await button('Columns').click();
    await button('Reset').click();
    await expect(button('Reset')).toBeDisabled();
    await page.keyboard.press('Escape');
    await expect(headers).toHaveText(['Article', 'Status', 'Author', 'Reads']);
    if (mode === 'html') {
      await expect(page.getByRole('checkbox', { name: 'Select Third' })).toBeChecked();
      await button('Columns').click();
      await field('Reads').click();
      await button('Move Author up').click();
      assert.deepEqual(
        await page.evaluate(() => {
          const state = window.columnState(['name', 'age'], { storageKey: 'people' });
          state.move('age', -1);
          state.toggle('name');
          const next = window.columnState(['name', 'new', 'age'], { storageKey: 'people' });
          next.restore();
          window.columns.destroy();
          window.columns.toggle('status');
          return [next.order, next.visible];
        }),
        [
          ['age', 'name', 'new'],
          ['age', 'new'],
        ],
      );
      await expect(page.getByRole('dialog')).toHaveCount(0);
      await expect(button('Columns')).toHaveCount(0);
      await expect(headers).toHaveText(['Article', 'Status', 'Author', 'Reads']);
      assert.deepEqual(
        await page.evaluate(() => {
          localStorage.setItem('fui:columns:bad', '{');
          const columns = window.columnState(['name', 'age'], { storageKey: 'bad' });
          columns.restore();
          columns.toggle('age');
          columns.toggle('name');
          return [columns.visible, columns.canToggle('name'), columns.canToggle('age')];
        }),
        [['name'], false, true],
      );
    }
    await page.evaluate(() => localStorage.clear());
  }
  assert.deepEqual(errors, []);
  console.log(
    'Verified HTML and React column visibility, order, storage, sorting, new rows and phone layouts.',
  );
} finally {
  await browser.close();
}
