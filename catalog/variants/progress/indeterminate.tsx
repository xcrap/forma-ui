import { Description, Progress, Stack } from '@forma-ui/react';

export default function Example() {
  return (
    <Stack>
      <Progress label="Preparing the preview" />
      <Description>The total size is still being calculated.</Description>
    </Stack>
  );
}
