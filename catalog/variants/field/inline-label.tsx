import { useId } from 'react';
import { Field, Input } from '@forma-ui/react';

export default function Example() {
  const fieldId = useId();
  const hintId = useId();
  return (
    <Field data-layout="inline">
      <label htmlFor={fieldId}>Photo credit</label>
      <Input
        id={fieldId}
        name="credit"
        placeholder="Photographer’s name"
        aria-describedby={hintId}
      />
      <small id={hintId} data-part="hint">
        Shown below the photograph.
      </small>
    </Field>
  );
}
