import { Avatar, Cluster } from '@forma-ui/react';

export default function Example() {
  return (
    <Cluster aria-label="Avatar sizes" role="group">
      <Avatar size="sm" data-tone="iris">
        AP
      </Avatar>
      <Avatar>ML</Avatar>
      <Avatar size="lg" data-tone="ochre">
        RS
      </Avatar>
    </Cluster>
  );
}
