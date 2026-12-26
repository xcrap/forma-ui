import { ActionBar, Button, Gallery, GalleryCount } from 'formafui/react';

const photos = [
  { value: 'sunset', alt: 'Red clouds over a dark mountain' },
  { value: 'dawn', alt: 'A calm sea under a pale sky' },
  { value: 'violet', alt: 'A violet sky after sunset' },
  { value: 'horizon', alt: 'The outline of an island at first light' },
  { value: 'night', alt: 'The channel at night' },
  { value: 'dusk', alt: 'Pink clouds in a blue sky' },
];

export default function Example() {
  return (
    <Gallery
      label="Photographs for issue 12"
      viewer
      selectable
      selectName="photos"
      defaultSelected={['dawn', 'violet']}
      columns={3}
      items={photos.map(({ value, alt }) => ({
        value,
        alt,
        src: '/examples/html/art/' + value + '.webp',
        full: '/examples/html/art/' + value + '.webp',
        width: 1120,
        height: 747,
      }))}
      selection={
        <ActionBar
          selection
          layout="floating"
          theme="invert"
          aria-label="Selected photographs"
          dismissLabel="Clear selection"
          message={
            <>
              <GalleryCount /> selected
            </>
          }
        >
          <Button variant="ghost">Add to a story</Button>
          <Button variant="ghost">Archive</Button>
        </ActionBar>
      }
    />
  );
}
