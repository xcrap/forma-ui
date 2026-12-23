import { FormField, Input } from '@forma-ui/react';

export default function Example() {
  return (
    <FormField label="Photo credit" hint="Shown below the photograph." layout="inline">
      <Input name="credit" placeholder="Photographer’s name" />
    </FormField>
  );
}
