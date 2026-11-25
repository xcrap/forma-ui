import { Icon, Item } from '@forma-ui/react';

export default function Example() {
  return (
    <Item
      href="/examples/html/?status=draft"
      leading={<Icon name="file-text" />}
      trailing={<Icon name="chevron-right" />}
      description="Work waiting for editorial review."
    >
      Draft stories
    </Item>
  );
}
