import { FormField, Progress } from 'formafui/react';

export default function Example() {
  return (
    <FormField label="Issue preparation · 25%">
      <Progress max={100} value={25} tone="warning" />
    </FormField>
  );
}
