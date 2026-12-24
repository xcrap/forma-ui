import type { CSSProperties } from 'react';
import { FormField, Input, Stack, Textarea } from '@forma-ui/react';

export default function Example() {
  return (
    <Stack style={{ '--fui-field-label-width': '7rem' } as CSSProperties}>
      <FormField label="Name" layout="inline">
        <Input name="name" autoComplete="name" defaultValue="Marta Rocha" />
      </FormField>
      <FormField label="Email address" layout="inline" hint="Only the editors see it.">
        <Input name="email" type="email" autoComplete="email" defaultValue="marta@example.com" />
      </FormField>
      <FormField label="About" layout="inline">
        <Textarea name="about" rows={3} defaultValue="Photographs harbors in winter." />
      </FormField>
    </Stack>
  );
}
