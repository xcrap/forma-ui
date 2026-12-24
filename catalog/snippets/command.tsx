import { CommandPalette, Icon } from '@forma-ui/react';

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
          icon: <Icon name="chart-column" />,
          href: '/components/chart/',
          keywords: 'report data',
        },
        {
          value: 'editor',
          label: 'Open rich text editor',
          icon: <Icon name="pencil" />,
          href: '/components/editor/',
          keywords: 'write copy',
        },
        {
          value: 'kanban',
          label: 'Explore the editorial board',
          icon: <Icon name="columns-2" />,
          href: '/components/kanban/',
          keywords: 'kanban tasks',
        },
      ]}
    />
  );
}
