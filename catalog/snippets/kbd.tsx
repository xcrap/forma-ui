import { Kbd, Text } from '@forma-ui/react';

export default function Example() {
  return (
    <Text>
      Press <Kbd keys={['command', 'K']} /> to search the archive, and <Kbd keys="escape" /> to go
      back to your story.
    </Text>
  );
}
