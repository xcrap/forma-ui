import { ContextMenu } from '@forma-ui/react';

export default function Example() {
  return (
    <ContextMenu
      trigger="Article tools"
      label="Article tools"
      items={[
        { value: 'editor', label: 'Open the editor', href: '/components/editor/' },
        { value: 'board', label: 'Open the board', href: '/components/kanban/' },
      ]}
    >
      <strong>Autumn field notes</strong>
    </ContextMenu>
  );
}
