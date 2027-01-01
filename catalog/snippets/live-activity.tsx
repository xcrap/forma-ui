import { useState } from 'react';
import { Button, LiveActivity, LiveActivityItem, Progress, RollingText } from 'formafui/react';

export default function Example() {
  const [adding, setAdding] = useState(true);
  const [paused, setPaused] = useState(false);
  return (
    <LiveActivity aria-label="Going on">
      {adding && (
        <LiveActivityItem
          leading={<Progress layout="ring" value={0.64} aria-label="Photos added" />}
          label={paused ? 'Photos paused' : 'Adding 18 photos'}
          value="64%"
          note={paused ? '11 done, 7 are waiting' : '11 done, about 20 seconds left'}
          actions={
            <>
              <Button appearance="soft" onClick={() => setPaused(!paused)}>
                <RollingText>{paused ? 'Go on' : 'Pause'}</RollingText>
              </Button>
              <Button appearance="soft" onClick={() => setAdding(false)}>
                Cancel
              </Button>
            </>
          }
        />
      )}
      {/* Shows while nothing else is going on. */}
      <LiveActivityItem
        rest
        label="Saved"
        heading="Everything is saved"
        note="Last change at 14:02"
        actions={
          <Button
            appearance="soft"
            onClick={() => {
              setPaused(false);
              setAdding(true);
            }}
          >
            Add 18 photos
          </Button>
        }
      />
    </LiveActivity>
  );
}
