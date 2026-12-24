import { build } from 'esbuild';
import { only as onlyIn } from '../catalog-browser.mjs';

/*
  Each key is a catalog id. These are about values that the app keeps or refuses, which only the
  React package has, so there is nothing to do in HTML.
*/

/** Puts one component on the page. `body` is what stands in it, and `said` collects its calls. */
async function mount({ page }, body, before = '') {
  const { outputFiles } = await build({
    stdin: {
      contents: `
        import { StrictMode, useState } from 'react';
        import { flushSync } from 'react-dom';
        import { createRoot } from 'react-dom/client';
        import * as Forma from '@forma-ui/react';
        const { ${[...new Set(body.match(/(?<=<)[A-Z]\w+/g))].join(', ')} } = Forma;
        const said = (window.said = []);
        const change = (run) => flushSync(run);
        ${before}
        function Scene() { ${body} }
        const host = document.createElement('div');
        host.id = 'scene';
        document.body.replaceChildren(host);
        createRoot(host).render(<StrictMode><Scene /></StrictMode>);`,
      loader: 'jsx',
      resolveDir: import.meta.dirname,
    },
    bundle: true,
    write: false,
    jsx: 'automatic',
    define: { 'process.env.NODE_ENV': '"development"' },
  });
  await page.addScriptTag({ content: outputFiles[0].text });
  return page.locator('#scene');
}
const said = (page) => page.evaluate(() => window.said);
const only = (run) => onlyIn('React', run);

/** A field that tells its value, and what it told after "12". */
const checkField = (field) =>
  only(async ({ page, expect }) => {
    const scene = await mount(
      { page },
      `const [value, setValue] = useState('');
       return <${field} value={value} onValueChange={(next) => { said.push(next); setValue(next); }} />;`,
    );
    await scene.locator('input').first().pressSequentially('12');
    await expect(scene.locator('input').first()).toHaveValue('12');
    expect(await said(page)).toEqual(['1', '12']);
  });

/** A child whose code is still on its way, as a server component sends one. */
const late = `
  const late = (element) => {
    const code = Promise.resolve().then(() => element);
    return { $$typeof: Symbol.for('react.lazy'), _payload: code, _init() { throw code; } };
  };`;
const checkLate = (body, role) =>
  only(async ({ page, expect }) => {
    const scene = await mount({ page }, body, late);
    await expect(scene.getByRole(role)).toHaveAttribute('aria-describedby', /\S/);
  });

export default {
  sidebar: only(async ({ page, expect }) => {
    const remembered = () =>
      page.evaluate(() => JSON.parse(localStorage.getItem('fui-sidebar:desk')).collapsed);
    await page.evaluate(() =>
      localStorage.setItem('fui-sidebar:desk', JSON.stringify({ collapsed: true, open: {} })),
    );
    const scene = await mount(
      { page },
      `const [collapsed, setCollapsed] = useState(false);
       const [fresh, setFresh] = useState(false);
       window.add = () => change(() => setFresh(true));
       const section = (label, open) => ({ label, defaultOpen: open, items: [{ label: label + ' 1', href: '#' + label }] });
       return (
         <Sidebar id="desk" label="Desk" bar={<b>Bar</b>} remember="desk" collapsed={collapsed}
           onCollapsedChange={(next) => { said.push(next); setCollapsed(next); }}
           groups={[{ items: [...(fresh ? [section('New')] : []), section('Stories', true), section('Photos')] }]}
         ><p>Page</p></Sidebar>
       );`,
    );
    const root = scene.locator('[data-fui="sidebar"]');
    await expect(root, 'the app hears what was remembered').toHaveAttribute('data-collapsed', '');
    expect([...new Set(await said(page))]).toEqual([true]);
    await scene.locator('[data-part="bar"] button').first().click();
    await expect(root, 'and can open it again').not.toHaveAttribute('data-collapsed');
    await expect.poll(remembered).toBe(false);

    const open = () => scene.locator('details[open] > summary').allInnerTexts();
    expect(await open()).toEqual(['Stories']);
    await page.evaluate(() => window.add());
    expect(await open(), 'a new section leaves the open one open').toEqual(['Stories']);
  }),

  table: only(async ({ page, expect }) => {
    const scene = await mount(
      { page },
      `const [selected, setSelected] = useState([]);
       const [names, setNames] = useState(['c', 'a', 'b']);
       window.show = (next) => change(() => setNames(next));
       return (
         <TableFrame title="Stories" selected={selected} onSelectedChange={(next) => next.length < 2 && setSelected(next)}>
           <Table sortable selectable>
             <thead><tr><th></th><th><button type="button">Name</button></th></tr></thead>
             <tbody>{names.map((name) => <tr key={name}><td><Checkbox value={name} aria-label={name} /></td><td>{name}</td></tr>)}</tbody>
           </Table>
         </TableFrame>
       );`,
    );
    const names = scene.locator('tbody td:last-child');
    await scene.getByRole('button', { name: 'Name' }).click();
    await expect(names).toHaveText(['a', 'b', 'c']);
    await page.evaluate(() => window.show(['c', 'a', 'b', 'aa']));
    await expect(names, 'a new row goes where it belongs').toHaveText(['a', 'aa', 'b', 'c']);
    await scene.getByLabel('a', { exact: true }).click();
    await scene.getByLabel('b', { exact: true }).click();
    await expect(scene.locator('tbody input:checked'), 'a second row was refused').toHaveCount(1);
  }),

  accordion: only(async ({ page, expect }) => {
    const scene = await mount(
      { page },
      `const [value, setValue] = useState([]);
       return <Accordion value={value} onValueChange={(next) => { said.push(next.join()); setValue(next); }}
         items={['a', 'b'].map((one) => ({ value: one, title: one, content: one }))} />;`,
    );
    await scene.locator('summary').nth(0).click();
    await scene.locator('summary').nth(1).click();
    await expect(scene.locator('details[open]')).toHaveCount(2);
    expect(await said(page), 'one call for each press').toEqual(['a', 'a,b']);
  }),

  'phone-input': only(async ({ page, expect }) => {
    const scene = await mount(
      { page },
      `const [country, setCountry] = useState('pt');
       return <PhoneInput label="Phone" country={country}
         onCountryChange={(next) => { said.push(next); if (next !== 'gb') setCountry(next); }}
         countries={[['pt', '+351'], ['es', '+34'], ['gb', '+44']].map(([code, prefix]) => ({ code, label: code, prefix }))} />;`,
    );
    const select = scene.locator('select');
    await select.selectOption('es');
    await expect(select).toHaveValue('es');
    await select.selectOption('gb');
    await expect(select, 'the app refused this one').toHaveValue('es');
    expect(await said(page)).toEqual(['es', 'gb']);
  }),

  'otp-input': checkField('OtpInput label="Code"'),
  'password-input': checkField('PasswordInput aria-label="Password"'),
  autocomplete: checkField('Autocomplete label="City" suggestions={["Porto"]}'),
  'number-input': only(async ({ page, expect }) => {
    const scene = await mount(
      { page },
      `const [value, setValue] = useState(3);
       return <NumberInput aria-label="Pages" value={value} onValueChange={(next) => { said.push(next); setValue(next); }} />;`,
    );
    await scene.locator('input').fill('');
    await scene.locator('input').fill('12');
    expect(await said(page), 'an empty field has no number').toEqual([null, 12]);
  }),

  input: only(async ({ page, expect }) => {
    const looks = `<Input aria-label="a" $="sm" /><SelectMenu label="b" options={[]} $="sm" /><Slider label="c" $="sm" />`;
    const scene = await mount(
      { page },
      `return <><section>${looks.replaceAll('$', 'size')}</section><section>${looks.replaceAll('$', 'controlSize')}</section></>;`,
    );
    for (const row of await scene.locator('section').all())
      expect(
        await row.locator(':scope > *').evaluateAll((all) => all.map((one) => one.dataset.size)),
      ).toEqual(['sm', 'sm', 'sm']);
  }),

  editor: only(async ({ page, expect }) => {
    const scene = await mount(
      { page },
      `const [count, setCount] = useState(0);
       window.again = () => change(() => setCount(count + 1));
       return <Editor label="Story" name="story"><h2>Title {count}</h2><p>Hello</p></Editor>;`,
    );
    const text = scene.locator('[data-part="document"]');
    await expect(scene.locator('textarea')).toHaveValue('<h2>Title 0</h2><p>Hello</p>');
    await text.locator('p').click();
    await page.keyboard.press('End');
    await page.keyboard.type(' you');
    await page.evaluate(() => window.again());
    await expect(text, 'a render leaves the text alone').toHaveText('Title 0Hello you');
  }),

  'file-upload': only(async ({ page, expect }) => {
    const scene = await mount(
      { page },
      `return <FileUpload label="Files" onUpload={() => { throw new Error('No room left'); }} />;`,
    );
    const file = { name: 'a.txt', mimeType: 'text/plain', buffer: Buffer.from('a') };
    await scene.locator('input[type="file"]').setInputFiles(file);
    await expect(scene.locator('[data-part="files"]')).toContainText('No room left');
  }),

  toast: only(async ({ page, expect }) => {
    const scene = await mount(
      { page },
      `const [gone, setGone] = useState(false);
       return <><ToastRegion id="messages" />{!gone && (
         <ToastTrigger targetId="messages" message="Story deleted" action="Undo" duration={0}
           onClick={() => setGone(true)} onAction={() => setGone(false)}>Delete</ToastTrigger>
       )}</>;`,
    );
    const trigger = scene.getByRole('button', { name: 'Delete' });
    await trigger.click();
    await expect(trigger).toHaveCount(0);
    await scene.getByRole('button', { name: 'Undo' }).click();
    await expect(trigger, 'Undo works after its button has gone').toBeVisible();
  }),

  tooltip: checkLate(
    `return <Tooltip content="Hint">{(window.child ??= late(<button type="button">Save</button>))}</Tooltip>;`,
    'button',
  ),
  'hover-card': checkLate(
    `return <HoverCard content="Card">{(window.child ??= late(<a href="#ana">Ana</a>))}</HoverCard>;`,
    'link',
  ),
};
