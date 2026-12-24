import { FileUpload } from '@forma-ui/react';

export default function Example() {
  return (
    <FileUpload
      id="inline-attachment-files"
      label="Proof attachment"
      name="proof"
      layout="inline"
      accept="application/pdf"
      dropLabel="Attach a proof"
      hint="PDF document"
    />
  );
}
