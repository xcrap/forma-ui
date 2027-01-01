import { useState } from 'react';
import { Button, Heading, Signature, Stack, Text } from 'formafui/react';

export default function Example() {
  const [signed, setSigned] = useState(false);
  return (
    <form
      data-fui="stack"
      aria-labelledby="lease-title"
      style={{ inlineSize: '24rem', maxInlineSize: '100%', gap: 'var(--fui-space-8)' }}
      onSubmit={(event) => {
        event.preventDefault();
        setSigned(true);
      }}
    >
      <Stack>
        <Heading level={3} id="lease-title">
          Studio lease
        </Heading>
        <Text tone="muted">I rent 12 Pier Lane from 1 April, for €820 a month.</Text>
      </Stack>
      <Signature
        label="Signature"
        name="signature"
        autoComplete="name"
        required
        signed={signed}
        onReopen={() => setSigned(false)}
        details={
          <>
            <span>Ana Reis</span>
            <time dateTime="2027-03-14">14 March 2027</time>
          </>
        }
        actions={
          <>
            <Text tone="success" role="status">
              {signed && 'Signed'}
            </Text>
            <Button type="submit" hidden={signed}>
              Agree and sign
            </Button>
          </>
        }
      />
    </form>
  );
}
