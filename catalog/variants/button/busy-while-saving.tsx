import { useState } from 'react';
import { Button, Cluster, Text } from '@forma-ui/react';

// Stands in for a request to your server.
const send = () => new Promise((resolve) => setTimeout(resolve, 1200));

export default function Example() {
  const [state, setState] = useState('Not saved yet');
  async function finish(words: string) {
    await send();
    setState(words);
  }
  // Each button is busy until the promise of its handler is over.
  return (
    <Cluster>
      <Button variant="secondary" onClick={() => finish('Draft saved')}>
        Save draft
      </Button>
      <Button onClick={() => finish('Issue published')}>Publish issue</Button>
      <Text as="span" size="sm" tone="muted" role="status">
        {state}
      </Text>
    </Cluster>
  );
}
