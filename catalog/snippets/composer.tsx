import { useState } from 'react';
import { Button, Composer, Icon, Popover, Stack } from '@forma-ui/react';

export default function Example() {
  const [notes, setNotes] = useState<string[]>([]);
  return (
    <Stack style={{ inlineSize: '30rem', maxInlineSize: '100%' }}>
      <Composer
        label="Editorial note"
        hideLabel
        placeholder="Write a note for the editorial desk…"
        name="note"
        rows={2}
        maxRows={6}
        attachments={{
          name: 'files',
          label: 'Attach files',
          multiple: true,
          icon: <Icon name="paperclip" />,
        }}
        actionsLeading={
          <>
            <Button
              size="sm"
              variant="ghost"
              data-part="icon-action"
              data-insert="Please review: "
              aria-label="Insert review request"
              title="Insert review request"
            >
              <Icon name="slash" />
            </Button>
            <Popover
              trigger={<Icon name="sliders-horizontal" label="Delivery options" />}
              label="Delivery options"
            >
              <label>
                <input type="checkbox" name="priority" value="urgent" /> Mark as urgent
              </label>
            </Popover>
          </>
        }
        clearLabel="Clear draft"
        clearIcon={<Icon name="rotate-ccw" />}
        sendLabel="Send note"
        sendIcon={<Icon name="send" />}
        onSend={(text, fields, form) => {
          const files = fields
            .getAll('files')
            .filter((file): file is File => file instanceof File && !!file.name);
          const note = [
            fields.has('priority') ? 'Urgent' : null,
            text,
            ...files.map((file) => file.name),
          ]
            .filter(Boolean)
            .join(' · ');
          setNotes((current) => [...current, note]);
          form.reset();
        }}
      />
      <ol data-part="sent-messages" aria-label="Editorial notes" aria-live="polite">
        {notes.map((note, i) => (
          <li key={i}>{note}</li>
        ))}
      </ol>
    </Stack>
  );
}
