import { Stat, StatGroup } from 'formafui/react';

export default function Example() {
  return (
    <StatGroup label="Orders this week" appearance="framed">
      <Stat
        label="New orders"
        value="42"
        change={{ value: '+6', direction: 'up', tone: 'success', period: 'vs last week' }}
        href="/examples/html/"
        selected
      />
      <Stat
        label="Waiting for payment"
        value="7"
        change={{ value: '−2', direction: 'down', tone: 'success', period: 'vs last week' }}
        href="/examples/html/?status=draft"
      />
      <Stat
        label="Sent back"
        value="1"
        change={{ value: '0', direction: 'flat', period: 'vs last week' }}
        href="/examples/html/?status=published"
      />
    </StatGroup>
  );
}
