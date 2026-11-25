import { Badge } from '@forma-ui/react';

export default function Example() {
  return (
    <>
      <Badge variant="success" data-dot>
        Published
      </Badge>{' '}
      <Badge variant="warning" data-dot>
        In review
      </Badge>{' '}
      <Badge variant="info" data-dot>
        Scheduled
      </Badge>{' '}
      <Badge data-dot>Draft</Badge>
    </>
  );
}
