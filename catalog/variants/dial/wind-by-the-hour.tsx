import { useState } from 'react';
import { Dial, Slider, Stack } from 'formafui/react';

// Knots for every hour from 6 to 21.
const forecast = [6, 7, 7, 9, 12, 14, 15, 17, 18, 22, 27, 31, 29, 24, 16, 11];

export default function Example() {
  const [hour, setHour] = useState(14);
  return (
    <Stack style={{ '--fui-stack-gap': '1.5rem', inlineSize: '15rem', maxInlineSize: '100%' }}>
      <Dial
        size="lg"
        sweep="half"
        face="line"
        scale={4}
        label="Wind at the pier"
        value={forecast[hour - 6]!}
        max={40}
        unit="knots"
        style={{ justifySelf: 'center' }}
      />
      <Slider
        label="Today at"
        min={6}
        max={21}
        value={hour}
        onValueChange={setHour}
        format={(value) => `${value}:00`}
      />
    </Stack>
  );
}
