import { Text } from '@forma-ui/react';

export default function Example() {
  return (
    <Text size="lg" tone="default">
      {'The print edition is ready.'}
      <>
        {' '}
        <a href="/examples/html/?status=published">Read our published stories</a>
        {'.'}
      </>
    </Text>
  );
}
