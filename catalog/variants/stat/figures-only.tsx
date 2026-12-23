import { Stat, StatGroup } from '@forma-ui/react';

export default function Example() {
  return (
    <StatGroup label="Production queue">
      <Stat
        size="sm"
        label="In review"
        value="14"
        change={{ value: '+2', direction: 'up', period: 'since Monday' }}
      />
      <Stat
        size="sm"
        label="Waiting for photographs"
        value="5"
        change={{ value: '−3', direction: 'down', tone: 'success', period: 'since Monday' }}
      />
      <Stat
        size="sm"
        label="Past their deadline"
        value="0"
        change={{
          value: 'No change',
          direction: 'flat',
          directionLabel: 'Level',
          period: 'since Monday',
        }}
      />
    </StatGroup>
  );
}
