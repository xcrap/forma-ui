import { Chart, Stack, Stat } from '@forma-ui/react';

export default function Example() {
  return (
    <Stack>
      <Stat
        id="everyday-account"
        label="Everyday account"
        size="lg"
        value={<span data-chart-value="">€2,406</span>}
        help={<span data-chart-label="">Today</span>}
      />
      <Chart
        title="Balance this week"
        variant="line"
        density="compact"
        scale="fit"
        readout="none"
        readoutTarget="everyday-account"
        table="focus"
        focusable
        format={{ style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }}
        labelHeading="Day"
        valueHeading="Balance"
        data={[
          { label: 'Monday', value: 1980 },
          { label: 'Tuesday', value: 1912 },
          { label: 'Wednesday', value: 2140 },
          { label: 'Thursday', value: 2064 },
          { label: 'Today', value: 2406, highlight: true },
        ]}
      />
    </Stack>
  );
}
