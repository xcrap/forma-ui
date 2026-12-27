import { useState } from 'react';
import { Button, Cluster, RollingText, Stack, Timer } from 'formafui/react';

export default function Example() {
  const [running, setRunning] = useState(false);
  const [duration, setDuration] = useState(600);
  return (
    <Stack style={{ '--fui-stack-gap': '1.5rem', justifyItems: 'center' }}>
      <Timer
        label="Focus"
        duration={duration}
        left={400}
        running={running}
        onRunningChange={setRunning}
      />
      <Cluster>
        <Button style={{ minInlineSize: '5rem' }} onClick={() => setRunning(!running)}>
          <RollingText>{running ? 'Pause' : 'Start'}</RollingText>
        </Button>
        <Button variant="secondary" onClick={() => setDuration(duration + 60)}>
          +1 min
        </Button>
      </Cluster>
    </Stack>
  );
}
