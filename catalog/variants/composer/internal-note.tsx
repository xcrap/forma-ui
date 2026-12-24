import { useState } from 'react';
import { Composer, Stack } from '@forma-ui/react';

const people = [
  { value: 'Ana Freitas', detail: 'Editor' },
  { value: 'João Costa', detail: 'Photography' },
  { value: 'Leonor Melo', detail: 'Copy desk' },
  { value: 'Marta Rocha', detail: 'Maps' },
];

export default function Example() {
  const [note, setNote] = useState('');
  return (
    <Stack style={{ inlineSize: '28rem', maxInlineSize: '100%' }}>
      <Composer
        label="Note for the team"
        hideLabel
        name="note"
        tone="warning"
        size="sm"
        placeholder="Only the team reads this. Type @ to name someone."
        mentions={{ '@': people }}
        clearLabel={false}
        sendLabel="Add note"
        onSend={(text, _data, form) => {
          setNote(text);
          form.reset();
        }}
      />
      <p role="status">{note}</p>
    </Stack>
  );
}
