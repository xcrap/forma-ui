import { useState } from 'react';
import { Composer, Icon, Stack } from '@forma-ui/react';
export default function Example() {
  const [sent, setSent] = useState('');
  return (
    <Stack style={{ inlineSize: '28rem', maxInlineSize: '100%' }}>
      <Composer
        inline
        hideLabel
        label="Reply"
        placeholder="Reply to the photo desk…"
        submitKey="enter"
        clearLabel={false}
        maxRows={4}
        attachments={{ name: 'proof', label: 'Attach a proof', icon: <Icon name="paperclip" /> }}
        sendLabel="Send reply"
        sendIcon={<Icon name="send" />}
        onSend={(text, data, form) => {
          const file = data.get('proof');
          setSent(text + (file instanceof File && file.name ? ' · ' + file.name : ''));
          form.reset();
        }}
      />
      <small data-part="description">Enter sends. Shift + Enter adds a line.</small>
      <p role="status">{sent}</p>
    </Stack>
  );
}
