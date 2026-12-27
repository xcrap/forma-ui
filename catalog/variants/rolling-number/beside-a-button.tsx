import { useState } from 'react';
import { Button, Cluster, RollingNumber, RollingText, Text } from 'formafui/react';

export default function Example() {
  const [follows, setFollows] = useState(false);
  return (
    <Cluster style={{ '--fui-cluster-gap': '1rem', inlineSize: '15rem', maxInlineSize: '100%' }}>
      <Button
        variant="secondary"
        style={{ minInlineSize: '6rem' }}
        aria-pressed={follows}
        onClick={() => setFollows(!follows)}
      >
        <RollingText>{follows ? 'Following' : 'Follow'}</RollingText>
      </Button>
      <Text as="span" size="sm" tone="muted">
        <RollingNumber value={follows ? 1205 : 1204} /> readers
      </Text>
    </Cluster>
  );
}
