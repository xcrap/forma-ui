import { FormField, Input, Stack } from '@forma-ui/react';

export default function Example() {
  return (
    <Stack>
      <FormField label="Outline">
        <Input name="outline" defaultValue="Horta" />
      </FormField>
      <FormField label="Soft">
        <Input name="soft" defaultValue="Horta" appearance="soft" />
      </FormField>
      <FormField label="Underline">
        <Input name="underline" defaultValue="Horta" appearance="underline" />
      </FormField>
      <FormField label="Ghost">
        <Input name="ghost" defaultValue="Horta" appearance="ghost" />
      </FormField>
    </Stack>
  );
}
