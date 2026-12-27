import { useState } from 'react';
import { Button, Cluster, RollingNumber, RollingText, Stack, Text } from 'formafui/react';

const totals = [986.5, 1023.7, 1149.7, 1161.4];
const lines = ['24 orders today', '€37.20 received', '€126.00 received', '€11.70 received'];

export default function Example() {
  const [count, setCount] = useState(0);
  const go = (step: number) =>
    setCount((now) => Math.min(Math.max(now + step, 0), totals.length - 1));
  return (
    <Stack style={{ inlineSize: '24rem', maxInlineSize: '100%' }}>
      <div>
        <Text size="sm" tone="muted">
          Balance
        </Text>
        <RollingNumber
          size="lg"
          emphasis="whole"
          value={totals[count]!}
          format={{ style: 'currency', currency: 'EUR' }}
        />
        <Text size="sm" tone="muted" role="status">
          <RollingText>{lines[count]}</RollingText>
        </Text>
      </div>
      <Cluster>
        <Button onClick={() => go(1)}>Take a payment</Button>
        <Button variant="secondary" onClick={() => go(-1)}>
          Undo
        </Button>
      </Cluster>
    </Stack>
  );
}
