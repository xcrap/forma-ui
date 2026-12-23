import { useId } from 'react';
import { Field, PasswordInput } from '@forma-ui/react';

export default function Example() {
  const id = useId();
  return (
    <Field>
      <label htmlFor={id}>New password</label>
      <PasswordInput
        id={id}
        name="new-password"
        autoComplete="new-password"
        defaultValue="paper-boat"
        requirements={[
          { label: 'At least 12 characters', pattern: '.{12,}' },
          { label: 'A number', pattern: '[0-9]' },
          { label: 'A symbol', pattern: '[^A-Za-z0-9]' },
        ]}
      />
    </Field>
  );
}
