import { FormField, Input } from '@forma-ui/react';

export default function Example() {
  return (
    <FormField label="Search stories">
      <Input name="entry" type="search" size="sm" placeholder="Title or keyword…" />
    </FormField>
  );
}
