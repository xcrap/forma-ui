import { Badge, Cluster } from '@forma-ui/react';

export default function Example() {
  return (
    <Cluster>
      <Badge variant="success" appearance="outline" dot>
        Approved
      </Badge>
      <Badge variant="danger" appearance="outline" dot>
        Blocked
      </Badge>
      <Badge appearance="outline">Archived</Badge>
    </Cluster>
  );
}
