import { Dialog, DialogClose, DialogFooter, RadioGroup } from '@forma-ui/react';

export default function Example() {
  return (
    <Dialog
      id="sort-stories"
      layout="sheet"
      side="bottom"
      size="sm"
      title="Sort stories"
      trigger="Sort stories"
      triggerProps={{ variant: 'secondary' }}
    >
      <RadioGroup
        name="order"
        aria-label="Order"
        defaultValue="newest"
        options={[
          { value: 'newest', label: 'Newest first' },
          { value: 'oldest', label: 'Oldest first' },
          { value: 'title', label: 'Title, A to Z' },
        ]}
      />
      <DialogFooter>
        <DialogClose value="sort">Show stories</DialogClose>
      </DialogFooter>
    </Dialog>
  );
}
