import { SelectMenu } from '@forma-ui/react';

export default function Example() {
  return (
    <SelectMenu
      label="Assigned reviewer"
      name="reviewer"
      placeholder="Choose a reviewer…"
      clearable
      defaultValue="ana"
      options={[
        {
          label: 'Ana Freitas',
          value: 'ana',
          description: 'Senior editor',
          icon: 'user',
          keywords: 'editing',
        },
        {
          label: 'João Costa',
          value: 'joao',
          description: 'Features editor',
          icon: 'pencil',
          keywords: 'editing',
        },
        {
          label: 'Marta Rocha',
          value: 'marta',
          description: 'Photo editor',
          icon: 'image',
          keywords: 'photography',
        },
      ]}
    />
  );
}
