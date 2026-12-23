import { AlertDialog, Icon } from '@forma-ui/react';

export default function Example() {
  return (
    <AlertDialog
      id="delete-edition"
      tone="danger"
      trigger="Delete edition"
      triggerProps={{ variant: 'danger' }}
      icon={<Icon name="trash-2" />}
      title="Delete the Pico edition?"
      description="All 14 stories come off the site today, and links from other sites stop working."
      phrase="Pico edition"
      confirmLabel="Delete edition"
      cancelLabel="Keep edition"
    />
  );
}
