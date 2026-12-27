import { useState } from 'react';
import { RollingNumber, Segmented, Stack, Text } from 'formafui/react';

export default function Example() {
  const [time, setTime] = useState('08:45');
  return (
    <Stack>
      <div>
        <Text size="sm" tone="muted">
          Next ferry
        </Text>
        <RollingNumber size="md" dateTime={time}>
          {time}
        </RollingNumber>
      </div>
      <Segmented
        legend="Harbor"
        hideLegend
        value={time}
        onValueChange={setTime}
        options={[
          { value: '08:45', label: 'Horta' },
          { value: '09:30', label: 'Madalena' },
          { value: '17:45', label: 'Velas' },
        ]}
      />
    </Stack>
  );
}
