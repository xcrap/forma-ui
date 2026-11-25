import { useState } from 'react';
import { Composer, Select, Stack } from '@forma-ui/react';

export default function Example() {
  const [reply, setReply] = useState('');
  return (
    <Stack style={{ inlineSize: '27rem', maxInlineSize: '100%' }}>
      <Composer
        label="Reply to the desk"
        placeholder="Write your reply…"
        sendLabel="Post reply"
        actions={
          <Select name="desk" aria-label="Destination desk" defaultValue="Photography">
            <option>Photography</option>
            <option>Copy desk</option>
          </Select>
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
