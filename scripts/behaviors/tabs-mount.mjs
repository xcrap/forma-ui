import { only } from '../catalog-browser.mjs';
import { mount, said } from './react.mjs';

export const fixture = true;
export default {
  tabs: only('React', async ({ page, expect }) => {
    const scene = await mount(
      { page },
      `const [value, choose] = useState('Drafts');
       const [phone, setPhone] = useState(false);
       const [names, setNames] = useState(['All', 'Drafts', 'Sent']);
       const items = names.map(name => ({
         value: name, label: name, content: <Input aria-label={name} />,
       }));
       window.phone = next => change(() => setPhone(next));
       window.list = next => change(() => setNames(next));
       return <>
         <Tabs id="all" label="Every panel" items={items} />
         <Tabs id="one" label="Current panel" items={items} mount="active" />
         {phone && <Segmented legend="Show" options={items} value={value} onValueChange={choose} />}
         <Tabs id="kept" label="Saved panels" items={items} mount="lazy" activation="manual"
           hideList={phone} value={value} onValueChange={next => { said.push(next); if (next !== 'All') choose(next); }} />
       </>;`,
    );
    await expect(scene.locator('#all input')).toHaveCount(3);

    const one = scene.locator('#one');
    await one.getByRole('textbox').fill('Temporary');
    await one.getByRole('tab', { name: 'Drafts' }).click();
    await expect(one.locator('input')).toHaveCount(1);
    await expect(one.getByRole('textbox', { name: 'Drafts' })).toBeVisible();
    await one.getByRole('tab', { name: 'All' }).click();
    await expect(one.getByRole('textbox')).toHaveValue('');

    const kept = scene.locator('#kept');
    const tab = (name) => kept.getByRole('tab', { name });
    const fields = kept.locator('input');
    await expect(fields).toHaveCount(1);
    await kept.getByRole('textbox', { name: 'Drafts' }).fill('Remember me');
    await tab('Drafts').press('ArrowRight');
    await expect(tab('Sent')).toBeFocused();
    await expect(fields, 'focus alone does not load a panel').toHaveCount(1);
    await page.keyboard.press('Enter');
    await expect(kept.getByRole('tabpanel', { name: 'Sent' })).toBeVisible();
    await expect(fields).toHaveCount(2);
    await tab('All').click();
    await expect(fields, 'a refused change does not count as a visit').toHaveCount(2);

    await page.setViewportSize({ width: 375, height: 700 });
    await page.evaluate(() => window.phone(true));
    await expect(kept.getByRole('tablist')).toHaveCount(0);
    await expect(kept.locator('[role="tablist"]')).toBeHidden();
    await expect(kept.getByRole('region', { name: 'Sent' })).toBeVisible();
    await scene.getByRole('radio', { name: 'Drafts' }).check();
    await expect(kept.getByRole('region', { name: 'Drafts' })).toBeVisible();
    await expect(kept.getByRole('textbox')).toHaveValue('Remember me');
    await page.evaluate(() => window.list(['Drafts', 'Sent', 'All']));
    await page.evaluate(() => window.phone(false));
    await expect(tab('Drafts')).toHaveAttribute('aria-selected', 'true');
    await expect(kept.getByRole('textbox')).toHaveValue('Remember me');
    expect(await said(page), 'only the tabs requested changes').toEqual(['Sent', 'All']);
    await page.evaluate(() => window.list(['Drafts', 'All']));
    await page.evaluate(() => window.list(['Drafts', 'Sent', 'All']));
    await expect(fields, 'a removed item forgets its visit').toHaveCount(1);
  }),
};
