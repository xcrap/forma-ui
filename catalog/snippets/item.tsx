import { Icon, Item } from '@forma-ui/react';

export default function Example() {
  return (
    <Item
      href="/examples/html/?status=draft"
      leading={<Icon name="file-text" />}
      description="Work waiting for editorial review"
      trailing={<Icon name="chevron-right" />}
    >
      Draft stories
    </Item>
  );
}
