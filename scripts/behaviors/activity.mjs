import { only } from '../catalog-browser.mjs';
import { mount, said } from './react.mjs';

/*
  An application can keep the page that somebody leaves, with <Activity>. What was open in it must
  not stand between them and the next page, and a dialog is there again when they come back.
*/

const pages = `
  import { Activity, Suspense, use } from 'react';
  const hide = (hidden, first) => <Activity mode={hidden ? 'hidden' : 'visible'}>{first}</Activity>;
  function pages(first) {
    const [mode, setMode] = useState('visible');
    window.go = (next) => change(() => setMode(next));
    return (
      <>
        {hide(mode === 'hidden', first)}
        <button type="button" onClick={() => said.push('next page')}>Next page</button>
      </>
    );
  }
  const tell = (name) => (open, { reason }) => said.push([name, open, reason].filter((word) => word !== undefined).join(' '));`;

const leave = async ({ page, expect }, scene) => {
  await page.evaluate(() => window.go('hidden'));
  // Before the press, which would close a panel that has stayed behind.
  const left = scene.locator('dialog[open], :popover-open, [aria-expanded="true"]');
  await expect(left, 'nothing is left open').toHaveCount(0);
  await scene.getByRole('button', { name: 'Next page' }).click();
};
const comeBack = (page) => page.evaluate(() => window.go('visible'));

/** Opened by a person, left open, and closed after coming back. */
const checkDialog = (...bodies) =>
  only('React', async (tools) => {
    const { page, expect } = tools;
    for (const body of bodies) {
      const scene = await mount({ page }, `return pages(${body});`, pages);
      await scene.getByRole('button', { name: 'Open' }).click();
      await expect(scene.locator('dialog[open]')).toHaveCount(1);
      await leave(tools, scene);
      await comeBack(page);
      await expect(scene.locator('dialog:modal'), 'it is there again').toHaveCount(1);
      await expect(scene.locator('dialog:focus-within'), 'with the focus in it').toHaveCount(1);
      await page.keyboard.press('Escape');
      await expect(scene.locator('dialog[open]')).toHaveCount(0);
      // The browser returns it to what was pressed last, and our script to what has opened it.
      await expect(scene.locator('button:focus')).toHaveText(/^(Open|Next page)$/);
      // Nobody hears that it was put away for a while.
      expect(await said(page)).toEqual(['it true trigger', 'next page', 'it false escape']);
    }
  });

/** A panel is over when its page goes. Nobody reads on in a menu. */
const checkPanel = (body, name = 'Open') =>
  only('React', async (tools) => {
    const { page, expect } = tools;
    const scene = await mount({ page }, `return pages(${body});`, pages);
    const trigger = scene.getByRole('button', { name });
    await trigger.click();
    await expect(scene.locator(':popover-open')).toHaveCount(1);
    await expect.poll(() => said(page)).toEqual(['it true trigger']);
    await leave(tools, scene);
    await comeBack(page);
    await expect(trigger).toBeVisible();
    await expect(scene.locator(':popover-open')).toHaveCount(0);
    // A page out of sight does nothing, so it hears of it when it is back.
    await expect.poll(() => said(page)).toEqual(['it true trigger', 'next page', 'it false']);
    await trigger.click();
    await expect(scene.locator(':popover-open'), 'and opens as before').toHaveCount(1);
  });

/** The next page puts the focus where it wants it, which a dialog that is still open prevents. */
async function checkAutoFocus({ page, expect }) {
  const scene = await mount(
    { page },
    `const [next, setNext] = useState(false);
     window.go = () => change(() => setNext(true));
     return (
       <>
         {hide(next, <Dialog title="Story" defaultOpen><button>In</button></Dialog>)}
         {next && <Input aria-label="Next" autoFocus />}
       </>
     );`,
    pages,
  );
  await expect(scene.locator('dialog:modal')).toHaveCount(1);
  await page.evaluate(() => window.go());
  await expect(scene.getByLabel('Next')).toBeFocused();
}

/**
 * A page that waits for something once more is out of sight as well, with <Suspense>. The rest of
 * the application works on, and the dialog comes back as it was.
 */
async function checkWaiting({ page, expect }) {
  const scene = await mount(
    { page },
    `const [gate, setGate] = useState();
     const [open, setOpen] = useState(true);
     window.wait = () => change(() => setGate(new Promise((done) => (window.arrive = done))));
     window.shut = () => change(() => setOpen(false));
     return (
       <>
         <button type="button" onClick={() => said.push('menu')}>Menu</button>
         {wait(gate,
           <Dialog title="Outer" open={open} onOpenChange={tell('outer')}>
             <Dialog title="Inner" defaultOpen onOpenChange={tell('inner')}>
               <button>First</button>
               <Input aria-label="Search" />
             </Dialog>
           </Dialog>,
         )}
       </>
     );`,
    pages +
      `const Gate = ({ gate }) => (gate ? use(gate) : null);
       const wait = (gate, page) => <Suspense fallback="Loading">{page}<Gate gate={gate} /></Suspense>;`,
  );
  const search = scene.getByLabel('Search');
  await search.fill('sea');
  await page.evaluate(() => window.wait());
  await scene.getByRole('button', { name: 'Menu' }).click();
  await page.evaluate(() => window.arrive());
  await expect(scene.locator('dialog:modal')).toHaveCount(2);
  await expect(search, 'with the focus where it was').toBeFocused();
  // On top of the outer one, or this could not be pressed.
  await scene.getByRole('button', { name: 'First' }).click();
  expect(await said(page)).toEqual(['menu']);
  // The application can close one in the meantime.
  await page.keyboard.press('Escape');
  await expect(scene.locator('dialog:modal')).toHaveCount(1);
  await page.evaluate(() => window.wait());
  await page.evaluate(() => window.shut());
  await page.evaluate(() => window.arrive());
  await expect(scene.getByText('Loading')).toHaveCount(0);
  await page.evaluate(() => new Promise((done) => setTimeout(done, 100)));
  await expect(scene.getByText('Outer')).toBeHidden();
  await scene.getByRole('button', { name: 'Menu' }).click();
}

const items = `items={[{ value: 'a', label: 'A' }, { value: 'b', label: 'B' }]}`;

/** What was wrong with a field is still wrong, and the field says so. */
const checkProblems = only('React', async ({ page, expect }) => {
  const scene = await mount(
    { page },
    `return pages(<form>
       <DatePicker label="Day" name="day" format="iso" defaultValue="2026-03-10" />
       <FormField label="Name" required messages={{ required: 'Enter a name.' }}>
         <Input id="name" name="name" defaultValue="Ana" /></FormField></form>);`,
    pages,
  );
  const day = scene.getByRole('textbox', { name: 'Day' });
  const name = scene.locator('#name');
  const errors = scene.locator('[data-part="error"]');
  const isWrong = async (when) => {
    await expect(errors, when).toHaveText([/28/, 'Enter a name.']);
    for (const field of [day, name])
      await expect(field, when).toHaveAttribute('aria-invalid', 'true');
    await expect(name, when).toHaveAccessibleDescription('Enter a name.');
  };
  await day.fill('2026-02-31');
  await name.fill('');
  await name.blur();
  await isWrong('at first');
  await page.evaluate(() => window.go('hidden'));
  await expect(name).toBeHidden();
  await comeBack(page);
  await expect(name).toBeVisible();
  await isWrong('after coming back');
  await day.fill('2026-02-28');
  await name.fill('Rui');
  await name.blur();
  await expect(errors).toHaveCount(0);
  await page.evaluate(() => window.go('hidden'));
  await expect(name).toBeHidden();
  await comeBack(page);
  await expect(name).toBeVisible();
  await page.evaluate(() => new Promise((done) => setTimeout(done, 100)));
  await expect(errors, 'what was put right stays right').toHaveCount(0);
});

export const fixture = true;
export default {
  field: checkProblems,
  dialog: only('React', async (tools) => {
    const { page, expect } = tools;
    await checkDialog(
      `<Dialog title="Story" trigger="Open" onOpenChange={tell('it')}><button>In</button></Dialog>`,
      `<Dialog title="Story" trigger="Open" layout="sheet" onOpenChange={tell('it')}><button>In</button></Dialog>`,
    )(tools);

    // The application keeps the state, and also listens to the event of the browser.
    let scene = await mount(
      { page },
      `const [open, setOpen] = useState(true);
       return pages(
         <Dialog title="Story" open={open} dismissible={false} onClose={() => { said.push('close'); setOpen(false); }}
           onOpenChange={(next) => { said.push(next); setOpen(next); }}><DialogClose>Done</DialogClose></Dialog>,
       );`,
      pages,
    );
    await expect(scene.locator('dialog:modal')).toHaveCount(1);
    await leave(tools, scene);
    await comeBack(page);
    await expect(scene.locator('dialog:modal'), 'its state still says so').toHaveCount(1);
    expect(await said(page)).toEqual(['next page']);

    scene = await mount(
      { page },
      `return pages(<Dialog title="Story" defaultOpen onOpenChange={tell('it')}><button>In</button></Dialog>);`,
      pages,
    );
    await expect(scene.locator('dialog:modal'), 'open from the start').toHaveCount(1);
    await page.keyboard.press('Escape');
    await expect(scene.locator('dialog[open]')).toHaveCount(0);
    await leave(tools, scene);
    await comeBack(page);
    await page.evaluate(() => new Promise((done) => setTimeout(done, 100)));
    await expect(scene.locator('dialog[open]'), 'what was closed stays closed').toHaveCount(0);
    expect(await said(page)).toEqual(['it false escape', 'next page']);

    scene = await mount(
      { page },
      `return pages(
         <Dialog title="Outer" defaultOpen>
           <Dialog title="Inner" defaultOpen><button>In</button></Dialog>
         </Dialog>,
       );`,
      pages,
    );
    const inner = scene.getByRole('button', { name: 'In', exact: true });
    await inner.click();
    await leave(tools, scene);
    await comeBack(page);
    // On top of the outer one, or this could not be pressed.
    await inner.click();
    await checkAutoFocus(tools);
    await checkWaiting(tools);
  }),
  'alert-dialog': checkDialog(
    `<AlertDialog title="Delete" description="For good." confirmLabel="Delete" trigger="Open" onOpenChange={tell('it')} />`,
  ),
  command: checkDialog(
    `<CommandPalette label="Commands" trigger="Open" ${items} onOpenChange={tell('it')} />`,
  ),
  dropdown: checkPanel(`<Dropdown label="Open" ${items} onOpenChange={tell('it')} />`),
  popover: checkPanel(
    `<Popover trigger="Open" label="Story" onOpenChange={tell('it')}><button>In</button></Popover>`,
  ),
  'date-picker': checkPanel(`<DatePicker label="Day" onOpenChange={tell('it')} />`, 'Choose date'),
};
