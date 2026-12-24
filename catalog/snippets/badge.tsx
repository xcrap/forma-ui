import type { CSSProperties } from 'react';
import { Badge, Cluster } from '@forma-ui/react';

export default function Example() {
  return (
    <Cluster style={{ '--fui-cluster-gap': 'var(--fui-space-4)' } as CSSProperties}>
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
