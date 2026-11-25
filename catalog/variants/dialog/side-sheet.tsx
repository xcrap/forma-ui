import { Cluster, Dialog, DialogClose } from '@forma-ui/react';

export default function Example() {
  return (
    <Dialog
      data-layout="sheet"
      title="Review the issue"
      trigger="Review issue"
      triggerProps={{ variant: 'secondary' }}
    >
      <p>Check the cover and credits before sharing.</p>
      <Cluster align="end">
        <DialogClose variant="secondary">Cancel</DialogClose>
        <DialogClose value="confirm" variant="primary">
          Confirm review
        </DialogClose>
      </Cluster>
    </Dialog>
  );
}
