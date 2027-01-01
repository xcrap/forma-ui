import { useState } from 'react';
import { Button, Cluster, Wheel, WheelColumn } from 'formafui/react';

const hours = [12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22];

export default function Example() {
  const [status, setStatus] = useState('Closed from 15 to 18.');
  return (
    <form
      data-fui="stack"
      style={{ inlineSize: '22rem', maxInlineSize: '100%', gap: 'var(--fui-space-8)' }}
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        setStatus(`Booked for ${data.get('hour')}:${data.get('minute')}.`);
      }}
    >
      <Wheel legend="A table for two at">
        <WheelColumn label="Hour" name="hour" sign=":" defaultValue={19}>
          {hours.map((hour) => (
            <option key={hour} disabled={hour > 14 && hour < 18}>
              {hour}
            </option>
          ))}
        </WheelColumn>
        <WheelColumn label="Minute" name="minute" loop defaultValue="30">
          <option>00</option>
          <option>15</option>
          <option>30</option>
          <option>45</option>
        </WheelColumn>
      </Wheel>
      <Cluster align="between">
        <span data-fui="text" data-size="sm" data-tone="muted" role="status">
          {status}
        </span>
        <Cluster>
          <Button type="reset" appearance="ghost">
            Reset
          </Button>
          <Button type="submit">Book</Button>
        </Cluster>
      </Cluster>
    </form>
  );
}
