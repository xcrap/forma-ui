import { useState } from 'react';
import { Button, Cluster, Dialog, DialogClose, Dropdown, Field, Input } from '@forma-ui/react';

export default function Example() {
  const [title, setTitle] = useState('Harbor lights');
  const [renaming, setRenaming] = useState(false);
  return (
    <Cluster>
      <strong>{title}</strong>
      <Dropdown
        id="story-actions"
        label="Story actions"
        triggerProps={{ variant: 'secondary' }}
        items={[
          { value: 'rename', label: 'Rename story…' },
          { value: 'open', label: 'Open the editor', href: '/components/editor/' },
        ]}
        onSelect={(value) => value === 'rename' && setRenaming(true)}
      />
      <Dialog
        id="rename-story"
        title="Rename story"
        open={renaming}
        onOpenChange={setRenaming}
        dismissible={false}
      >
        <form
          method="dialog"
          onSubmit={(event) =>
            setTitle(String(new FormData(event.currentTarget).get('story-title')))
          }
        >
          <Field>
            <label htmlFor="story-title">Title</label>
            <Input id="story-title" name="story-title" defaultValue={title} required />
          </Field>
          <Cluster align="end">
            <DialogClose variant="secondary">Cancel</DialogClose>
            <Button type="submit">Rename</Button>
          </Cluster>
        </form>
      </Dialog>
    </Cluster>
  );
}
