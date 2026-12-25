import { useRef, useState, type FormEvent } from 'react';
import { Button, Cluster, Dialog, DialogClose, Field, Input } from '@forma-ui/react';

// Stands in for a request to your server.
const saveCredit = () => new Promise((resolve) => setTimeout(resolve, 900));

export default function Example() {
  const [credit, setCredit] = useState('Rui Melo');
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const form = useRef<HTMLFormElement>(null);

  function changeOpen(next: boolean) {
    if (saving) return;
    if (next) {
      form.current?.reset();
      setFailed(false);
    }
    setOpen(next);
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    const next = String(new FormData(event.currentTarget).get('photo-credit'));
    setFailed(false);
    setSaving(true);
    try {
      await saveCredit();
      setCredit(next);
      setOpen(false);
    } catch {
      setFailed(true);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Cluster>
      <span id="saved-credit" role="status">
        Photograph by {credit}
      </span>
      <Dialog
        id="edit-credit"
        title="Edit photo credit"
        trigger="Edit credit"
        triggerProps={{ variant: 'secondary' }}
        dismissible={false}
        open={open}
        onOpenChange={changeOpen}
      >
        <form ref={form} onSubmit={save}>
          <Field>
            <label htmlFor="photo-credit">Photographer</label>
            <Input
              id="photo-credit"
              name="photo-credit"
              defaultValue={credit}
              required
              readOnly={saving}
            />
            <small role="alert" hidden={!failed}>
              Could not save the photo credit. Try again.
            </small>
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
