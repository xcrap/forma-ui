import { only } from '../catalog-browser.mjs';
import { mount } from './react.mjs';

export const fixture = true;
export default {
  kanban: only('React', async ({ page, expect }) => {
    const scene = await mount(
      { page },
      `return <Kanban label="Stories" level={2} lanes={[{ id: 'a', title: 'Ideas' }, { id: 'b', title: 'Writing' }]}
         defaultCards={[{ id: 'one', title: 'First light', lane: 'a' }]} />;`,
    );
    const lane = scene.getByRole('heading', { level: 2, name: 'Writing' });
    await expect(lane).toBeVisible();
    await scene.locator('[data-move="next"]').click();
    await expect(scene.getByRole('status'), 'it knows the name of the lane').toContainText(
      'Writing',
    );
  }),
};
