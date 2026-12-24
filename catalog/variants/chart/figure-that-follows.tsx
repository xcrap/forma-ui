import { useState } from 'react';
import { Chart, Stack, Stat } from '@forma-ui/react';

const days = [
  { label: 'Monday', value: 1980 },
  { label: 'Tuesday', value: 1912 },
  { label: 'Wednesday', value: 2140 },
  { label: 'Thursday', value: 2064 },
  { label: 'Today', value: 2406, highlight: true },
];
const euros = { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 } as const;

export default function Example() {
  const [read, setRead] = useState(-1);
  const day = days.at(read)!;
  return (
    <Stack>
      <Stat
        label="Everyday account"
        size="lg"
        value={new Intl.NumberFormat('en', euros).format(day.value)}
        help={day.label}
      />
      <Chart
        title="Balance this week"
        variant="line"
        density="compact"
        scale="fit"
        readout="none"
        table="focus"
        focusable
        format={euros}
        labelHeading="Day"
        valueHeading="Balance"
        data={days}
        onPointChange={(_, index) => setRead(index)}
      />
    </Stack>
  );
}
