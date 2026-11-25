import { Icon, Toggle } from '@forma-ui/react';

export default function Example() {
  return (
    <Toggle size="sm" defaultPressed aria-label="Bookmark story">
      <Icon name="bookmark" size="sm" />
    </Toggle>
  );
}
