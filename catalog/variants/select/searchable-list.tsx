import { SelectMenu } from '@forma-ui/react';

export default function Example() {
  return (
    <SelectMenu
      label="Publication section"
      name="section"
      placeholder="Choose a section…"
      options={[
        {
          label: 'Field notes',
          value: 'field-notes',
          description: 'Reports from the islands.',
          icon: 'file-text',
          keywords: 'features',
        },
        {
          label: 'Dispatches',
          value: 'dispatches',
          description: 'News from the journal desk.',
          icon: 'globe',
          keywords: 'reports',
        },
        {
          label: 'Culture',
          value: 'culture',
          description: 'Art, people and local traditions.',
          icon: 'image',
          keywords: 'arts',
        },
      ]}
    />
  );
}
