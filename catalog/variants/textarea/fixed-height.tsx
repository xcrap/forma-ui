import { FormField, Textarea } from '@forma-ui/react';

export default function Example() {
  return (
    <FormField label="Field notes">
      <Textarea
        name="notes"
        rows={4}
        resize="fixed"
        defaultValue="The afternoon ferry brought the first visitors to the harbor."
      />
    </FormField>
  );
}
