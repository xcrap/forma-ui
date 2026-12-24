import { useState } from 'react';
import { Button, Cluster, FormField, Input, Stack, Text } from '@forma-ui/react';

export default function Example() {
  const [done, setDone] = useState(false);
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        setDone(true);
      }}
    >
      <Stack>
        <FormField
          label="Email"
          required
          messages={{
            required: 'Enter an email address.',
            type: 'Enter the full address, like ana@example.com.',
          }}
        >
          <Input name="email" type="email" />
        </FormField>
        <FormField label="Copies" messages={{ max: 'We send up to 5 copies to one address.' }}>
          <Input name="copies" type="number" min={1} max={5} defaultValue={8} />
        </FormField>
        <Cluster>
          <Button type="submit">Subscribe</Button>
          <Text size="sm" tone="muted" role="status">
            {done && 'Subscribed.'}
          </Text>
        </Cluster>
      </Stack>
    </form>
  );
}
