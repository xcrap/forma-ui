import { FileUpload } from '@forma-ui/react';

export default function Example() {
  return (
    <FileUpload
      id="photo-grid"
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
        { value: 'harbour', name: 'Harbor', src: '/examples/html/art/harbour.webp' },
        { value: 'vineyard', name: 'Vineyards', src: '/examples/html/art/vineyard.webp' },
        { value: 'flores', name: 'Flores', src: '/examples/html/art/flores.webp' },
      ]}
    />
  );
}
