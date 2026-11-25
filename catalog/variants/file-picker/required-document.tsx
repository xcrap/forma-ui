import { FilePicker } from '@forma-ui/react';

export default function Example() {
  return (
    <FilePicker
      name="assets"
      label="Attach files"
      hint="Choose a PDF document."
      accept="application/pdf"
      multiple={false}
      required
    />
  );
}
