import { FormField, Textarea } from '@forma-ui/react';

export default function Example() {
  return (
    <FormField label="Cover caption" hint="Printed under the photograph." showCount>
      <Textarea
        name="caption"
        rows={3}
        maxLength={180}
        defaultValue="Dry-stone walls shelter the vines from the Atlantic."
      />
    </FormField>
  );
}
