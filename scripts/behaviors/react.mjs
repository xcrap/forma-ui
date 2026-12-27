import { typeParts } from '../engine.mjs';
import { runScene } from '../behavior-fixture.mjs';
import { only as onlyIn } from '../catalog-browser.mjs';

/*
  Each key is a catalog id. These are about values that the app keeps or refuses, which only the
  React package has, so there is nothing to do in HTML.
*/

/** Puts one component on the page. `body` is what stands in it, and `said` collects its calls. */
export async function mount({ page }, body, before = '') {
  await runScene(
    page,
    'React',
    `
        import { StrictMode, useState } from 'react';
        import { flushSync } from 'react-dom';
        import { createRoot } from 'react-dom/client';
        import * as Forma from 'formafui/react';
        const { ${[...new Set(body.match(/(?<=<)[A-Z]\w+/g))].join(', ')} } = Forma;
        const said = (window.said = []);
        const change = (run) => flushSync(run);
        ${before}
        function Scene() { ${body} }
        const host = document.createElement('div');
        host.id = 'scene';
        document.body.replaceChildren(host);
        change(() => createRoot(host).render(<StrictMode><Scene /></StrictMode>));`,
  );
  return page.locator('#scene');
}
export const said = (page) => page.evaluate(() => window.said);
const only = (run) => onlyIn('React', run);

/** Dates of the page, typed key by key. The page answers each one a moment after React has. */
const checkDates = async ({ page, expect }) => {
  const scene = await mount(
    { page },
    `const [[from, to], setDays] = useState(['', '']);
     const [time, setTime] = useState('');
     const days = (...next) => { said.push(next.join(' ')); setDays(next); };
     return <Words lang="en-GB" dateFormat="iso"><div lang="en-GB">
       <DatePicker format="system" typed label="From" value={from} onValueChange={days} end={{ label: 'To', value: to }} />
       <TimePicker label="Opens" value={time} onValueChange={setTime} />
       <DatePicker id="native" format="system" label="Day" value={from}
         onValueChange={(day) => day !== '2027-01-01' && setDays([day, to])} />
       <output>{from} {to} {time}</output>
     </div></Words>;`,
  );
  const texts = scene.locator('[data-part="date-text"]');
  const kept = scene.locator('output');
  await texts.first().pressSequentially('3 jun 2027 - 10 jul 2027');
  await expect(texts.first(), 'nobody writes in between').toHaveValue('3 jun 2027 - 10 jul 2027');
  await texts.first().press('Tab');
  await expect(texts.first()).toHaveValue('3 Jun – 10 Jul 2027');
  await texts.nth(1).pressSequentially('17:45');
  await expect(kept).toHaveText('2027-06-03 2027-07-10 17:45');
  expect((await said(page)).at(-1), 'both ends at once').toBe('2027-06-03 2027-07-10');
  // The browser has the fields of a date in the order of the system.
  const native = scene.locator('#native');
  await native.focus();
  await typeParts(page, '04', '04', '2028');
  await expect(native).toHaveValue('2028-04-04');
  await expect(kept).toHaveText('2028-04-04 2027-07-10 17:45');
  await native.fill('2027-01-01');
  await expect(native, 'the page has refused it').toHaveValue('2028-04-04');
};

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

/** A page that React can hide and show again. */
const keep = `
  import { Activity } from 'react';
  const keep = (mode, children) => <Activity mode={mode}>{children}</Activity>;`;

/** Presses one part right after the other, with nothing in between but what the first has left to do. */
const pressAll = (page, parts) =>
  page.evaluate(async (parts) => {
    for (const part of parts) {
      (part ? document.querySelector(part) : document.activeElement).click();
      for (let step = 0; step < 50; step++) await null;
    }
  }, parts);

export const fixture = true;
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

  calendar: only(async ({ page, expect }) => {
    // The page loads the prices of a month when it comes, which gives the calendar a new render.
    const scene = await mount(
      { page },
      `const [days, setDays] = useState([]);
       const load = (month) => { said.push(month); setTimeout(() => setDays([{ date: month + '-10', short: '€9' }]), 50); };
       return <Calendar label="Day" defaultValue="2027-01-15" days={days} onMonthChange={load} />;`,
    );
    await scene.locator('[data-part="next"]').click();
    await expect(scene.locator('button[data-date="2027-02-10"]')).toContainText('€9');
    await expect(scene.locator('[data-part="month-title"]')).toHaveText('February 2027');
    expect(await said(page)).toEqual(['2027-02']);
  }),
  accordion: only(async ({ page, expect }) => {
    const scene = await mount(
      { page },
      `const [value, setValue] = useState([]);
       return <Accordion value={value} onValueChange={(next) => { said.push(next.join()); setValue(next); }}
         items={['a', 'b'].map((one) => ({ value: one, title: one, content: one }))} />;`,
    );
    await expect(scene.locator('summary')).toHaveCount(2);
    await pressAll(page, ['[data-value="a"] summary', '[data-value="b"] summary']);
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
    const trigger = scene.locator('[data-part="trigger"]');
    const pick = async (name) => {
      await trigger.click();
      await scene.getByRole('option', { name }).click();
    };
    await pick('es +34');
    await expect(select).toHaveValue('es');
    await pick('gb +44');
    await expect(select, 'the app refused this one').toHaveValue('es');
    await expect(trigger).toHaveText('+34');
    expect(await said(page)).toEqual(['es', 'gb']);

    // With the list of the field itself: the number and the country both belong to the app.
    const own = await mount(
      { page },
      `const [value, setValue] = useState('+351912345678');
       const [country, setCountry] = useState('PT');
       window.write = setValue;
       return <PhoneInput label="Phone" value={value} country={country}
         onValueChange={(next) => { said.push(next); if (!next.startsWith('+34')) setValue(next); }}
         onCountryChange={(next) => { said.push(next); if (next !== 'GB') setCountry(next); }} />;`,
    );
    const field = own.locator('input[type="tel"]');
    const button = own.locator('[data-part="trigger"]');
    const code = own.locator('[data-part="trigger"] [data-part="value"]');
    const choose = async (code) => {
      await button.click();
      await page.keyboard.type(code);
      await page.keyboard.press('Enter');
    };
    await expect(field).toHaveValue('912 345 678');
    await field.focus();
    await field.evaluate((input) => input.setSelectionRange(11, 11));
    await field.press('Backspace');
    await expect(field, 'the app keeps what is not whole yet').toHaveValue('912 345 67');
    await field.press('8');
    await page.evaluate(() => window.write('+447700900123'));
    await expect(field).toHaveValue('7700 900123');
    await expect(code).toHaveText('+44');
    await page.evaluate(() => window.write('+351912345678'));
    await expect(code).toHaveText('+351');
    await page.evaluate(() => window.said.splice(0));
    await choose('united k');
    await expect(code, 'the app refused this country').toHaveText('+351');
    await expect(field).toHaveValue('912 345 678');
    await field.fill('+34 612 345 678');
    await field.press('Enter');
    await expect(field, 'and this number').toHaveValue('912 345 678');
    await expect(code).toHaveText('+351');

    // A list of the page can take the place of ours. The number stays under its control, and React
    // has nothing to warn about.
    const both = await mount(
      { page },
      `const [value, setValue] = useState('912345678');
       const [codes, setCodes] = useState(false);
       window.swap = () => change(() => setCodes((codes) => !codes));
       return <PhoneInput label="Phone" value={value} defaultCountry="PT"
         countries={codes ? ['PT', 'ES'] : [{ code: 'PT', label: 'Portugal', prefix: '+351' }]}
         onValueChange={(next) => { if (!next.endsWith('0')) setValue(next); }} />;`,
    );
    const number = both.locator('input[type="tel"]');
    await expect(number).toHaveValue('912345678');
    await number.fill('912345670');
    await expect(number, 'the app refused it').toHaveValue('912345678');
    await number.fill('912345679');
    for (const text of ['912 345 679', '912345679']) {
      await page.evaluate(() => window.swap());
      await expect.poll(async () => (await number.inputValue()).replace(/^\+351 ?/, '')).toBe(text);
    }

    // Two props that say different things do not send the field back and forth.
    const torn = await mount(
      { page },
      `return <PhoneInput label="Phone" value="+351912345678" country="ES" />;`,
    );
    await expect(torn.locator('input[type="tel"]')).toHaveValue('912 345 678');
    await expect(torn.locator('[data-part="trigger"] [data-part="value"]')).toHaveText('+351');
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
    await expect(scene.locator('textarea'), 'and what a reset goes back to').toHaveJSProperty(
      'defaultValue',
      '<h2>Title 0</h2><p>Hello</p>',
    );
  }),

  'file-upload': only(async ({ page, expect }) => {
    const scene = await mount(
      { page },
      `return <FileUpload label="Files" onUpload={() => { throw new Error('No room left'); }} />;`,
    );
    const file = { name: 'a.txt', mimeType: 'text/plain', buffer: Buffer.from('a') };
    await scene.locator('input[type="file"]').setInputFiles(file);
    await expect(scene.locator('[data-part="files"]')).toContainText('No room left');

    // The rows of the page and those that are added have the same words.
    for (const [own, names] of [
      ['data-remove-label="Take away"', ['Take away old.pdf', 'Take away a.txt']],
      [
        "parts={{ root: { 'data-remove-label': 'Drop {name} here' } }}",
        ['Drop old.pdf here', 'Drop a.txt here'],
      ],
    ]) {
      const saved = await mount(
        { page },
        `return <FileUpload label="Files" multiple ${own} onItemRemove={() => {}}
           items={[{ value: 'old', name: 'old.pdf' }]} />;`,
      );
      await saved.locator('input[type="file"]').setInputFiles(file);
      const buttons = saved.locator('[data-part="remove"]');
      await expect(buttons).toHaveCount(2);
      expect(await buttons.evaluateAll((all) => all.map((one) => one.ariaLabel))).toEqual(names);
    }
  }),

  checkbox: only(async ({ page, expect }) => {
    const desks = `const desks = [{ value: 'culture', label: 'Culture' }, { value: 'sport', label: 'Sport' },
      { value: 'archive', label: 'Archive', disabled: true }];`;
    const group = (more) => `<CheckboxGroup legend="Desks" selectAll="Every desk" options={desks}
      onValueChange={(values) => { said.push(values.join()); keep(values); }} ${more} />`;
    const show = async (body) => {
      const scene = await mount({ page }, body, desks);
      const [all, culture, sport] = ['Every desk', 'Culture', 'Sport'].map((name) =>
        scene.getByRole('checkbox', { name }),
      );
      await expect(all).toHaveJSProperty('indeterminate', true);
      return { all, culture, sport };
    };

    // One press is one report, whoever keeps the values.
    for (const body of [
      `const keep = () => {}; return ${group(`defaultValue={['culture', 'archive']}`)};`,
      `const [kept, keep] = useState(['culture', 'archive']); return ${group('value={kept}')};`,
    ]) {
      const { all, culture, sport } = await show(body);
      await all.check();
      await expect(sport).toBeChecked();
      await sport.uncheck();
      await expect(all).toHaveJSProperty('indeterminate', true);
      await all.check();
      await all.uncheck();
      await expect(culture).not.toBeChecked();
      const everything = 'culture,sport,archive';
      const some = 'culture,archive';
      expect(await said(page)).toEqual([everything, some, everything, 'archive']);
    }

    // The page refuses, so nothing changes, and the box for all does not say that it did.
    const refused = await show(`const keep = () => {}; return ${group(`value={['culture']}`)};`);
    await refused.all.click();
    await expect(refused.sport).not.toBeChecked();
    await expect(refused.all).toHaveJSProperty('indeterminate', true);

    // Boxes that the page writes itself hear of it one by one.
    const own = await show(`
      const [kept, keep] = useState(['culture']);
      const box = (name) => <CheckboxOption key={name}><Checkbox checked={kept.includes(name)}
        onChange={(event) => keep(event.target.checked ? [...kept, name] : kept.filter((one) => one !== name))}
        /><span>{name}</span></CheckboxOption>;
      return <CheckboxGroup legend={kept.join()} selectAll="Every desk">{['culture', 'sport'].map(box)}</CheckboxGroup>;`);
    await own.all.check();
    await expect(page.locator('legend')).toHaveText('culture,sport');
    await own.all.uncheck();
    await expect(page.locator('legend')).toHaveText('');
    await expect(own.sport).not.toBeChecked();
  }),

  dialog: only(async ({ page, expect }) => {
    const show = (more, answer) =>
      mount(
        { page },
        `const [open, setOpen] = useState(false);
         window.shut = () => change(() => setOpen(false));
         return <Dialog title="Edit" trigger="Edit" ${more} onOpenChange={(next, { reason }) => {
           said.push(next + ' ' + reason); ${answer} }}><DialogClose>Done</DialogClose></Dialog>;`,
      );
    for (const state of ['open={open}', '']) {
      const scene = await show(state, 'setOpen(next);');
      const dialog = scene.locator('dialog');
      for (const leave of [
        () => page.keyboard.press('Escape'),
        () => dialog.getByRole('button', { name: 'Done' }).click(),
        () => page.mouse.click(4, 4),
      ]) {
        await scene.getByRole('button', { name: 'Edit' }).click();
        await expect(dialog).toBeVisible();
        await leave();
        await expect(dialog).toBeHidden();
      }
      const all = ['escape', 'close', 'outside'].flatMap((why) => ['true trigger', 'false ' + why]);
      expect(await said(page), 'one call for each change').toEqual(all);
    }

    // The reason of a request that was refused is not the one of a later change.
    const scene = await show('open={open}', "if (reason !== 'escape') setOpen(next);");
    await scene.evaluate((host) =>
      host.addEventListener('fui:open-change', ({ detail }) => window.said.push(detail)),
    );
    await scene.getByRole('button', { name: 'Edit' }).click();
    await expect(scene.locator('dialog')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect.poll(() => said(page)).toContain('false escape');
    await expect(scene.locator('dialog')).toBeVisible();
    // React answers the refused request first. In one go with it, the script would be the answer.
    await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => setTimeout(done))));
    await page.evaluate(() => window.shut());
    await expect(scene.locator('dialog')).toBeHidden();
    expect(await said(page)).toEqual([
      'true trigger',
      { open: true, reason: 'trigger' },
      'false escape',
      { open: false },
    ]);
  }),

  dropdown: only(async ({ page, expect }) => {
    for (const state of ['open={open}', '']) {
      const scene = await mount(
        { page },
        `const [open, setOpen] = useState(false);
         return <><Dropdown label="Story" items={[{ label: 'Rename', value: 'rename' }]} ${state}
           onOpenChange={(next, { reason }) => { said.push(next + ' ' + reason); setOpen(next); }} />
           <button>Next</button></>;`,
      );
      const menu = scene.getByRole('menu');
      for (const leave of [
        () => menu.getByRole('menuitem').click(),
        () => page.keyboard.press('Tab'),
        () => page.mouse.click(600, 500),
        () => scene.getByRole('button', { name: 'Story' }).click(),
      ]) {
        await scene.getByRole('button', { name: 'Story' }).click();
        // A menu that a pointer opens takes the focus a frame later, and a hand is slower than that.
        await expect(menu).toBeFocused();
        await leave();
        await expect(menu).toBeHidden();
      }
      const reasons = ['pick', 'blur', 'outside', 'trigger'];
      expect(await said(page)).toEqual(reasons.flatMap((why) => ['true trigger', 'false ' + why]));
    }
  }),

  context: only(async ({ page, expect }) => {
    for (const state of ['open={open}', '']) {
      const scene = await mount(
        { page },
        `const [open, setOpen] = useState(false);
         const tell = (what, { target, context, reason }) =>
           said.push([what, context, target?.localName, reason].join(' '));
         return <ContextMenu label="Story" items={[{ label: 'Rename', value: 'rename' }]} ${state}
           onSelect={(value, about) => tell(value, about)}
           onOpenChange={(next, about) => { tell(next, about); setOpen(next); }}>
           <p data-context-value="tide-tables">Tide tables</p></ContextMenu>;`,
      );
      const menu = scene.getByRole('menu');
      await scene.getByText('Tide tables').click({ button: 'right' });
      await expect(menu).toBeVisible();
      await menu.getByRole('menuitem').click();
      await expect(menu).toBeHidden();
      expect(await said(page)).toEqual([
        'true tide-tables p trigger',
        'false tide-tables p pick',
        'rename tide-tables p ',
      ]);
    }
  }),

  button: only(async ({ page, expect }) => {
    const scene = await mount(
      { page },
      `const [busy, setBusy] = useState(false);
       const send = (event) => { event.preventDefault(); said.push('sent'); setBusy(true); };
       return <form onSubmit={send}>
         <input aria-label="Name" /><Button type="submit" loading={busy}>Save</Button>
       </form>;`,
    );
    const save = scene.getByRole('button', { name: 'Save' });
    await scene.getByRole('textbox').press('Enter');
    await expect(save).toHaveAttribute('aria-busy', 'true');
    await scene.getByRole('textbox').press('Enter');
    await save.click({ force: true });
    expect(await said(page), 'a busy form is not sent again, also with the Enter key').toEqual([
      'sent',
    ]);

    // A press can start two things: the work of the page, and a text to copy.
    await page.evaluate(() =>
      // Not every browser lets a check write there.
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: { writeText: async () => {} },
      }),
    );
    const both = await mount(
      { page },
      `const work = (name) => new Promise((done) => (window[name] = () => done(name)));
       return <><Button onClick={() => work('save')} copy={() => work('text')}>Copy</Button></>;`,
    );
    const copy = both.getByRole('button');
    await copy.click();
    await page.evaluate(() => window.text());
    await page.evaluate(() => new Promise((next) => setTimeout(next, 50)));
    await expect(copy, 'the work of the page is not done yet').toHaveAttribute('aria-busy', 'true');
    await expect(copy, 'but the text is copied').toHaveAttribute('data-tick', 'on');
    await page.evaluate(() => window.save());
    await expect(copy).not.toHaveAttribute('aria-busy', 'true');

    // Pressed twice: the first work goes well, and the second one does not.
    const twice = await mount(
      { page },
      `return <Button doneTick loading={false} onClick={() => new Promise((done, fail) => said.push({ done, fail })).catch((fault) => { said.over = true; throw fault; })}>Send</Button>;`,
    );
    const send = twice.getByRole('button');
    await page.evaluate(() =>
      addEventListener('unhandledrejection', (event) => event.preventDefault()),
    );
    for (let press = 0; press < 2; press++) await send.click();
    await page.evaluate(() => window.said[0].done());
    await page.evaluate(() => window.said[1].fail(new Error('No connection')));
    await page.evaluate(() => new Promise((next) => setTimeout(next, 50)));
    expect(await page.evaluate(() => window.said.over)).toBe(true);
    await expect(send, 'no tick for work that failed').not.toHaveAttribute('data-tick');
  }),

  tree: only(async ({ page, expect }) => {
    const scene = await mount(
      { page },
      `const [open, setOpen] = useState([]);
       const items = ['a', 'b'].map((value) => ({ value, label: value, items: [{ value: value + 1, label: value + 1 }] }));
       return <Tree label="Files" expanded={open} onExpandedChange={(next) => { said.push(next.join()); setOpen(next); }} items={items} />;`,
    );
    await expect(scene.locator('[aria-expanded="false"]')).toHaveCount(2);
    await pressAll(page, [
      '[data-value="a"] [data-part="chevron"]',
      '[data-value="b"] [data-part="chevron"]',
    ]);
    await expect(scene.locator('[aria-expanded="true"]')).toHaveCount(2);
    expect(await said(page)).toEqual(['a', 'a,b']);
  }),
  tabs: only(async ({ page, expect }) => {
    const scene = await mount(
      { page },
      `const [open, setOpen] = useState(['a', 'b', 'c']);
       return <Tabs label="Files" onClose={(value) => { said.push(value); setOpen(open.filter((one) => one !== value)); }}
         items={open.map((value) => ({ value, label: value, content: value, closable: true }))} />;`,
    );
    await expect(scene.getByRole('tab')).toHaveCount(3);
    await pressAll(page, ['[data-part="close"]', '[data-part="close"]']);
    await expect(scene.getByRole('tab')).toHaveText(['c']);
    expect(await said(page), 'the second press meets the next tab').toEqual(['a', 'b']);

    // Two with one address, and React has nothing to say about it.
    const links = await mount(
      { page },
      `return <TabLinks label="Pages" items={['One', 'Two'].map((label) => ({ label, href: '#' }))} />;`,
    );
    await expect(links.getByRole('link')).toHaveText(['One', 'Two']);
  }),
  resizable: only(async ({ page, expect }) => {
    const scene = await mount(
      { page },
      `const [last, setLast] = useState('b');
       return <><Resizable stack="never" sizes={[40, 60]}
         panels={['a', last].map((value) => ({ value, label: value, content: value }))} />
         <button type="button" onClick={() => setLast('c')}>Next</button></>;`,
    );
    const line = scene.getByRole('separator');
    await expect(line).toHaveAttribute('aria-valuenow', '40');
    await scene.getByRole('button', { name: 'Next' }).click();
    await expect(scene.locator('[data-part="panel"]').last()).toHaveText('c');
    await expect(line, 'the sizes of the page also hold for a panel that comes').toHaveAttribute(
      'aria-valuenow',
      '40',
    );

    const alone = await mount(
      { page },
      `const [all, setAll] = useState(['a', 'b']);
       return <><Resizable stack="never" panels={all.map((value) => ({ value, label: value, content: value, collapsible: true }))} />
         <button type="button" onClick={() => setAll(['a'])}>Leave one</button></>;`,
    );
    await alone.getByRole('separator').press('Enter');
    await expect(alone.getByText('a', { exact: true })).toBeHidden();
    await alone.getByRole('button', { name: 'Leave one' }).click();
    await expect(alone.getByText('a', { exact: true }), 'the last one opens').toBeVisible();
  }),
  chart: only(async ({ page, expect }) => {
    // The console stays empty, which React only does for rows that it can tell apart.
    const scene = await mount(
      { page },
      `return <Chart title="Orders" variant="line" data={[{ label: 'Mon', value: 1 }, { label: 'Tue', value: 9 }]}
         target={[{ label: 'Goal', value: 4 }, { label: 'Goal', value: 8 }]} />;`,
    );
    await expect(scene.locator('tfoot tr')).toHaveCount(2);

    const kept = await mount(
      { page },
      `const [mode, setMode] = useState('visible');
       window.go = (next) => change(() => setMode(next));
       return keep(mode, <Chart title="Orders" variant="line" legend="filter" series={['Paper', 'Ink']}
         data={[{ label: 'Mon', values: [1, 2] }, { label: 'Tue', values: [3, 4] }]} />);`,
      keep,
    );
    const ink = kept.locator('[data-part="legend"]').getByRole('button', { name: 'Ink' });
    await ink.click();
    await expect(ink).toHaveAttribute('aria-pressed', 'false');
    await page.evaluate(() => window.go('hidden'));
    await page.evaluate(() => window.go('visible'));
    await expect(ink, 'it stays off in a page that comes back').toHaveAttribute(
      'aria-pressed',
      'false',
    );
  }),
  progress: only(async ({ page, expect }) => {
    // A list that is still empty is nothing of nothing.
    const scene = await mount(
      { page },
      `return <><Progress label="Files" value={0} max={0} showValue />
        <Progress label="Files" value={0} max={0} showValue layout="ring" />
        <Progress label="Balance" value={-2} max={10} showValue />
        <Progress label="Pages" value={3} max={4} showValue /></>;`,
    );
    await expect(scene.locator('[data-part="value"]')).toHaveText(['0%', '0%', '0%', '75%']);
    const ring = scene.locator('progress[data-layout="ring"]');
    await expect(ring).toHaveAttribute('style', /--fui-progress-value: 0;/);
  }),
  kanban: only(async ({ page, expect }) => {
    for (const kept of [false, true]) {
      const scene = await mount(
        { page },
        `const [cards, setCards] = useState(['1', '2'].map((id) => ({ id, title: id, lane: 'a' })));
         const change = (next) => { said.push(next.map(({ id, lane }) => id + lane).join(' ')); setCards(next); };
         return <Kanban label="Plan" lanes={['a', 'b', 'c'].map((id) => ({ id, title: id }))}
           {...(${kept} ? { cards } : { defaultCards: cards })} onCardsChange={change} />;`,
      );
      await scene.locator('[data-move="next"]').first().focus();
      // As somebody who presses Enter twice.
      await pressAll(page, [undefined, undefined]);
      await expect
        .poll(() => said(page), 'the second press goes on from the first')
        .toEqual(['2a 1b', '2a 1c']);
    }
    // Two cards in one go, before React has drawn anything.
    const scene = await mount(
      { page },
      `return <Kanban label="Plan" lanes={['a', 'b'].map((id) => ({ id, title: id }))}
         defaultCards={['1', '2'].map((id) => ({ id, title: id, lane: 'a' }))}
         onCardsChange={(next) => said.push(next.map(({ id, lane }) => id + lane).join(' '))} />;`,
    );
    const buttons = scene.locator('[data-move="next"]');
    await expect(buttons).toHaveCount(2);
    await buttons.evaluateAll((all) => all.forEach((button) => button.click()));
    await expect.poll(() => said(page)).toEqual(['2a 1b', '1b 2b']);
  }),

  slider: only(async ({ page, expect }) => {
    const scene = await mount(
      { page },
      `const [value, setValue] = useState([2, 8]);
       window.set = (next) => change(() => setValue(next));
       return <Slider label="Price" max={10} value={value} onValueChange={setValue} />;`,
    );
    const output = scene.locator('output');
    await expect(output).toHaveText('2 – 8');
    await page.evaluate(() => window.set(4));
    await expect(output, 'one thumb now').toHaveText('4');
    await scene.getByRole('slider').press('ArrowRight');
    await expect(output).toHaveText('5');
    await page.evaluate(() => window.set([1, 9]));
    await expect(output, 'and two again').toHaveText('1 – 9');
  }),

  rating: only(async ({ page, expect }) => {
    const scene = await mount(
      { page },
      `const words = { rating: { scoreLabel: '{value} de {max} estrelas' }, stat: { trendLabel: 'De {first} a {last}' } };
       return <Words lang="pt-PT" words={words}>
         <RatingValue value={3.74} /><Stat label="Leitores" value="1200" trend={[1200.5, 3.25]} />
       </Words>;`,
    );
    const names = scene.getByRole('img');
    await expect(names.first(), 'a number is written as the words are').toHaveAccessibleName(
      '3,7 de 5 estrelas',
    );
    await expect(names.last()).toHaveAccessibleName('De 1200,5 a 3,25');

    // What somebody has chosen is still sent when the page takes no other any more.
    const form = await mount(
      { page },
      `const [done, setDone] = useState(false);
       window.lock = (on) => change(() => setDone(on));
       return <form><Rating legend="Guide" name="guide" defaultValue={2} readOnly={done} /></form>;`,
    );
    const star = (count) => form.locator(`input[value="${count}"]`);
    const sent = () => page.evaluate(() => new FormData(document.forms[0]).get('guide'));
    await star(4).check({ force: true });
    await page.evaluate(() => window.lock(true));
    expect(await sent()).toBe('4');
    await expect(star(2)).toBeDisabled();
    // The form goes back to its first rating without a word to React.
    await page.evaluate(() => document.forms[0].reset());
    await expect.poll(sent).toBe('2');
    await expect(star(4)).toBeDisabled();
    await page.evaluate(() => window.lock(false));
    await expect(form.locator('input:disabled')).toHaveCount(0);
  }),

  icon: only(async ({ page, expect }) => {
    const scene = await mount(
      { page },
      `const made = (src) => renderToString(<Icon src={src} />);
       const drawing = 'data:image/svg+xml,<svg xmlns="x"/>';
       const html = made(drawing) + made(drawing + '");position:fixed;color:url("');
       return <p dangerouslySetInnerHTML={{ __html: html }} />;`,
      `import { renderToString } from 'react-dom/server.browser';`,
    );
    const styles = scene
      .locator('[data-fui="icon"]')
      .evaluateAll((icons) => icons.map(({ style }) => Array.from(style)));
    expect(await styles, 'an address is an address').toEqual([
      ['--fui-icon-image'],
      ['--fui-icon-image'],
    ]);
  }),

  item: only(async ({ page, expect }) => {
    const scene = await mount(
      { page },
      `const Router = ({ href, ...props }) => <a href={href.replace('/', '#')} {...props} />;
       return <><Item href="/a" linkAs={Router}>A</Item><Item href="/b" linkAs={Router} disabled>B</Item></>;`,
    );
    await expect(scene.getByRole('link', { name: 'A' })).toHaveAttribute('href', '#a');
    await expect(scene.locator('[aria-disabled="true"]')).not.toHaveAttribute('href');
  }),

  gallery: only(async ({ page, expect }) => {
    const scene = await mount(
      { page },
      `const [mode, setMode] = useState('visible');
       window.go = (next) => change(() => setMode(next));
       const item = { value: 'a', title: 'Dawn', src: '/examples/html/art/dawn.webp', full: '/examples/html/art/dawn.webp' };
       const records = [{ ...item, id: 7, hidden: true, ownerEmail: 'ana@example.com' }];
       return <>
         <Gallery label="Records" items={records} renderBody={() => false} />
         {keep(mode, <Gallery id="open" label="Open" viewer items={[item]} defaultIndex={0} onIndexChange={(index) => said.push(index)} />)}
       </>;`,
      keep,
    );
    const item = scene.locator('[data-part="item"]').first();
    await expect(item).toHaveText('Dawn');
    expect(await item.evaluate((node) => node.getAttributeNames().sort())).toEqual([
      'data-part',
      'data-value',
    ]);
    const viewer = scene.locator('#open dialog');
    await expect(viewer).toBeVisible();
    await page.evaluate(() => window.go('hidden'));
    await page.evaluate(() => window.go('visible'));
    await expect(viewer, 'as it was left').toBeVisible();
    expect(await said(page), 'the page does not hear that it was closed').not.toContain(null);
    await page.keyboard.press('Escape');
    await expect(viewer).toBeHidden();
    await page.evaluate(() => window.go('hidden'));
    await page.evaluate(() => window.go('visible'));
    // Whoever has closed it does not meet it again.
    await expect(scene.locator('dialog[open]')).toHaveCount(0);
    expect((await said(page)).at(-1)).toBe(null);
  }),

  'time-picker': only(checkDates),
  'date-picker': only(async ({ page, expect }) => {
    for (const state of ['open={open}', '']) {
      const scene = await mount(
        { page },
        `const [open, setOpen] = useState(false);
         return <DatePicker label="From" defaultValue="2026-03-10" ${state}
           onOpenChange={(next, { reason }) => { said.push(next + ' ' + reason); setOpen(next); }} />;`,
      );
      const panel = scene.getByRole('dialog');
      for (const leave of [
        () => panel.locator('[data-date="2026-03-12"]').first().click(),
        () => page.keyboard.press('Escape'),
        () => page.mouse.click(900, 500),
      ]) {
        await scene.locator('[data-part="calendar-trigger"]').click();
        await expect(panel).toBeVisible();
        await leave();
        await expect(panel).toBeHidden();
      }
      const reasons = ['pick', 'escape', 'outside'];
      expect(await said(page)).toEqual(reasons.flatMap((why) => ['true trigger', 'false ' + why]));
    }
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

    const other = await mount(
      { page },
      `return <div onClick={(event) => { said.push(event.target.tagName); event.preventDefault(); }}>
         <ToastRegion id="messages" />
         <ToastTrigger targetId="messages" message="Edition created" action="View"
           actionHref="#edition" actionTarget="_top" onAction={() => said.push('view')}>Create</ToastTrigger>
       </div>;`,
    );
    await other.getByRole('button', { name: 'Create' }).click();
    const view = other.getByRole('link', { name: 'View' });
    await expect(view).toHaveAttribute('href', '#edition');
    await expect(view).toHaveAttribute('target', '_top');
    await view.click();
    await expect(view).toHaveCount(0);
    expect(await said(page)).toEqual(['BUTTON', 'view', 'A']);
  }),

  card: only(async ({ page, expect }) => {
    const scene = await mount(
      { page },
      `return <>{[1, 3].map((level) => <Card key={level} layout="panel"><CardHeader>
         <CardTitle level={level === 3 ? undefined : level}>Sign in</CardTitle>
         <Description>Use your newsroom account.</Description></CardHeader></Card>)}</>;`,
    );
    await expect(scene.getByRole('heading', { level: 1, name: 'Sign in' })).toBeVisible();
    await expect(scene.getByRole('heading', { level: 3, name: 'Sign in' })).toBeVisible();
    const looks = await scene.locator('[data-part="title"]').evaluateAll((titles) =>
      titles.map((title) => {
        const { font, letterSpacing, margin } = getComputedStyle(title);
        return [font, letterSpacing, margin, title.offsetHeight].join(' ');
      }),
    );
    expect(looks[0], 'an h1 looks like an h3').toBe(looks[1]);
  }),
  timeline: only(async ({ page, expect }) => {
    const scene = await mount(
      { page },
      `return <Timeline><TimelineGroup heading="Today" level={2}><TimelineItem heading="Sent" /></TimelineGroup></Timeline>;`,
    );
    await expect(scene.getByRole('heading', { level: 2, name: 'Today' })).toBeVisible();
  }),
  popover: only(async ({ page, expect }) => {
    const scene = await mount(
      { page },
      `const trigger = (window.child ??= late(<Button>Filters</Button>));
       return <Popover modal triggerAsChild trigger={trigger}>Options</Popover>;`,
      late,
    );
    await expect(scene.getByRole('button')).toHaveCount(1);
    await scene.getByRole('button', { name: 'Filters' }).click();
    await expect(scene.getByRole('dialog', { name: 'Filters' })).toBeVisible();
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
