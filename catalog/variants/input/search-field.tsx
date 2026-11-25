import { useId } from 'react';
import { Field, Input } from '@forma-ui/react';

export default function Example() {
  const id = useId();
  return (
    <Field>
      <label htmlFor={id}>Find a contributor</label>
      <Input id={id} name="author" type="search" placeholder="Name or email" autoComplete="off" />
    </Field>
  );
}
