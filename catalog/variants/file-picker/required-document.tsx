import { FilePicker } from 'formafui/react';

export default function Example() {
  return (
    <FilePicker
      name="assets"
      label="Attach files"
      hint="Choose a PDF document."
      accept="application/pdf"
      required
    />
  );
}
