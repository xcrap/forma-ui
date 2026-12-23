import { FormField, Textarea } from '@forma-ui/react';

export default function Example() {
  return (
    <FormField label="Final editor’s note" hint="The handoff is locked after sign-off.">
      <Textarea
        name="note"
        rows={3}
        readOnly
        defaultValue="Spelling, captions and the map legend have been checked."
      />
    </FormField>
  );
}
