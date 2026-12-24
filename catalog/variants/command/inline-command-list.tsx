import { CommandPalette } from '@forma-ui/react';
export default function Example() {
  return (
    <CommandPalette
      inline
      label="Find a publishing tool"
      trigger="Find tools"
      placeholder="Filter publishing tools…"
      items={[
        {
          value: 'write',
          label: 'Story editor',
          description: 'Write and format an article',
          group: 'Editorial',
          href: '/components/editor/',
        },
        {
          value: 'organize',
          label: 'Production board',
          description: 'Move work between stages',
          group: 'Editorial',
          href: '/components/kanban/',
        },
        {
          value: 'report',
          label: 'Readership charts',
          description: 'Explore publication data',
          group: 'Reporting',
          href: '/components/chart/',
        },
      ]}
    />
  );
}
