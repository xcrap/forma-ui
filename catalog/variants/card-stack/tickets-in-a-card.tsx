import {
  Card,
  CardBody,
  CardHeader,
  CardStack,
  CardStackItem,
  CardTitle,
  Description,
} from 'formafui/react';

export default function Example() {
  return (
    <Card layout="panel">
      <CardHeader>
        <CardTitle>Saturday on Pico</CardTitle>
        <Description>Three tickets for two people.</Description>
      </CardHeader>
      <CardBody>
        <CardStack
          label="Tickets"
          style={{ '--fui-card-stack-height': '8.5rem', '--fui-card-stack-peek': '3rem' }}
        >
          <CardStackItem
            value="ferry"
            tone="info"
            title="Ferry to Madalena"
            detail="09:15"
            facts={[
              { label: 'Pier', value: '2' },
              { label: 'Seats', value: '14, 15' },
            ]}
          />
          <CardStackItem
            value="museum"
            tone="success"
            title="Whale museum"
            detail="11:30"
            facts={[
              { label: 'Entrance', value: 'West' },
              { label: 'Guests', value: '2' },
            ]}
          />
          <CardStackItem
            value="caves"
            tone="warning"
            title="Lava caves"
            detail="15:00"
            facts={[
              { label: 'Meet at', value: 'Visitor center' },
              { label: 'Guests', value: '2' },
            ]}
          />
        </CardStack>
      </CardBody>
    </Card>
  );
}
