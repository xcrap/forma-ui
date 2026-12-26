import { useState } from 'react';
import { Button, Cluster, FormField, Stack, TagsInput, Text } from 'formafui/react';

export default function Example() {
  const [sent, setSent] = useState('');
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        const readers = new FormData(event.currentTarget).getAll('readers');
        setSent(
          readers.length === 1 ? 'One invitation sent.' : readers.length + ' invitations sent.',
        );
      }}
    >
      <Stack>
        <FormField
          label="Readers to invite"
          hint="Paste a list, with commas or a line for each."
          messages={{
            required: 'Add at least one address.',
            type: 'Write the whole address, like ana@example.com.',
          }}
        >
          <TagsInput
            name="readers"
            type="email"
            required
            clearable
            placeholder="name@example.com"
            defaultValue={['ana@example.com', 'rui@example.com']}
          />
        </FormField>
        <Cluster>
          <Button type="submit">Send invitations</Button>
          <Text size="sm" tone="muted" role="status">
            {sent}
          </Text>
        </Cluster>
      </Stack>
    </form>
  );
}
