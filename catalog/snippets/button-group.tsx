import { Button, ButtonGroup } from '@forma-ui/react';

export default function Example() {
  return (
    <ButtonGroup label="Story actions">
      <Button variant="secondary">Edit</Button>
      <Button variant="secondary">Duplicate</Button>
      <Button variant="secondary">Archive</Button>
    </ButtonGroup>
  );
}
