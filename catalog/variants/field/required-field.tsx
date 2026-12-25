import { FormField, Input } from 'formafui/react';

export default function Example() {
  return (
    <FormField label="Photo credit" error="Add the photographer’s name." required>
      <Input name="credit" placeholder="Photographer’s name" />
    </FormField>
  );
}
