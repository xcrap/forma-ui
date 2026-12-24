import { SelectMenu } from '@forma-ui/react';

export default function Example() {
  return (
    <SelectMenu
      label="Editor"
      name="editor"
      placeholder="Choose an editor…"
      defaultValue="marta"
      options={[
        {
          value: 'marta',
          label: 'Marta Rocha',
          description: 'Photography',
          image: '/examples/html/art/sunset.webp',
        },
        {
          value: 'joao',
          label: 'João Costa',
          description: 'Culture',
          image: '/examples/html/art/violet.webp',
        },
        {
          value: 'ana',
          label: 'Ana Freitas',
          description: 'On leave until June',
          image: '/examples/html/art/dusk.webp',
          disabled: true,
        },
        // Without a photo the first letter stands in.
        { value: 'rui', label: 'Rui Melo', description: 'Dispatches', image: '' },
      ]}
    />
  );
}
