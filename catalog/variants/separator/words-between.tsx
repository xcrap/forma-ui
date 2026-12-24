import { Button, Separator, Stack } from '@forma-ui/react';

export default function Example() {
  return (
    <Stack>
      <Button>Continue with a passkey</Button>
      <Separator>or</Separator>
      <Button appearance="outline">Continue with email</Button>
    </Stack>
  );
}
