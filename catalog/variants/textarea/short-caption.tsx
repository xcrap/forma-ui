import { FormField, Textarea } from 'formafui/react';

export default function Example() {
  return (
    <FormField label="Field notes">
      <Textarea
        name="notes"
        rows={2}
        resize="vertical"
        defaultValue="The afternoon ferry brought the first visitors to the harbor."
      />
    </FormField>
  );
}
