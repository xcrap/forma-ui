import { Gallery } from 'formafui/react';

// The server has cut these: a wide sky, an upright one and a square.
const prints = [
  { value: 'sunset', width: 1120, height: 747, alt: 'Red clouds over a dark mountain' },
  { value: 'dusk', width: 560, height: 747, alt: 'Pink clouds in a blue sky' },
  { value: 'horizon', width: 1120, height: 560, alt: 'The outline of an island at first light' },
  { value: 'violet', width: 747, height: 747, alt: 'A violet sky after sunset' },
  { value: 'dawn', width: 1120, height: 747, alt: 'A calm sea under a pale sky' },
  { value: 'night', width: 1120, height: 630, alt: 'The channel at night' },
];

export default function Example() {
  return (
    <Gallery
      label="Prints of the year"
      ratio="auto"
      viewer
      items={prints.map(({ value, ...print }) => ({
        ...print,
        value,
        src: '/examples/html/art/' + value + '.webp',
        full: '/examples/html/art/' + value + '.webp',
      }))}
    />
  );
}
