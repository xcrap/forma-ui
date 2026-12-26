import { FileUpload } from 'formafui/react';

export default function Example() {
  return (
    <FileUpload
      id="sends-in-parts-files"
      label="Recordings and films"
      name="media"
      multiple
      uploadUrl="/uploads"
      resumable
      dropLabel="Add recordings and films"
      hint="Up to 2 GB each. You can go on writing meanwhile."
    />
  );
}
