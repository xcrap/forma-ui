import { Dialog, DialogClose, Cluster } from '@forma-ui/react';

export default function Example() {
  return (
    <Dialog
      trigger="Discard changes"
      title="Discard this revision?"
      triggerProps={{ variant: 'danger' }}
    >
      <p>The previous saved version will be kept.</p>
      <Cluster align="end">
        <DialogClose variant="secondary" value="cancel">
          Keep editing
        </DialogClose>
        <DialogClose variant="danger" value="discard">
          Discard revision
        </DialogClose>
      </Cluster>
    </Dialog>
  );
}
