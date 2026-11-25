import { Badge, Icon, Item } from '@forma-ui/react';

export default function Example() {
  return (
    <Item
      href="/examples/html/?status=published"
      description="International edition"
      leading={<Icon name="globe" />}
      trailing={
        <Badge variant="success" data-dot>
          Live
        </Badge>
      }
    >
      Island dispatch
    </Item>
  );
}
