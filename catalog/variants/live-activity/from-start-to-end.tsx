import { useEffect, useState } from 'react';
import {
  Button,
  LiveActivity,
  LiveActivityItem,
  Progress,
  RollingNumber,
  Stack,
} from 'formafui/react';

export default function Example() {
  const [share, setShare] = useState<number>();
  const isAdding = share !== undefined && share < 1;
  useEffect(() => {
    if (!isAdding) return;
    // Stands in for the answers of your server.
    const timer = setInterval(() => setShare((share = 0) => Math.min(1, share + 0.12)), 500);
    return () => clearInterval(timer);
  }, [isAdding]);
  const stop = () => setShare(undefined);
  return (
    <Stack style={{ '--fui-stack-gap': '1.5rem', justifyItems: 'center' }}>
      <LiveActivity aria-label="Photos">
        {isAdding && (
          <LiveActivityItem
            key="adding"
            leading={<Progress layout="ring" value={share} aria-label="Photos added" />}
            label="Adding 18 photos"
            value={<RollingNumber value={share} format={{ style: 'percent' }} />}
            note="You can go on writing"
            actions={
              <Button appearance="soft" onClick={stop}>
                Cancel
              </Button>
            }
          />
        )}
        {/* One ends as the other begins, so it is one pill that changes. */}
        {share === 1 && (
          <LiveActivityItem
            key="added"
            tone="success"
            label="18 photos added"
            note="They are at the end of the story"
            actions={
              <>
                <Button appearance="soft" onClick={stop}>
                  Undo
                </Button>
                <Button onClick={stop}>Done</Button>
              </>
            }
          />
        )}
      </LiveActivity>
      <Button variant="secondary" onClick={() => setShare(0)}>
        Add 18 photos
      </Button>
    </Stack>
  );
}
