import { useId } from 'react';
import { Field, PasswordInput } from '@forma-ui/react';

export default function Example() {
  const id = useId();
  return (
    <Field>
      <label htmlFor={id}>Archive password</label>
      <PasswordInput
        id={id}
        name="archive-password"
        autoComplete="current-password"
        defaultValue="wrong-on-purpose"
        aria-invalid
        aria-describedby={id + '-error'}
      />
      <small data-part="error" id={id + '-error'}>
        That password does not open the archive. Try again.
      </small>
    </Field>
  );
}
