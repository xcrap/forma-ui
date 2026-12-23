import { Text, Tooltip } from '@forma-ui/react';

export default function Example() {
  return (
    <Text>
      Every article waits for a{' '}
      <Tooltip content="Titles, credits and layout">
        <a href="/examples/html/">desk review</a>
      </Tooltip>{' '}
      before release.
    </Text>
  );
}
