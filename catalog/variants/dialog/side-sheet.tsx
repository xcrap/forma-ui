import { Cluster, Dialog, DialogClose, Field, SelectMenu, Textarea } from 'formafui/react';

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
        <SelectMenu
          search="never"
          id="review-outcome"
          name="outcome"
          defaultValue="Ready for print"
          options={[
            { value: 'Ready for print', label: 'Ready for print' },
            { value: 'Needs changes', label: 'Needs changes' },
          ]}
        />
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
