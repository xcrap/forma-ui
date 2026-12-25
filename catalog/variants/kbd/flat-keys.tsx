import { Kbd, Stack, Text } from 'formafui/react';

export default function Example() {
  return (
    <Stack>
      <Text size="sm">
        Save the draft with <Kbd appearance="soft" keys={['command', 'S']} />
      </Text>
      <Text size="sm">
        Close the proof with <Kbd appearance="ghost" keys="escape" />
      </Text>
    </Stack>
  );
}
