import { Cluster, Separator } from '@forma-ui/react';

export default function Example() {
  return (
    <Cluster>
      <span>Edition</span>
      <Separator aria-orientation="vertical" data-stroke="solid" />
      <span>Volume 04</span>
    </Cluster>
  );
}
