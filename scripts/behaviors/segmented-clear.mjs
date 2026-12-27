import { mount } from './pickers.mjs';
import { mount as mountReact, said } from './react.mjs';

const choices = `[{ value: 'all', label: 'All' }, { value: 'old', label: 'Archived', disabled: true },
  { value: 'recent', label: 'Recent' }]`;

export const fixture = true;
export default {
  async segmented(tools) {
    const { page, mode, expect } = tools;
    await mount(
      tools,
      `<form><fieldset data-fui="segmented" data-clearable><legend>Stories</legend><div data-part="track">
        <span><label><input type="radio" name="age" value="all" checked>All</label></span>
        <span><label><input type="radio" name="age" value="old" disabled>Archived</label></span>
        <span><label><input type="radio" name="age" value="recent">Recent</label></span>
      </div></fieldset></form>`,
      `<form><Forma.Segmented clearable legend="Stories" name="age" defaultValue="all"
          options={${choices}} onValueChange={(next) => (window.said ??= []).push(next)} /></form>`,
    );
    const group = page.getByRole('group', { name: 'Stories' });
    const button = (name) => group.getByRole('button', { name });
    const all = button('All');
    const recent = button('Recent');
    const pressed = group.getByRole('button', { pressed: true });
    const submitted = () => group.evaluate((set) => new FormData(set.form).get('age'));

    await expect(pressed).toHaveAccessibleName('All');
    await expect(button('Archived')).toBeDisabled();
    await expect(group.getByRole('radio')).toHaveCount(0);
    const track = group.locator('[data-part="track"]');
    const { width, height } = await track.boundingBox();
    await track.click({ position: { x: 1, y: height / 2 } });
    await expect(pressed).toHaveCount(0);
    expect(await submitted()).toBe(null);
    await all.press('ArrowRight');
    await expect(recent).toBeFocused();
    await expect(group.locator('button[tabindex="0"]')).toHaveCount(1);
    await expect(pressed, 'arrows only move focus').toHaveCount(0);
    await recent.press('Space');
    expect(await submitted()).toBe('recent');
    await recent.press('Enter');
    await expect(pressed).toHaveCount(0);
    await track.click({ position: { x: width - 1, y: height / 2 } });
    await expect(pressed).toHaveAccessibleName('Recent');
    await group.evaluate((set) => set.form.reset());
    await expect(pressed).toHaveAccessibleName('All');
    expect(await submitted()).toBe('all');
    if (mode === 'HTML') {
      await group.evaluate((set) =>
        set.addEventListener('fui:before-segment-change', (event) => event.preventDefault()),
      );
      await all.click();
      await expect(pressed).toHaveAccessibleName('All');
      return;
    }
    expect(await said(page)).toEqual(['', 'recent', '', 'recent']);

    // Controlled changes can be refused, including the empty choice.
    await mountReact(
      tools,
      `const [value, setValue] = useState('');
       const [locked, lock] = useState(false);
       window.lock = (next) => change(() => lock(next));
       const [disabled, disable] = useState(false);
       window.disable = () => change(() => disable(true));
       return <form><Segmented clearable dir="rtl" legend="Stories" name="age" disabled={disabled} options={${choices}}
        value={value} onValueChange={(next) => { said.push(next); if (!locked) setValue(next); }} /></form>;`,
    );
    await all.press('ArrowLeft');
    await expect(recent).toBeFocused();
    await recent.press('Home');
    await expect(all).toBeFocused();
    await all.press('End');
    await expect(recent).toBeFocused();
    await recent.click();
    await expect(pressed).toHaveAccessibleName('Recent');
    await page.evaluate(() => window.lock(true));
    await recent.press('Space');
    await all.click();
    await expect(pressed).toHaveAccessibleName('Recent');
    expect(await submitted()).toBe('recent');
    await page.evaluate(() => window.lock(false));
    await recent.click();
    await expect(pressed).toHaveCount(0);
    expect(await submitted()).toBe(null);
    expect(await said(page)).toEqual(['recent', '', 'all', '']);
    await page.evaluate(() => window.disable());
    await expect(all).toBeDisabled();
    await expect(recent).toBeDisabled();
  },
};
