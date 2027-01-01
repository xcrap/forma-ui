import { useRef, useState } from 'react';
import { Button, Icon, LiveActivity, LiveActivityItem, Progress } from 'formafui/react';

export default function Example() {
  const [state, setState] = useState<'saved' | 'saving' | 'failed'>('saved');
  const tries = useRef(0);
  const save = () => {
    if (state === 'saving') return;
    setState('saving');
    // Stands in for a request to your server, which answers the second time.
    setTimeout(() => setState(++tries.current % 2 ? 'failed' : 'saved'), 1400);
  };
  return (
    <header style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.75rem' }}>
      <strong>Harbor notes</strong>
      <LiveActivity aria-label="Draft" style={{ flex: '1 1 7rem', inlineSize: 'auto' }}>
        {/* Without a panel it is a line to read. */}
        {state === 'saving' && (
          <LiveActivityItem key="saving" leading={<Progress layout="ring" />} label="Saving" />
        )}
        {state === 'failed' && (
          <LiveActivityItem
            key="failed"
            tone="danger"
            leading={<Icon name="circle-alert" />}
            label="Not saved"
            note="The newsroom could not be reached. Your text is safe on this computer."
            actions={<Button onClick={save}>Try again</Button>}
          />
        )}
        <LiveActivityItem key="saved" rest label="Saved" />
      </LiveActivity>
      <Button variant="secondary" size="sm" onClick={save}>
        Save
      </Button>
    </header>
  );
}
