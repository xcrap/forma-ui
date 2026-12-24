import { useState } from 'react';
import { Button, Cluster, Editor, FormField, Stack, Text } from '@forma-ui/react';

export default function Example() {
  const [published, setPublished] = useState(false);
  return (
    <form
      style={{ inlineSize: '27rem', maxInlineSize: '100%' }}
      onSubmit={(event) => {
        event.preventDefault();
        setPublished(true);
      }}
    >
      <Stack>
        <FormField
          label="Notice"
          hint="Shown at the harbor and in the app."
          required
          messages={{ required: 'Write what passengers have to know.' }}
        >
          <Editor name="notice" tools={['bold', 'italic', 'link', 'list']} />
        </FormField>
        <Cluster>
          <Button type="submit">Publish notice</Button>
          <Text size="sm" tone="muted" role="status">
            {published && 'The notice is on the board.'}
          </Text>
        </Cluster>
      </Stack>
    </form>
  );
}
