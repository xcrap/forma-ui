import { Avatar, Cluster } from 'formafui/react';

export default function Example() {
  return (
    <Cluster aria-label="Avatar sizes" role="group">
      <Avatar size="sm" tone="iris">
        AP
      </Avatar>
      <Avatar>ML</Avatar>
      <Avatar size="lg" tone="ochre">
        RS
      </Avatar>
    </Cluster>
  );
}
