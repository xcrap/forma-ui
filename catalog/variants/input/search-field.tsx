import { FormField, Input } from '@forma-ui/react';

export default function Example() {
  return (
    <FormField label="Find a contributor">
      <Input name="author" type="search" placeholder="Name or email" autoComplete="off" />
    </FormField>
  );
}
