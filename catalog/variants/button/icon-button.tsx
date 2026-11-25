import { Dialog, DialogClose, Icon } from '@forma-ui/react';

export default function Example() {
  return (
    <Dialog
      title="Issue details"
      trigger={
        <>
          <Icon name="file-text" />
          View issue
        </>
      }
      triggerProps={{ variant: 'secondary', size: 'sm', disabled: false }}
    >
      <p>The Atlantic edition is ready for review.</p>
      <DialogClose>Done</DialogClose>
    </Dialog>
  );
}
