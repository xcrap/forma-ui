import { useState } from 'react';
import { Button, Card, CardBody, CardHeader, CardTitle, Dial, RollingText } from 'formafui/react';

const wait = (time: number) => new Promise((resolve) => setTimeout(resolve, time));
const results = [
  { up: 64, down: 312, delay: 14, text: 'About as usual' },
  { up: 92, down: 438, delay: 9, text: 'Faster than usual' },
];

export default function Example() {
  const [round, setRound] = useState(0);
  const [{ up, down, delay, text }, setSpeed] = useState(results[0]!);

  // Stands in for a server that says how fast it is while it measures.
  async function measure() {
    const result = results[(round + 1) % 2]!;
    setRound(round + 1);
    setSpeed({ up: 0, down: 0, delay: 0, text: 'Connecting' });
    await wait(700);
    for (const share of [0.42, 0.7, 0.62, 0.86, 1]) {
      setSpeed({
        up: Math.round(result.up * share),
        down: Math.round(result.down * share),
        delay: result.delay,
        text: 'Measuring',
      });
      await wait(300);
    }
    setSpeed(result);
  }
  return (
    <Card layout="panel" fullWidth>
      <CardHeader
        actions={
          <Button variant="secondary" size="sm" onClick={measure}>
            Measure again
          </Button>
        }
      >
        <CardTitle>Upload speed</CardTitle>
      </CardHeader>
      <CardBody>
        <div data-part="speeds">
          <Dial
            size="lg"
            scale={4}
            label="Upload"
            hideLabel
            value={up}
            unit="Mbps"
            help={<RollingText>{text}</RollingText>}
            parts={{ help: { role: 'status' } }}
          />
          <Dial size="sm" label="Download" value={down} max={500} unit="Mbps" />
          <Dial size="sm" label="Response" value={delay} max={60} unit="ms" />
        </div>
      </CardBody>
    </Card>
  );
}
