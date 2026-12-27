import { useState } from 'react';
import { Button, Cluster, RollingText, Stack, Timer } from 'formafui/react';

const steps = [
  { label: 'Bloom', duration: 40, note: '60 g water' },
  { label: 'Pour', duration: 75, note: '240 g water' },
  { label: 'Drain', duration: 50, note: 'Do not stir' },
];

export default function Example() {
  const [running, setRunning] = useState(false);
  const [round, setRound] = useState(0);
  const [current, setCurrent] = useState(0);
  const isOver = current === steps.length;
  function press() {
    if (!isOver) return setRunning(!running);
    // Another key is a fresh timer.
    setRound(round + 1);
    setCurrent(0);
    setRunning(false);
  }
  return (
    <Stack style={{ '--fui-stack-gap': '1.75rem', justifyItems: 'center' }}>
      <Cluster
        style={{
          '--fui-cluster-gap': '0.75rem',
          '--fui-timer-size': '8rem',
          justifyContent: 'center',
        }}
      >
        {steps.map((step, index) => (
          <Timer
            {...step}
            key={step.label + round}
            size="sm"
            face="dots"
            running={running && index === current}
            onDone={() => setCurrent(index + 1)}
          />
        ))}
      </Cluster>
      <Button style={{ minInlineSize: '5rem' }} onClick={press}>
        <RollingText>{isOver ? 'Again' : running ? 'Pause' : 'Start'}</RollingText>
      </Button>
    </Stack>
  );
}
