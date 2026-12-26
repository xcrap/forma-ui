import { Gallery } from 'formafui/react';

export default function Example() {
  return (
    <Gallery
      label="Photographs from the ferry"
      columns={3}
      loading={2}
      loadingLines={2}
      items={[
        {
          value: 'sunset',
          src: '/examples/html/art/sunset.webp',
          width: 1120,
          height: 747,
          title: 'Sunset on Pico',
          description: 'From the ferry to Horta',
        },
      ]}
    />
  );
}
