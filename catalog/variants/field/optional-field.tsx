import { FormField, Textarea } from '@forma-ui/react';

export default function Example() {
  return (
    <FormField label="Note to the photographer" hint="Sent with the commission." optional>
      <Textarea name="note" rows={2} placeholder="Light, mood or a shot to avoid" />
    </FormField>
  );
}
