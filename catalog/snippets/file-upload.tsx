import { FileUpload } from '@forma-ui/react';

export default function Example() {
  return (
    <FileUpload
      label="Story images"
      name="images"
      hint="JPEG, PNG or WebP"
      accept="image/jpeg,image/png,image/webp"
      multiple
    />
  );
}
