import { useId } from 'react';
import { Field, Textarea } from '@forma-ui/react';

export default function Example() {
  const id = useId();
  return (
    <Field>
      <label htmlFor={id}>Final editor’s note</label>
      <Textarea
        id={id}
        name="note"
        rows={3}
        readOnly
        defaultValue="Spelling, captions and the map legend have been checked."
      />
      <small data-part="hint">The handoff is locked after sign-off.</small>
    </Field>
  );
}
