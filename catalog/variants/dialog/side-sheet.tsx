import { Cluster, Dialog, DialogClose, Field, Select, Textarea } from '@forma-ui/react';

export default function Example() {
  return (
    <Dialog
      id="review-issue"
      layout="sheet"
      title="Review the issue"
      trigger="Review issue"
      triggerProps={{ variant: 'secondary' }}
    >
      <p>The desk sees your notes before the issue goes to print.</p>
      <Field>
        <label htmlFor="review-outcome">Outcome</label>
        <Select id="review-outcome" name="outcome">
          <option>Ready for print</option>
          <option>Needs changes</option>
        </Select>
      </Field>
      <Field>
        <label htmlFor="review-notes">Notes</label>
        <Textarea
          id="review-notes"
          name="notes"
          rows={5}
          placeholder="Check the cover, credits and page order."
        />
      </Field>
      <Cluster align="end">
        <DialogClose variant="secondary">Cancel</DialogClose>
        <DialogClose value="confirm">Send review</DialogClose>
      </Cluster>
    </Dialog>
  );
}
