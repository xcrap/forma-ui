import { Skeleton, Stack } from '@forma-ui/react';

export default function Example() {
  return (
    <Stack role="status" aria-label="Loading image" style={{ width: 'min(18rem, 100%)' }}>
      <Skeleton shape="block" />
    </Stack>
  );
}
