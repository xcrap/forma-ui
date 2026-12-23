import { useState } from 'react';
import { AlertDialog, Dropdown, Icon } from '@forma-ui/react';

export default function Example() {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <Dropdown id="story-actions" label="Story actions" triggerProps={{ variant: 'secondary' }}>
        <a href="/examples/html/?status=draft">
          <Icon name="folder-open" /> Open in the desk
        </a>
        <button type="button" data-tone="danger" onClick={() => setOpen(true)}>
          <Icon name="trash-2" /> Unpublish story
        </button>
      </Dropdown>
      <AlertDialog
        id="unpublish-story"
        tone="danger"
        open={open}
        onOpenChange={setOpen}
        title="Unpublish “Working the black sand”?"
        description="Readers see a notice in its place. You can publish it again at any time."
        confirmLabel="Unpublish"
        cancelLabel="Keep it online"
      />
    </div>
  );
}
