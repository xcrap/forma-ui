import { useState } from 'react';
import { Button, Cluster, Icon, Stack, Text } from '@forma-ui/react';

export default function Example() {
  const [message, setMessage] = useState('Point at a button, or move to it with the keyboard.');
  return (
    <Stack>
      <Cluster tips role="toolbar" aria-label="Story">
        <Button
          size="sm"
          variant="ghost"
          iconOnly
          aria-label="Undo"
          aria-keyshortcuts="Meta+Z Control+Z"
          onClick={() => setMessage('The last change is undone.')}
        >
          <Icon name="undo" />
        </Button>
        <Button
          size="sm"
          variant="ghost"
          iconOnly
          aria-label="Copy link"
          onClick={() => setMessage('The link is copied.')}
        >
          <Icon name="link" />
        </Button>
        <Button
          size="sm"
          variant="ghost"
          iconOnly
          aria-label="Archive"
          onClick={() => setMessage('The story is archived.')}
        >
          <Icon name="archive" />
        </Button>
      </Cluster>
      <Text size="sm" tone="muted" role="status">
        {message}
      </Text>
    </Stack>
  );
}
