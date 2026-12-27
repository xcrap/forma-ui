import { FileUpload } from 'formafui/react';

export default function Example() {
  return (
    <FileUpload
      id="media-files"
      label="Attachments"
      name="media"
      layout="grid"
      fit="cover"
      multiple
      sortable
      accept="image/*,video/*"
      orderName="order"
      firstLabel="Cover"
      makeFirstLabel="Make cover"
      dropLabel="Add media"
      items={[
        { value: 'horizon', name: 'First light', src: '/examples/html/art/horizon.webp' },
        {
          value: 'crossing',
          name: 'Crossing.webm',
          kind: 'video',
          src: '/examples/html/art/sunset.webp',
          duration: 6,
        },
        { value: 'dusk', name: 'Dusk', src: '/examples/html/art/dusk.webp' },
      ]}
    />
  );
}
