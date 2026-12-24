import { useId, useState } from 'react';
import { Button, Field, Input, PasswordInput, Text } from '@forma-ui/react';

export default function Example() {
  const id = useId();
  const [sent, setSent] = useState(false);
  return (
    <form
      data-fui="stack"
      onSubmit={(event) => {
        event.preventDefault();
        setSent(true);
      }}
    >
      <Field>
        <label htmlFor={id + '-email'}>Email</label>
        <Input
          id={id + '-email'}
          name="email"
          type="email"
          autoComplete="username"
          defaultValue="leonor@example.com"
          required
        />
      </Field>
      <Field>
        <label htmlFor={id + '-password'}>Password</label>
        <PasswordInput
          id={id + '-password'}
          name="password"
          autoComplete="current-password"
          defaultValue="not-a-real-password"
          capsLockLabel="Caps lock is on"
          required
        />
      </Field>
      <Button type="submit">Sign in to the desk</Button>
      <Text size="sm" tone="muted" role="status">
        {sent ? 'Signed in. The password is hidden again.' : 'Nothing leaves this page.'}
      </Text>
    </form>
  );
}
