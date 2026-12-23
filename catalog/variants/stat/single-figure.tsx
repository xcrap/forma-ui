import { Card, Stat } from '@forma-ui/react';

export default function Example() {
  return (
    <Card>
      <Stat
        size="lg"
        label="Copies sold, Atlantic edition"
        value="12,840"
        change={{
          value: '+1,120',
          direction: 'up',
          tone: 'success',
          period: 'from the spring edition',
        }}
        help="Counted on 30 November, after shop returns."
        trend={[7.9, 8.4, 8.1, 9.2, 9.6, 10.8, 10.4, 11.7, 12.8]}
        trendLabel="Copies sold over nine editions, from 7,900 to 12,840"
      />
    </Card>
  );
}
