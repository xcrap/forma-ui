import { useState } from 'react';
import {
  Avatar,
  Button,
  Cluster,
  LiveActivity,
  LiveActivityItem,
  Stack,
  Timer,
} from 'formafui/react';

export default function Example() {
  const [on, setOn] = useState({ call: true, rest: true });
  const [muted, setMuted] = useState(false);
  const [length, setLength] = useState(300);
  const call = {
    layout: 'inline',
    count: 'up',
    duration: 3600,
    left: 3348,
    running: true,
  } as const;
  const rest = { duration: length, left: 200, running: true } as const;
  return (
    <Stack style={{ '--fui-stack-gap': '1.5rem', justifyItems: 'center' }}>
      <LiveActivity aria-label="Call and break">
        {on.call && (
          <LiveActivityItem
            key="call"
            leading={<Avatar name="Inês Moura" tone="iris" />}
            label="Inês Moura"
            value={<Timer aria-label="Call" {...call} />}
            note="Photographer, on the phone"
            actions={
              <>
                <Button appearance="soft" aria-pressed={muted} onClick={() => setMuted(!muted)}>
                  Mute
                </Button>
                <Button
                  appearance="soft"
                  tone="danger"
                  onClick={() => setOn({ ...on, call: false })}
                >
                  End call
                </Button>
              </>
            }
          />
        )}
        {on.rest && (
          <LiveActivityItem
            key="rest"
            style={{ '--fui-live-activity-width': '15rem' }}
            leading={<Timer layout="inline" {...rest} />}
            label="Break"
            value={<Timer layout="inline" {...rest} />}
            actions={
              <>
                <Button appearance="soft" onClick={() => setLength(length + 60)}>
                  +1 min
                </Button>
                <Button appearance="soft" onClick={() => setOn({ ...on, rest: false })}>
                  End
                </Button>
              </>
            }
          >
            {/* A Timer has the same parts, so it takes their place here. */}
            <Timer size="sm" label="Break" {...rest} />
          </LiveActivityItem>
        )}
      </LiveActivity>
      <Cluster>
        <Button variant="secondary" onClick={() => setOn({ ...on, call: true })}>
          Call Inês
        </Button>
        {/* The newest one speaks, and the one before it stands beside it. */}
        <Button variant="secondary" onClick={() => setOn({ ...on, rest: true })}>
          Take a break
        </Button>
      </Cluster>
    </Stack>
  );
}
