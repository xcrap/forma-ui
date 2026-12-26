import { Badge, Gallery } from 'formafui/react';

const photos = [
  { value: 'sunset', title: 'Sunset on Pico', line: 'From the ferry to Horta' },
  { value: 'dawn', title: 'The sea at first light', line: 'Lajes, half past six' },
  { value: 'violet', title: 'After the last boat', line: 'Madalena, blue hour' },
  { value: 'horizon', title: 'Two islands away', line: 'São Jorge on the left' },
  { value: 'night', title: 'Night over the channel', line: 'Eight minutes, no wind' },
  { value: 'dusk', title: 'Dusk over Flores', line: 'From the lighthouse road' },
];

export default function Example() {
  return (
    <Gallery
      label="Evenings on the channel"
      viewer
      download
      columns={3}
      items={photos.map(({ value, title, line }, index) => ({
        value,
        src: '/examples/html/art/' + value + '.webp',
        full: '/examples/html/art/' + value + '.webp',
        width: 1120,
        height: 747,
        title,
        description: line,
        over: index === 0 && <Badge>Cover</Badge>,
      }))}
    />
  );
}
