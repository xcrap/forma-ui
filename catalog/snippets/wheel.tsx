import { useState } from 'react';
import { Stack, Text, Wheel, WheelColumn } from 'formafui/react';

const bedtime = 23 * 60;
const two = (number: number) => String(number).padStart(2, '0');
const count = (number: number, word: string) =>
  number ? `${number} ${word}${number === 1 ? '' : 's'}` : '';

export default function Example() {
  const [hour, setHour] = useState('06');
  const [minute, setMinute] = useState('40');
  const sleep = (Number(hour) * 60 + Number(minute) - bedtime + 1440) % 1440;
  const parts = [count(Math.floor(sleep / 60), 'hour'), count(sleep % 60, 'minute')];
  return (
    <Stack style={{ gap: 'var(--fui-space-6)', justifyItems: 'center' }}>
      <Wheel legend="Wake me at" size="lg">
        <WheelColumn label="Hour" name="hour" loop sign=":" value={hour} onValueChange={setHour}>
          {Array.from({ length: 24 }, (_, hour) => (
            <option key={hour}>{two(hour)}</option>
          ))}
        </WheelColumn>
        <WheelColumn label="Minute" name="minute" loop value={minute} onValueChange={setMinute}>
          {Array.from({ length: 12 }, (_, step) => (
            <option key={step}>{two(step * 5)}</option>
          ))}
        </WheelColumn>
      </Wheel>
      <Text as="output" size="sm" tone="muted" aria-live="off">
        {parts.filter(Boolean).join(' and ') || 'No time'} of sleep
      </Text>
    </Stack>
  );
}
