import { Cluster, Dialog, DialogClose } from '@forma-ui/react';

export default function Example() {
  return (
    <Dialog
      id="archive-issue"
      title="Archive this issue?"
      trigger="Archive issue"
      triggerProps={{ variant: 'danger' }}
    >
      <p>Archived issues are removed from the active list.</p>
      <Cluster align="end">
        <DialogClose variant="secondary">Cancel</DialogClose>
        <DialogClose value="confirm" variant="danger">
          Archive
        </DialogClose>
      </Cluster>
    </Dialog>
  );
}
