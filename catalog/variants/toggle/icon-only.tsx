import { Icon, Toggle } from 'formafui/react';

export default function Example() {
  return (
    <Toggle size="sm" defaultPressed aria-label="Bookmark story">
      <Icon name="bookmark" />
    </Toggle>
  );
}
