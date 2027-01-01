import { only } from '../catalog-browser.mjs';
import { mount, said } from './react.mjs';

/*
  What a page changes after its components have started: the language, an id, a default, a handler
  or the words. React writes that into its own elements, and the parts that a script has made have to
  follow. Nobody loses what they have typed or chosen by it.
*/

const items = `const items = ['a', 'b', 'c'].map((value) => ({ value, label: value.toUpperCase() }));`;

/** Every word of the library with a mark, in a page that turns from English to Portuguese. */
const languages = `
  import { useEffect } from 'react';
  import { english } from 'formafui/words';
  ${items}
  const marked = (words) => typeof words === 'string' ? '¶' + words
    : Object.fromEntries(Object.entries(words).map(([name, value]) => [name, marked(value)]));
  const portuguese = marked(english);
  function speaks(page) {
    const [lang, setLang] = useState('en');
    window.speak = (next) => change(() => setLang(next));
    useEffect(() => { document.documentElement.lang = lang; }, [lang]);
    return <Forma.Words lang={lang} words={lang === 'pt' ? portuguese : undefined}>{page}</Forma.Words>;
  }`;

/**
 * `says` finds what a script has made in Portuguese. `fill` does what a person does before the page
 * changes, `kept` reads what has to stay of that, and `look` opens what the change has closed.
 */
const checkLanguage = (body, says, { fill, kept, look } = {}) =>
  async function (tools) {
    const { page, expect } = tools;
    const scene = await mount({ page }, `return speaks(${body});`, languages);
    await fill?.({ ...tools, scene });
    const before = kept && (await kept(scene));
    await expect(scene.locator(says.replaceAll('¶', '')).first()).toBeAttached();
    const speak = async (language, words) => {
      await page.evaluate((next) => window.speak(next), language);
      // The parts are made again one render later, which closes a list that is open.
      await expect
        .poll(async () => {
          await look?.(scene);
          return scene.locator(words).count();
        })
        .toBeGreaterThan(0);
    };
    await speak('pt', says);
    if (kept) expect(await kept(scene), 'what somebody has entered stays').toEqual(before);
    await speak('en', says.replaceAll('¶', ''));
    await expect(scene.locator(says)).toHaveCount(0);
  };
const value = (selector) => ({
  fill: ({ scene }) => scene.locator(selector).first().fill('2026-03-12'),
  kept: (scene) => scene.locator(selector).first().inputValue(),
});

/** What React and the scripts write while a page renders the same thing again. */
const checkQuiet =
  (body, before = '') =>
  async ({ page, expect }) => {
    const scene = await mount(
      { page },
      `const [, again] = useState(0);
       window.again = () => change(() => again((count) => count + 1));
       return ${body};`,
      before,
    );
    await expect(scene.locator('[data-mounted]').first()).toBeAttached();
    const written = await page.evaluate(async () => {
      const frame = () => new Promise((done) => requestAnimationFrame(() => setTimeout(done)));
      await frame();
      const written = [];
      // React itself writes the name of an input anew every time.
      const note = ({ target, attributeName }) =>
        attributeName === 'name' ||
        written.push([target.dataset?.part ?? target.nodeName, attributeName].join(' '));
      new MutationObserver((changes) => changes.forEach(note)).observe(
        document.querySelector('#scene'),
        { attributes: true, characterData: true, childList: true, subtree: true },
      );
      for (let count = 0; count < 3; count++) {
        window.again();
        await frame();
      }
      return written;
    });
    expect(written, 'nothing is written again').toEqual([]);
  };

/** An application that hands the answer of its action back as the new default. */
const checkDefault = (field, choose) => async (tools) => {
  const { page, expect } = tools;
  const scene = await mount(
    { page },
    `const [answer, send] = useActionState(async (_, form) => form.getAll('f'), ['a']);
     const [, again] = useState(0);
     window.again = () => change(() => again((count) => count + 1));
     return <form action={send}>${field}<button type="submit">Send</button><button type="reset">Back</button><output>{answer.join()}</output></form>;`,
    `import { useActionState } from 'react';
     ${items}
     const list = items.map(({ value, label }) => <option key={value} value={value}>{label}</option>);`,
  );
  const chosen = () =>
    scene.locator('form').evaluate((form) => new FormData(form).getAll('f').join());
  await choose({ ...tools, scene });
  const last = await chosen();
  expect(last).toContain('b');
  await scene.getByRole('button', { name: 'Send' }).click();
  await expect(scene.locator('output')).toHaveText(last);
  await expect.poll(chosen, 'React takes the form back to the new default').toBe(last);
  await scene.locator('select').evaluate((select) => {
    for (const option of select.options) option.selected = option.value === 'c';
    select.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await page.evaluate(() => window.again());
  expect(await chosen(), 'only a reset goes there').toBe('c');
  await scene.getByRole('button', { name: 'Back' }).click();
  await expect.poll(chosen).toBe(last);
};
const pickB = ({ scene }) =>
  scene.locator('select').evaluate((select) => {
    for (const option of select.options) option.selected = ['b', 'c'].includes(option.value);
    if (!select.multiple) select.value = 'b';
    select.dispatchEvent(new Event('change', { bubbles: true }));
  });

/** Several checks for one component, one after the other. */
const all = (...checks) =>
  only('React', async (tools) => {
    for (const check of checks) await check(tools);
  });

export const fixture = true;
export default {
  select: all(
    checkLanguage(
      `<SelectMenu label="City" options={items} search="always" clearable />`,
      '[placeholder^="¶Search"]',
      {
        async fill({ scene }) {
          await scene.locator('[data-part="trigger"]').click();
          await scene.getByRole('option', { name: 'B' }).click();
        },
        kept: (scene) => scene.locator('select').inputValue(),
      },
    ),
    checkQuiet(`<SelectMenu label="City" options={items} clearable search="always" />`, items),
    checkQuiet(
      `<SelectMenu label="City" options={items} multiple defaultValue={['a', 'b']} />`,
      items,
    ),
    checkDefault(
      `<SelectMenu label="City" name="f" options={items} defaultValue={answer[0]} />`,
      pickB,
    ),
    checkDefault(
      `<SelectMenu label="City" name="f" options={items} multiple defaultValue={answer} />`,
      pickB,
    ),
    checkDefault(
      `<Select aria-label="City" name="f" defaultValue={answer[0]}>{list}</Select>`,
      pickB,
    ),
    async ({ page, expect }) => {
      const scene = await mount(
        { page },
        `const [own, setOwn] = useState({ id: 'first', emptyLabel: 'None' });
         window.set = (next) => change(() => setOwn(next));
         return <SelectMenu label="City" options={items} search="always" {...own} />;`,
        items,
      );
      await page.evaluate(() => window.set({ id: 'second', emptyLabel: 'No such city' }));
      await scene.getByText('City', { exact: true }).click();
      // A press on the label opens the list, if it still finds the button.
      await scene.getByRole('combobox', { name: /Search/ }).fill('zz');
      await expect(scene.getByText('No such city')).toBeVisible();
    },
    // A name of its own wins over the label, as on a native control, from the start and later.
    async ({ page, expect }) => {
      const scene = await mount(
        { page },
        `const [own, setOwn] = useState({});
         window.set = (next) => change(() => setOwn(next));
         return <><span id="far">Harbor</span><SelectMenu label="City" options={items} search="always" {...own} /></>;`,
        items,
      );
      const trigger = scene.locator('[data-part="trigger"]');
      const named = async (name) => {
        await expect(trigger).toHaveAccessibleName(name + ' Choose an option…');
        await trigger.click();
        await expect(scene.getByRole('dialog', { name, exact: true })).toBeVisible();
        await page.keyboard.press('Escape');
        await expect(scene.getByRole('dialog')).toHaveCount(0);
      };
      await named('City');
      await page.evaluate(() => window.set({ 'aria-label': 'City of birth' }));
      await named('City of birth');
      await page.evaluate(() => window.set({ 'aria-labelledby': 'far' }));
      await named('Harbor');
      await page.evaluate(() => window.set({}));
      await named('City');
      // The label is still the one to press.
      await scene.getByText('City', { exact: true }).click();
      await expect(scene.getByRole('combobox', { name: 'Search City' })).toBeVisible();
    },
  ),
  carousel: all(async ({ page, expect }) => {
    const scene = await mount(
      { page },
      `const [index, setIndex] = useState(0);
         window.set = (next) => change(() => setIndex(next));
         const slides = ['a', 'b', 'c', 'd'].map((id) => ({ id, content: <div style={{ height: 80 }}>{id}</div> }));
         return <><output>{index}</output><Carousel label="Days" slides={slides} index={index} onIndexChange={(next) => { said.push(next); if (window.late !== undefined) setTimeout(() => setIndex(next), window.late); }} /></>;`,
    );
    const track = scene.locator('[data-part="track"]');
    const shows = scene.locator('[data-part="position"]');
    const rests = (slide, when) =>
      expect
        .poll(
          () =>
            track.evaluate((node) => {
              const left = node.getBoundingClientRect().left;
              const lefts = [...node.children].map((one) => one.getBoundingClientRect().left);
              return lefts.findIndex((other) => Math.abs(other - left) < 2);
            }),
          when,
        )
        .toBe(slide);
    await expect(scene.locator('[data-ready]')).toBeAttached();
    const next = scene.getByRole('button', { name: 'Next slide' });
    await next.click();
    await expect.poll(() => said(page), 'the page is asked').toEqual([1]);
    await rests(0, 'a press is taken back');
    await expect(shows).toHaveText('1 / 4');
    // A mouse holds the slides. They stay with it, and go back when it lets go.
    await track.hover();
    await expect(track).toHaveAttribute('data-draggable', '');
    const box = await track.boundingBox();
    const [x, y] = [box.x + box.width - 20, box.y + box.height / 2];
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x - box.width * 0.7, y, { steps: 12 });
    await expect(shows).toHaveText('2 / 4');
    const held = () => track.evaluate((node) => node.scrollLeft);
    const before = await held();
    await page.evaluate(() => new Promise((done) => setTimeout(done, 400)));
    expect(await held(), 'nothing pulls at them').toBe(before);
    await page.mouse.up();
    await rests(0, 'and so is a drag');
    await expect(shows).toHaveText('1 / 4');
    // With a page that agrees nothing goes back, and the page can still choose.
    await page.evaluate(() => (window.late = 0));
    await next.click();
    await rests(1, 'the page agrees');
    await expect(scene.locator('output')).toHaveText('1');
    await page.evaluate(() => window.set(3));
    await rests(3, 'the page chooses');
    await page.evaluate(() => new Promise((done) => setTimeout(done, 300)));
    await rests(3);
    await expect(shows).toHaveText('4 / 4');
    // One that answers late hears each slide once, or two quick presses would go on for ever.
    await page.evaluate(() => window.set(0));
    await rests(0, 'and the first again');
    await page.evaluate(async () => {
      window.late = 60;
      window.said.length = 0;
      const next = document.querySelector('#scene [data-step="next"]');
      next.click();
      await new Promise((done) => setTimeout(done, 30));
      next.click();
      await new Promise((done) => setTimeout(done, 1000));
    });
    expect(await said(page)).toEqual([1, 2]);
    await rests(2, 'after two presses');
  }),
  tooltip: all(async ({ page, expect }) => {
    // An input has no delay of the browser, a button has.
    const scene = await mount(
      { page },
      `const [openDelay, setDelay] = useState(20_000);
       window.set = (next) => change(() => setDelay(next));
       return (
         <>
           <Tooltip content="By script" openDelay={openDelay}><input aria-label="A" /></Tooltip>
           <Tooltip content="By the browser" openDelay={openDelay}><Button>B</Button></Tooltip>
         </>
       );`,
    );
    await expect(scene.locator('[data-mounted]')).toHaveCount(2);
    await page.evaluate(() => window.set(0));
    const button = scene.getByRole('button');
    await scene.getByLabel('A').hover();
    await expect(scene.getByText('By script')).toBeVisible();
    await button.hover();
    await expect(scene.getByText('By the browser')).toBeVisible();
    await page.evaluate(() => window.set(undefined));
    // Warm ones have no wait at all.
    await page.mouse.move(0, 0);
    if (await button.evaluate((node) => 'interestDelayStart' in node.style))
      await expect(button).toHaveCSS('interest-delay-start', '0.4s');
  }),
  popover: all(async ({ page, expect }) => {
    // Only a sheet can be pushed down with a finger. The script asks for it when it starts.
    const scene = await mount(
      { page },
      `const [narrow, setNarrow] = useState();
       window.set = (next) => change(() => setNarrow(next));
       return <Popover trigger="More" label="More" narrow={narrow} open onOpenChange={(open) => said.push(open)}>x</Popover>;`,
    );
    const panel = scene.locator('[data-part="surface"]');
    await expect(panel).toBeVisible();
    await page.evaluate(() => {
      Object.defineProperty(navigator, 'maxTouchPoints', { value: 1, configurable: true });
      window.heard = 0;
      const own = EventTarget.prototype.addEventListener;
      EventTarget.prototype.addEventListener = function (type, ...rest) {
        if (/^(touch|pointer)/.test(type) && this.dataset?.part === 'surface') window.heard++;
        return own.call(this, type, ...rest);
      };
      window.set('sheet');
    });
    await expect.poll(() => page.evaluate(() => window.heard)).toBeGreaterThan(2);
    await expect(panel).toBeVisible();
    expect(await said(page)).toEqual([]);
  }),
  autocomplete: all(
    checkLanguage(
      `<Autocomplete label="City" suggestions={['Porto']} onCreate={() => {}} />`,
      '[role="option"]:has-text("¶Add")',
      {
        fill: ({ scene }) => scene.locator('input').fill('Faro'),
        kept: (scene) => scene.locator('input').inputValue(),
        look: (scene) => scene.locator('input').press('ArrowDown'),
      },
    ),
    async ({ page, expect }) => {
      const scene = await mount(
        { page },
        `const [id, setId] = useState('first');
         window.set = (next) => change(() => setId(next));
         return <Autocomplete label="City" id={id} suggestions={['Porto']} />;`,
      );
      await page.evaluate(() => window.set('second'));
      const input = scene.locator('#second');
      await expect(input).toHaveAttribute('role', 'combobox');
      await expect(input, 'the list of the browser stays away').not.toHaveAttribute('list');
      await input.fill('po');
      await expect(scene.getByRole('option', { name: 'Porto' })).toBeVisible();
    },
  ),
  'date-picker': all(
    checkLanguage(`<DatePicker label="Day" />`, '[aria-label^="¶Choose"]', value('input')),
    // The days are drawn before the panel is on the page, and only once.
    async ({ page, expect }) => {
      await page.evaluate(() => {
        window.drawn = 0;
        new MutationObserver((changes) => {
          for (const { target } of changes)
            if (target.matches('[data-part="days"]')) window.drawn++;
        }).observe(document.documentElement, { childList: true, subtree: true });
      });
      const scene = await mount({ page }, `return <DatePicker label="Day" />;`);
      await expect(scene.locator('[data-date]').first()).toBeAttached();
      await page.evaluate(() => new Promise((done) => setTimeout(done, 100)));
      expect(await page.evaluate(() => window.drawn)).toBe(0);
    },
  ),
  calendar: all(
    checkLanguage(`<Calendar label="Day" />`, '[aria-label^="¶Previous"]', {
      fill: ({ scene }) => scene.locator('[data-date]:not([data-outside])').nth(9).click(),
      kept: (scene) => scene.locator('input').inputValue(),
    }),
    async ({ page, expect }) => {
      const scene = await mount(
        { page },
        `const [size, setSize] = useState();
         window.set = (next) => change(() => setSize(next));
         return <Calendar label="Day" defaultValue="2026-02-10" size={size} />;`,
      );
      const title = scene.locator('[data-part="month-title"]');
      await scene.getByRole('button', { name: 'Previous month' }).click();
      await expect(title).toHaveText('January 2026');
      await page.evaluate(() => window.set('sm'));
      await expect(title, 'the same month, in short').toHaveText('Jan 2026');
      await page.evaluate(() => window.set(undefined));
      await expect(title).toHaveText('January 2026');
    },
  ),
  'time-picker': all(checkLanguage(`<TimePicker label="Hour" />`, '[aria-label^="¶Choose"]')),
  'datetime-picker': all(checkLanguage(`<DatetimePicker label="At" />`, '[aria-label^="¶Choose"]')),
  'color-picker': all(checkLanguage(`<ColorPicker label="Ink" />`, '[aria-label="¶Mix color"]')),
  'phone-input': all(
    checkLanguage(
      `<PhoneInput label="Phone" defaultCountry="PT" />`,
      '[aria-label="¶Calling code"]',
      {
        fill: ({ scene }) => scene.locator('[type="tel"]').fill('912345678'),
        kept: (scene) => scene.locator('[type="tel"]').inputValue(),
      },
    ),
  ),
  pillbox: all(
    checkLanguage(`<Pillbox label="Desks" options={items} />`, '[placeholder="¶Filter options"]', {
      async fill({ page, scene }) {
        await scene.locator('summary').click();
        await scene.getByLabel('B', { exact: true }).check();
        await page.keyboard.press('Escape');
      },
      kept: (scene) => scene.locator('[data-part="pills"]').innerText(),
    }),
    async ({ page, expect }) => {
      const scene = await mount(
        { page },
        `const [words, setWords] = useState({ searchLabel: 'Find', emptyLabel: 'None' });
         window.set = (next) => change(() => setWords(next));
         return <Pillbox label="Desks" options={items} {...words} />;`,
        items,
      );
      await scene.locator('summary').click();
      await page.evaluate(() =>
        window.set({ searchLabel: 'Find a desk', emptyLabel: 'No such desk' }),
      );
      await scene.getByRole('searchbox', { name: 'Find a desk' }).fill('zz');
      await expect(scene.getByText('No such desk')).toBeVisible();
    },
  ),
  signature: all(
    checkLanguage(`<Signature label="Sign" />`, '[data-part="turn"]:text-is("¶Type instead")'),
    checkLanguage(
      `<Signature label="Sign" defaultValue="Ana" />`,
      '[data-part="clear"]:text-is("¶Clear")',
      { kept: (scene) => scene.locator('[data-part="draft"]').inputValue() },
    ),
    checkQuiet(`<Signature label="Sign" defaultValue="Ana" />`),
  ),
  'tags-input': all(
    checkLanguage(
      `<TagsInput label="Cities" suggestions={['Porto']} limit={4} clearable defaultValue={['Lagos']} />`,
      '[data-part="remove"][aria-label="¶Remove Lagos"]',
      {
        fill: async ({ scene }) => {
          await scene.locator('[data-part="draft"]').fill('Faro');
          await scene.locator('[data-part="draft"]').press('Enter');
        },
        kept: (scene) => scene.locator('[data-part="pill-text"]').allInnerTexts(),
      },
    ),
    checkQuiet(
      `<TagsInput label="Cities" suggestions={['Porto']} limit={4} clearable defaultValue={['Lagos']} />`,
    ),
    async ({ page, expect }) => {
      const scene = await mount(
        { page },
        `const [own, setOwn] = useState({ id: 'first' });
         window.set = (next) => change(() => setOwn(next));
         return <TagsInput label="Cities" defaultValue={['Lagos']} {...own} />;`,
      );
      await scene.locator('[data-part="draft"]').fill('Faro');
      await scene.locator('[data-part="draft"]').press('Enter');
      await page.evaluate(() =>
        window.set({ id: 'second', suggestions: [{ value: 'OPO', label: 'Porto' }], limit: 3 }),
      );
      await expect(scene.locator('[data-part="selection-count"]')).toHaveText('2 of 3');
      await scene.getByText('Cities', { exact: true }).click();
      const draft = scene.locator('[data-part="draft"]');
      await expect(draft).toBeFocused();
      await draft.fill('por');
      await scene.getByRole('option', { name: 'Porto' }).click();
      const pills = scene.locator('[data-part="pill-text"]');
      await expect(pills, 'a pill has the name of its value').toHaveText([
        'Lagos',
        'Faro',
        'Porto',
      ]);
      await expect(scene.locator('#second')).toHaveValue('Lagos, Faro, OPO');
    },
  ),
  table: all(
    checkLanguage(
      `<TableFrame><Table sortable><thead><tr><th><button type="button">Name</button></th></tr></thead>
         <tbody>{['b', 'a'].map((name) => <tr key={name}><td>{name}</td></tr>)}</tbody></Table></TableFrame>`,
      '[aria-description="¶Sortable"]',
      {
        fill: ({ scene }) => scene.getByRole('button', { name: 'Name' }).click(),
        kept: (scene) => scene.locator('td').allInnerTexts(),
      },
    ),
    // A row can hold another table, with rows of its own.
    async ({ page, expect }) => {
      const scene = await mount(
        { page },
        `const [selected, setSelected] = useState(['x']);
         const [inner, setInner] = useState(['y']);
         const [refs] = useState(() => []);
         const [keep] = useState(() => (frame) => { refs.push(frame); });
         window.refs = refs;
         const table = (names, rest) => (
           <Table selectable><tbody>{names.map((name) => <tr key={name}><td><Checkbox value={name} aria-label={name} /></td><td>{name}</td></tr>)}{rest}</tbody></Table>
         );
         return (
           <TableFrame ref={keep} selected={selected} onSelectedChange={(next) => { said.push(['outer', ...next].join(' ')); setSelected(next); }}>
             {table(['x'], (
               <TableDetail open>
                 <td colSpan={2}>
                   <TableFrame selected={inner} onSelectedChange={(next) => { said.push(['inner', ...next].join(' ')); setInner(next); }}>
                     {table(['y', 'z'])}
                   </TableFrame>
                 </td>
               </TableDetail>
             ))}
           </TableFrame>
         );`,
      );
      await expect(scene.getByLabel('x')).toBeChecked();
      await expect(scene.getByLabel('y')).toBeChecked();
      await scene.getByLabel('z').click();
      await expect(scene.getByLabel('z')).toBeChecked();
      await scene.getByLabel('x').click();
      await expect(scene.getByLabel('x')).not.toBeChecked();
      await expect(scene.getByLabel('y')).toBeChecked();
      expect(await said(page), 'each hears of its own rows').toEqual(['inner y z', 'outer']);
      // In StrictMode it comes, goes and comes again. A render brings nothing new.
      expect(await page.evaluate(() => window.refs.filter(Boolean).length)).toBeLessThan(3);
    },
  ),
  'file-picker': all(checkLanguage(`<FilePicker label="Cover" />`, ':text("¶No file chosen")')),
  field: all(
    checkQuiet(
      `<FormField label="Title" showCount><Input maxLength={9} defaultValue="Sea" /></FormField>`,
    ),
  ),
  button: only('React', async ({ page, expect }) => {
    const scene = await mount(
      { page },
      `const [text, setText] = useState();
       window.bring = () => change(() => setText('https://example.com'));
       return <Button copy={text}>Copy link</Button>;`,
    );
    const button = scene.getByRole('button');
    await button.focus();
    await page.evaluate(() => window.bring());
    await expect(button, 'it is the same button').toBeFocused();
  }),
  compare: only('React', async ({ page, expect }) => {
    const scene = await mount(
      { page },
      `const [first, setFirst] = useState(50);
       window.set = (next) => change(() => setFirst(next));
       return <Compare before="a" after="b" defaultPosition={first} />;`,
    );
    const range = scene.locator('input');
    await range.press('ArrowRight');
    await page.evaluate(() => window.set(20));
    const position = await range.inputValue();
    await expect(scene.locator('[data-part="frame"]'), 'the line is at its handle').toHaveAttribute(
      'style',
      new RegExp(`--fui-compare-position: ${position}%`),
    );
  }),
  resizable: only('React', async ({ page, expect }) => {
    const scene = await mount(
      { page },
      `const [first, setFirst] = useState(40);
       window.set = (next) => change(() => setFirst(next));
       return <Resizable panels={[{ label: 'A', content: 'a', defaultSize: first }, { label: 'B', content: 'b' }]} />;`,
    );
    const line = scene.getByRole('separator');
    await expect(line).toHaveAttribute('aria-valuenow', '40');
    await line.press('ArrowRight');
    const shown = await line.getAttribute('aria-valuenow');
    await page.evaluate(() => window.set(80));
    await expect(line).toHaveAttribute('aria-valuenow', shown);
    await expect(scene.locator('[data-part="panel"]').first()).toHaveAttribute(
      'style',
      `--fui-panel-size: ${shown};`,
    );
  }),
  // A server draws the pages of everybody. The words of one are not for the next.
  dialog: only('React', async ({ page, expect }) => {
    await mount(
      { page },
      `return null;`,
      `import { renderToString } from 'react-dom/server.browser';
       const draw = (words) => renderToString(
         <Forma.Words lang="en" words={words}><Forma.Dialog title="Story" defaultOpen>x</Forma.Dialog></Forma.Words>,
       ).match(/aria-label="(.*?)"/)[1];
       window.pages = [draw({ dialog: { closeLabel: 'Shut' } }), draw()];`,
    );
    expect(await page.evaluate(() => window.pages)).toEqual(['Shut', 'Close dialog']);
  }),
};
