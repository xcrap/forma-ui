import { Text, Tooltip } from '@forma-ui/react';

export default function Example() {
  return (
    <Text>
      The article is awaiting a{' '}
      <Tooltip content="The editorial team checks titles, credits and layout before release.">
        <a href="/examples/html/">desk review</a>
      </Tooltip>
      .
    </Text>
  );
}
