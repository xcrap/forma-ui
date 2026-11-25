import { useId } from 'react';
import { Field, Input } from '@forma-ui/react';

export default function Example() {
  const inputId = useId();
  const hintId = useId();
  return (
    <Field>
      <label htmlFor={inputId}>Contact email</label>
      <Input
        id={inputId}
        name="entry"
        type="email"
        data-size="md"
        aria-invalid
        aria-describedby={hintId}
        placeholder="name@studio.com"
      />
      <small id={hintId} data-part="error">
        Enter a valid value.
      </small>
    </Field>
  );
}
