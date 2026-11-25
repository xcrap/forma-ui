import { FilePicker } from '@forma-ui/react';

export default function Example() {
  return (
    <FilePicker
      name="proof"
      label="Print proof"
      accept="application/pdf"
      hint="Select a single PDF to send for review."
    />
  );
}
