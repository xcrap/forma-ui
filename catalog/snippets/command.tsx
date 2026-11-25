import { CommandPalette } from '@forma-ui/react';

export default function Example() {
  return (
    <CommandPalette
      label="Find a component"
      trigger="Find a component"
      shortcut="/"
      items={[
        {
          value: 'chart',
          label: 'Read chart documentation',
          href: '/#/chart',
          keywords: 'report data',
        },
        {
          value: 'editor',
          label: 'Open rich text editor',
          href: '/#/editor',
          keywords: 'write copy',
        },
        {
          value: 'kanban',
          label: 'Explore the editorial board',
          href: '/#/kanban',
          keywords: 'kanban tasks',
        },
      ]}
    />
  );
}
