import { useState } from 'react';
import { RollingNumber, Segmented, Stack, Stat, StatGroup } from 'formafui/react';

const periods = {
  today: [987, 24, 0.93],
  week: [6480, 96, 0.88],
  month: [24210, 371, 0.91],
} as const;

export default function Example() {
  const [period, setPeriod] = useState<keyof typeof periods>('today');
  const [sales, orders, sameDay] = periods[period];
  return (
    <Stack style={{ '--fui-stack-gap': '1.5rem' }}>
      <Segmented
        size="sm"
        legend="Period"
        hideLegend
        value={period}
        onValueChange={setPeriod}
        options={[
          { value: 'today', label: 'Today' },
          { value: 'week', label: 'Week' },
          { value: 'month', label: 'Month' },
        ]}
      />
      <StatGroup label="The shop" columns={3}>
        <Stat
          label="Sales"
          value={
            <RollingNumber
              value={sales}
              format={{ style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }}
            />
          }
          help="Without tax"
        />
        <Stat label="Orders" value={<RollingNumber value={orders} />} help="Paid ones only" />
        <Stat
          label="Sent the same day"
          value={<RollingNumber value={sameDay} format={{ style: 'percent' }} />}
          help="Ordered before noon"
        />
      </StatGroup>
    </Stack>
  );
}
