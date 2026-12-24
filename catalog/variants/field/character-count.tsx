import { FormField, Input } from '@forma-ui/react';

export default function Example() {
  return (
    <FormField label="Headline" hint="Shown on the front page." characterLimit={40}>
      <Input name="headline" defaultValue="The first ferry of the year" />
    </FormField>
  );
}
