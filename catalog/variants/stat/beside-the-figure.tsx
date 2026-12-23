import { Stat, StatGroup } from '@forma-ui/react';

export default function Example() {
  return (
    <StatGroup label="Edition finances" columns={2}>
      <Stat
        layout="split"
        label="Subscription income"
        value="€18,400"
        change={{ value: '+6.1%', direction: 'up', tone: 'success', period: 'from October' }}
        trend={[14.2, 14.8, 15.1, 15.9, 16.4, 16.2, 17.3, 18.4]}
        trendLabel="Monthly income over eight months, from €14,200 to €18,400"
      />
      <Stat
        layout="split"
        label="Print costs"
        value="€6,120"
        change={{ value: '+9.8%', direction: 'up', tone: 'danger', period: 'from October' }}
        trend={[4.9, 5.2, 5.1, 5.4, 5.2, 5.5, 5.6, 6.1]}
        trendVariant="bars"
        trendLabel="Monthly print costs over eight months, from €4,900 to €6,120"
      />
    </StatGroup>
  );
}
