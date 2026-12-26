import { useState } from 'react';
import { Composer, SelectMenu, Stack } from 'formafui/react';

export default function Example() {
  const [reply, setReply] = useState('');
  return (
    <Stack style={{ inlineSize: '27rem', maxInlineSize: '100%' }}>
      <Composer
        label="Reply to the desk"
        placeholder="Write your reply…"
        sendLabel="Post reply"
        actions={
          <SelectMenu
            search="never"
            name="desk"
            aria-label="Destination desk"
            defaultValue="Photography"
            options={[
              { value: 'Photography', label: 'Photography' },
              { value: 'Copy desk', label: 'Copy desk' },
            ]}
          />
        }
        onSend={(text, fields, form) => {
          setReply(String(fields.get('desk')) + ' · ' + text);
          form.reset();
        }}
      />
      <p role="status">{reply}</p>
    </Stack>
  );
}
