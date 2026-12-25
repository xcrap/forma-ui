import { FormField, Input } from 'formafui/react';

export default function Example() {
  return (
    <FormField label="Contact email" error="Enter an address such as name@studio.com.">
      <Input name="entry" type="email" defaultValue="name@studio" />
    </FormField>
  );
}
