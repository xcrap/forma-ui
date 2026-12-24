import { FileUpload } from '@forma-ui/react';

export default function Example() {
  return (
    <FileUpload
      id="image-previews-files"
      label="Contact sheet"
      name="photos"
      multiple
      previewImages
      accept="image/jpeg,image/png,image/webp"
      dropLabel="Add photographs"
      hint="JPEG, PNG or WebP"
    />
  );
}
