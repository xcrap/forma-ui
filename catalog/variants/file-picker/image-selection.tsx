import { FilePicker } from '@forma-ui/react';

export default function Example() {
  return (
    <FilePicker
      name="assets"
      label="Attach files"
      hint="Choose one or more photographs."
      accept="image/*"
      multiple
    />
  );
}
