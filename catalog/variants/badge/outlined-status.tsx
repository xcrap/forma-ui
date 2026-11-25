import { Badge, Cluster } from '@forma-ui/react';

export default function Example() {
  return (
    <Cluster>
      <Badge variant="success" data-appearance="outline" data-dot="">
        Approved
      </Badge>
      <Badge variant="danger" data-appearance="outline" data-dot="">
        Blocked
      </Badge>
      <Badge data-appearance="outline">Archived</Badge>
    </Cluster>
  );
}
