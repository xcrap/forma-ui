import { useId, useState } from 'react';
import { Field, Input } from '@forma-ui/react';

export default function Example() {
  const id = useId();
  const [invalid, setInvalid] = useState(true);
  return (
    <Field>
      <label htmlFor={id}>Contact email</label>
      <Input
        id={id}
        name="email"
        type="email"
        required
        defaultValue="editor@"
        onInput={(event) => setInvalid(!event.currentTarget.validity.valid)}
        aria-invalid={invalid}
        aria-describedby={id + '-message'}
      />
      <small id={id + '-message'} data-part={invalid ? 'error' : 'hint'}>
        {invalid ? 'Enter the full email address.' : 'Address is ready to use.'}
      </small>
    </Field>
  );
}
