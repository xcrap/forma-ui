import { Gallery } from 'formafui/react';

export default function Example() {
  return (
    <Gallery
      label="A day on the water"
      columns={3}
      viewer
      download
      items={[
        {
          value: 'dawn',
          title: 'The sea at first light',
          src: '/examples/html/art/dawn.webp',
          full: '/examples/html/art/dawn.webp',
          width: 1120,
          height: 747,
        },
        {
          value: 'crossing',
          kind: 'video',
          title: 'Crossing the channel',
          src: '/examples/html/art/sunset.webp',
          full: '/examples/html/art/crossing.webm',
          fullWidth: 864,
          fullHeight: 576,
          duration: 6,
          tracks: [{ src: '/examples/html/art/crossing.vtt', srcLang: 'en', label: 'English' }],
          width: 1120,
          height: 747,
        },
        {
          value: 'night',
          title: 'Night over the channel',
          src: '/examples/html/art/night.webp',
          full: '/examples/html/art/night.webp',
          width: 1120,
          height: 747,
        },
      ]}
    />
  );
}
