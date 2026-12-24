import { FileUpload } from '@forma-ui/react';

export default function Example() {
  return (
    <FileUpload
      id="photo-grid-files"
      label="Photographs"
      name="photos"
      layout="grid"
      fit="cover"
      multiple
      previewImages
      sortable
      orderName="order"
      firstLabel="Cover"
      maxFiles={8}
      accept="image/jpeg,image/png,image/webp"
      dropLabel="Add photographs"
      hint="Up to 8. Drag one to the front to make it the cover."
      items={[
        { value: 'horizon', name: 'First light', src: '/examples/html/art/horizon.webp' },
        { value: 'sunset', name: 'Sunset', src: '/examples/html/art/sunset.webp' },
        { value: 'dusk', name: 'Dusk', src: '/examples/html/art/dusk.webp' },
      ]}
    />
  );
}
