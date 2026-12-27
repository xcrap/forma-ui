import { useState } from 'react';
import { Button, Cluster, Text } from 'formafui/react';

// Stands in for a request to your server.
const send = () => new Promise((resolve) => setTimeout(resolve, 1200));

export default function Example() {
  const [state, setState] = useState('Not saved yet');
  async function finish(words: string) {
    await send();
    setState(words);
  }
  // Each button is busy until the promise of its handler is over, and shows a tick when it went well.
  return (
    <Cluster>
      <Button variant="secondary" doneTick onClick={() => finish('Draft saved')}>
        Save draft
      </Button>
      <Button doneTick onClick={() => finish('Issue published')}>
        Publish issue
      </Button>
      <Text as="span" size="sm" tone="muted" role="status">
        {state}
      </Text>
    </Cluster>
  );
}
