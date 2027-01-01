import { useState } from 'react';
import { Stack, Text, Wheel, WheelColumn } from 'formafui/react';

const two = (number: number) => String(number).padStart(2, '0');

export default function Example() {
  const [hours, setHours] = useState(1);
  const [minutes, setMinutes] = useState(25);
  const end = (18 + hours) * 60 + minutes;
  return (
    <Stack style={{ gap: 'var(--fui-space-5)', justifyItems: 'center' }}>
      <Wheel legend="Bake for" band>
        <WheelColumn
          label="Hours"
          name="hours"
          unit="h"
          value={hours}
          onValueChange={(value) => setHours(Number(value))}
        >
          {Array.from({ length: 10 }, (_, hour) => (
            <option key={hour}>{hour}</option>
          ))}
        </WheelColumn>
        <WheelColumn
          label="Minutes"
          name="minutes"
          unit="min"
          loop
          value={minutes}
          onValueChange={(value) => setMinutes(Number(value))}
        >
          {Array.from({ length: 12 }, (_, step) => (
            <option key={step}>{step * 5}</option>
          ))}
        </WheelColumn>
      </Wheel>
      <Text as="output" size="sm" tone="muted" aria-live="off">
        In at 18:00, ready at {two(Math.floor(end / 60) % 24)}:{two(end % 60)}
      </Text>
    </Stack>
  );
}
