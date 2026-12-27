import { useState } from 'react';
import { Button, Cluster, RollingText, Text } from 'formafui/react';

// Stands in for the work on your server.
const wait = (time: number) => new Promise((resolve) => setTimeout(resolve, time));

export default function Example() {
  const [line, setLine] = useState('Draft saved at 14:02');
  async function publish() {
    for (const step of ['Checking 12 links', 'Preparing 48 photos', 'Telling the readers']) {
      setLine(step);
      await wait(1100);
    }
    setLine('Published at 14:05');
  }
  return (
    <Cluster style={{ '--fui-cluster-gap': '1rem', inlineSize: '19rem', maxInlineSize: '100%' }}>
      <Button onClick={publish}>Publish issue</Button>
      <Text as="span" size="sm" tone="muted" role="status">
        <RollingText>{line}</RollingText>
      </Text>
    </Cluster>
  );
}
