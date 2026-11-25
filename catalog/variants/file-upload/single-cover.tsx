import { FileUpload } from '@forma-ui/react';

export default function Example() {
  return (
    <FileUpload
      label="Cover image"
      name="cover"
      accept="image/jpeg,image/webp"
      dropLabel="Choose a cover or drag it here"
      hint="One JPEG or WebP image"
    />
  );
}
