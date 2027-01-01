import { useState } from 'react';
import { Stack, Text, Wheel, WheelColumn } from 'formafui/react';

const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export default function Example() {
  const [day, setDay] = useState('Thursday');
  const [time, setTime] = useState('9:00');
  return (
    <Stack style={{ gap: 'var(--fui-space-5)', justifyItems: 'center' }}>
      <Wheel legend="Remind me on">
        <WheelColumn label="Day" name="day" loop value={day} onValueChange={setDay}>
          {days.map((name) => (
            <option key={name}>{name}</option>
          ))}
        </WheelColumn>
        <WheelColumn label="Part of the day" name="part" value={time} onValueChange={setTime}>
          <option value="9:00">morning</option>
          <option value="12:00">noon</option>
          <option value="15:00">afternoon</option>
          <option value="19:00">evening</option>
        </WheelColumn>
      </Wheel>
      <Text as="output" size="sm" tone="muted" aria-live="off">
        Every {day} at {time}
      </Text>
    </Stack>
  );
}
