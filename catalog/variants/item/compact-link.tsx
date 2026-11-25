import { Badge, Item } from '@forma-ui/react';

export default function Example() {
  return (
    <Item
      href="/examples/html/?status=draft"
      trailing={
        <Badge data-dot="" variant="success">
          Ready
        </Badge>
      }
    >
      Draft stories
    </Item>
  );
}
