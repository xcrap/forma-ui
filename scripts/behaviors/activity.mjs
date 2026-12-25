import { only } from '../catalog-browser.mjs';
import { mount, said } from './react.mjs';

/*
  An application can keep the page that somebody leaves, with <Activity>. What was open in it must
  not stand between them and the next page, and a dialog is there again when they come back.
*/

const pages = `
  import { Activity } from 'react';
  function pages(first) {
    const [mode, setMode] = useState('visible');
    window.go = (next) => change(() => setMode(next));
    return (
      <>
        <Activity mode={mode}>{first}</Activity>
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
const checkPanel = (body) =>
  only('React', async (tools) => {
    const { page, expect } = tools;
    const scene = await mount({ page }, `return pages(${body});`, pages);
    const trigger = scene.getByRole('button', { name: 'Open' });
    await trigger.click();
    await expect(scene.locator(':popover-open')).toHaveCount(1);
    await leave(tools, scene);
    await comeBack(page);
    await expect(trigger).toBeVisible();
    await expect(scene.locator(':popover-open')).toHaveCount(0);
    await trigger.click();
    await expect(scene.locator(':popover-open'), 'and opens as before').toHaveCount(1);
  });

const items = `items={[{ value: 'a', label: 'A' }, { value: 'b', label: 'B' }]}`;

export default {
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
  }),
  'alert-dialog': checkDialog(
    `<AlertDialog title="Delete" description="For good." confirmLabel="Delete" trigger="Open" onOpenChange={tell('it')} />`,
  ),
  command: checkDialog(
    `<CommandPalette label="Commands" trigger="Open" ${items} onOpenChange={tell('it')} />`,
  ),
  dropdown: checkPanel(`<Dropdown label="Open" ${items} />`),
  popover: checkPanel(`<Popover trigger="Open" label="Story"><button>In</button></Popover>`),
};
