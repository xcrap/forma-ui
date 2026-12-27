import { useState } from 'react';
import { Button, Cluster, RollingText, Segmented, Stack, Timer } from 'formafui/react';

export default function Example() {
  const [count, setCount] = useState<'down' | 'up'>('down');
  const [running, setRunning] = useState(false);
  const [duration, setDuration] = useState(45);
  return (
    <Stack style={{ '--fui-stack-gap': '1.5rem', justifyItems: 'center' }}>
      <Segmented
        size="sm"
        legend="Show"
        hideLegend
        value={count}
        onValueChange={setCount}
        options={[
          { value: 'down', label: 'Time left' },
          { value: 'up', label: 'Time rested' },
        ]}
      />
      <Timer
        face="line"
        label="Rest"
        note="Set 3 of 5 is next"
        count={count}
        duration={duration}
        left={30}
        running={running}
        onRunningChange={setRunning}
      />
      <Cluster>
        <Button style={{ minInlineSize: '5rem' }} onClick={() => setRunning(!running)}>
          <RollingText>{running ? 'Pause' : 'Start'}</RollingText>
        </Button>
        <Button variant="secondary" onClick={() => setDuration(duration + 15)}>
          +15 sec
        </Button>
      </Cluster>
    </Stack>
  );
}
