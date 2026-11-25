import { useId } from 'react';
import { Field, Input } from '@forma-ui/react';

export default function Example() {
  const fieldId = useId();
  const hintId = useId();
  return (
    <Field data-layout="stacked">
      <label htmlFor={fieldId}>
        Photo credit
        {' *'}
      </label>
      <Input
        id={fieldId}
        name="credit"
        placeholder="Photographer’s name"
        required
        aria-invalid
        aria-describedby={hintId}
      />
      <small id={hintId} data-part="error">
        Add the photographer’s name.
      </small>
    </Field>
  );
}
