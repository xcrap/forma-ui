import { useState } from 'react';
import { Button, Composer, Icon, Stack } from '@forma-ui/react';
export default function Example() {
  const [attached, setAttached] = useState(true);
  const [confirmed, setConfirmed] = useState('');
  return (
    <Stack style={{ inlineSize: '30rem', maxInlineSize: '100%' }}>
      <Composer
        label="Cover feedback"
        variant="input"
        placeholder="Describe the requested change…"
        rows={3}
        maxRows={5}
        maxLength={280}
        header={
          <>
            <div data-part="proof" hidden={!attached}>
              <img
                src="/examples/html/art/sunset.webp"
                alt="An orange sky on the Pico cover proof"
                width={72}
                height={48}
              />
              <div>
                <strong>Cover proof</strong>
                <small>Pico · Issue 12</small>
              </div>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                iconOnly
                aria-label="Remove cover proof"
                onClick={() => setAttached(false)}
              >
                <Icon name="x" />
              </Button>
            </div>
            <Button
              hidden={attached}
              data-restore-proof=""
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => setAttached(true)}
            >
              Restore cover proof
            </Button>
          </>
        }
        actionsLeading={<small data-part="character-count">0 / 280</small>}
        sendLabel="Submit feedback"
        onSend={(text, _data, form) => {
          setConfirmed((attached ? 'Cover proof · ' : '') + text);
          form.reset();
        }}
      />
      <p role="status">{confirmed}</p>
    </Stack>
  );
}
