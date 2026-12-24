import { useState } from 'react';
import { Button, Cluster, FormField, Input, Stack, Text } from '@forma-ui/react';

export default function Example() {
  const [sent, setSent] = useState('');
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        setSent('Sent for ' + new FormData(event.currentTarget).get('byline') + '.');
      }}
    >
      <Stack>
        <FormField label="Byline" required messages={{ required: 'Enter the name to print.' }}>
          <Input name="byline" autoComplete="name" />
        </FormField>
        <FormField
          label="Email"
          hint="Only the desk sees it."
          required
          messages={{
            required: 'Enter an email address for questions.',
            type: 'Enter the full address, like ana@example.com.',
          }}
        >
          <Input name="email" type="email" autoComplete="email" />
        </FormField>
        <Cluster>
          <Button type="submit">Send to the desk</Button>
          <Text size="sm" tone="muted" role="status">
            {sent}
          </Text>
        </Cluster>
      </Stack>
    </form>
  );
}
