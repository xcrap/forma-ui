import { Dialog, DialogClose } from '@forma-ui/react';

export default function Example() {
  return (
    <Dialog
      title="Issue details"
      trigger={<>View issue</>}
      triggerProps={{ variant: 'danger', size: 'md', disabled: false }}
    >
      <p>The Atlantic edition is ready for review.</p>
      <DialogClose>Done</DialogClose>
    </Dialog>
  );
}
