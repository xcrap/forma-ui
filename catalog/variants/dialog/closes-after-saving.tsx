import { useState, type FormEvent } from 'react';
import { Button, Cluster, Dialog, DialogClose, Field, Input } from '@forma-ui/react';

// Stands in for a request to your server.
const saveCredit = () => new Promise((resolve) => setTimeout(resolve, 900));

export default function Example() {
  const [credit, setCredit] = useState('Inês Moura');
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    const next = String(new FormData(event.currentTarget).get('photo-credit'));
    setSaving(true);
    await saveCredit();
    setCredit(next);
    setSaving(false);
    setOpen(false);
  }

  return (
    <Cluster>
      <span role="status">Photograph by {credit}</span>
      <Dialog
        id="edit-credit"
        title="Edit photo credit"
        trigger="Edit credit"
        triggerProps={{ variant: 'secondary' }}
        dismissible={false}
        open={open}
        // Nothing closes it while the request is running.
        onOpenChange={(next) => !saving && setOpen(next)}
      >
        <form onSubmit={save}>
          <Field>
            <label htmlFor="photo-credit">Photographer</label>
            <Input id="photo-credit" name="photo-credit" defaultValue={credit} required />
          </Field>
          <Cluster align="end">
            <DialogClose variant="secondary" disabled={saving}>
              Cancel
            </DialogClose>
            <Button type="submit" loading={saving}>
              Save credit
            </Button>
          </Cluster>
        </form>
      </Dialog>
    </Cluster>
  );
}
