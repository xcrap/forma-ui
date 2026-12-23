import { Button, Cluster } from '@forma-ui/react';

export default function Example() {
  return (
    <Cluster>
      <Button variant="secondary">Keep draft</Button>
      <Button variant="danger">Delete draft</Button>
    </Cluster>
  );
}
