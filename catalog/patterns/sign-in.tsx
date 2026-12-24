import { useState } from 'react';
import {
  Button,
  Callout,
  Card,
  CardBody,
  CardHeader,
  CardTitle,
  Cluster,
  Description,
  FormField,
  Input,
  PasswordInput,
  Stack,
} from '@forma-ui/react';

// Stands in for a request to your server. The password that works here is "horta".
const signIn = (data: FormData) =>
  new Promise<boolean>((resolve) =>
    setTimeout(() => resolve(data.get('password') === 'horta'), 600),
  );

export default function SignIn() {
  const [state, setState] = useState<'idle' | 'sending' | 'refused' | 'done'>('idle');
  if (state === 'done')
    return (
      <Card layout="panel">
        <CardBody>
          <Stack>
            <Callout tone="success" heading="You are signed in." role="status">
              The desk opens here.
            </Callout>
            <Cluster>
              <Button variant="secondary" onClick={() => setState('idle')}>
                Sign out
              </Button>
            </Cluster>
          </Stack>
        </CardBody>
      </Card>
    );
  return (
    <Card layout="panel">
      <CardHeader>
        <CardTitle>Sign in</CardTitle>
        <Description>Use your newsroom account.</Description>
      </CardHeader>
      <CardBody>
        <form
          onSubmit={async (event) => {
            event.preventDefault();
            const form = event.currentTarget;
            setState('sending');
            const known = await signIn(new FormData(form));
            setState(known ? 'done' : 'refused');
            if (!known) form.querySelector<HTMLInputElement>('[name="password"]')?.select();
          }}
        >
          <Stack>
            {state === 'refused' && (
              <Callout tone="danger" heading="Email and password do not match." role="alert">
                Check both, or ask for a link by email.
              </Callout>
            )}
            <FormField
              label="Email"
              required
              messages={{
                required: 'Enter your email address.',
                type: 'Enter the full address, like leonor@island.example.',
              }}
            >
              <Input name="email" type="email" autoComplete="username" />
            </FormField>
            <FormField
              label="Password"
              hint="It is horta in this example."
              required
              messages={{ required: 'Enter your password.' }}
            >
              <PasswordInput name="password" autoComplete="current-password" />
            </FormField>
            <Button type="submit" fullWidth loading={state === 'sending'}>
              Sign in
            </Button>
          </Stack>
        </form>
      </CardBody>
    </Card>
  );
}
