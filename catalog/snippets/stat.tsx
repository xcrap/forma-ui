import { Stat, StatGroup } from '@forma-ui/react';

export default function Example() {
  return (
    <StatGroup label="The desk this week">
      <Stat
        label="Readers"
        value="48,210"
        change={{ value: '+12.4%', direction: 'up', tone: 'success', period: 'vs last week' }}
        trend={[31, 34, 33, 37, 36, 40, 39, 38, 42, 41, 43, 48]}
        trendLabel="Readers per week over 12 weeks, from 31,000 to 48,000"
      />
      <Stat
        label="Average read"
        value="4.2"
        unit="min"
        change={{ value: '+0.3', direction: 'up', tone: 'success', period: 'vs last week' }}
        trend={[3.6, 3.8, 3.7, 3.7, 3.9, 3.8, 4, 4.1, 3.9, 4, 3.9, 4.2]}
        trendLabel="Average read per week over 12 weeks, from 3.6 to 4.2 minutes"
      />
      <Stat
        label="Corrections"
        value="3"
        change={{ value: '−4', direction: 'down', tone: 'success', period: 'vs last week' }}
        trend={[5, 8, 6, 9, 7, 6, 8, 5, 6, 4, 7, 3]}
        trendVariant="bars"
        trendLabel="Corrections per week over 12 weeks, down from 5 to 3"
      />
      <Stat
        label="Unsubscribes"
        value="96"
        change={{ value: '+18', direction: 'up', tone: 'danger', period: 'vs last week' }}
        trend={[62, 58, 71, 66, 60, 74, 69, 73, 70, 81, 78, 96]}
        trendVariant="bars"
        trendLabel="Unsubscribes per week over 12 weeks, from 62 to 96"
      />
    </StatGroup>
  );
}
