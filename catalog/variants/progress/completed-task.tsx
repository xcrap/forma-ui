import { FormField, Progress } from '@forma-ui/react';

export default function Example() {
  return (
    <FormField label="Issue preparation · 100%">
      <Progress max={100} value={100} tone="success" />
    </FormField>
  );
}
