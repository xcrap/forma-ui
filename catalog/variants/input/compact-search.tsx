import { FormField, Input } from '@forma-ui/react';

export default function Example() {
  return (
    <FormField label="Search stories">
      <Input name="entry" type="search" controlSize="sm" placeholder="Title or keyword…" />
    </FormField>
  );
}
