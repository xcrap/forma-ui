import { FormField, Input } from 'formafui/react';

export default function Example() {
  return (
    <FormField label="Photo credit" hint="Displayed beneath the cover photograph." required>
      <Input name="credit" defaultValue="Ana Freitas" />
    </FormField>
  );
}
