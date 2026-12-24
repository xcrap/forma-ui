import { Stat, StatGroup } from '@forma-ui/react';

export default function Example() {
  return (
    <StatGroup label="Goals of this quarter" columns={2}>
      <Stat
        label="Subscribers"
        value="8,420"
        target={{ value: 8420, max: 10000, label: '84% of 10,000' }}
      />
      <Stat
        label="Copies returned"
        value="310"
        target={{ value: 310, max: 400, label: '310 of at most 400', tone: 'warning' }}
      />
    </StatGroup>
  );
}
