import { Badge, Item } from 'formafui/react';

export default function Example() {
  return (
    <Item
      href="/examples/html/?status=draft"
      trailing={
        <Badge dot variant="success">
          Ready
        </Badge>
      }
    >
      Draft stories
    </Item>
  );
}
