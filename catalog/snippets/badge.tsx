import { Badge, Cluster } from '@forma-ui/react';

export default function Example() {
  return (
    <Cluster>
      <Badge variant="success" dot>
        Published
      </Badge>
      <Badge variant="warning" dot>
        In review
      </Badge>
      <Badge variant="info" dot>
        Scheduled
      </Badge>
      <Badge dot>Draft</Badge>
    </Cluster>
  );
}
