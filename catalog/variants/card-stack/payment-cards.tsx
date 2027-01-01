import { useState } from 'react';
import { CardStack, CardStackItem, Stack, Text } from 'formafui/react';

const cards = [
  { value: 'Savings', detail: 'Debit', figure: '€8,240', number: '1186', expires: '11/29' },
  {
    value: 'Travel',
    detail: 'Credit',
    figure: '€312',
    number: '7350',
    expires: '03/28',
    tone: 'info',
  },
  {
    value: 'Everyday',
    detail: 'Debit',
    figure: '€1,460',
    number: '4021',
    expires: '08/30',
    appearance: 'solid',
  },
] as const;

export default function Example() {
  const [card, setCard] = useState<string | null>(null);
  return (
    <Stack>
      <CardStack label="Payment cards" value={card} onValueChange={setCard}>
        {cards.map(({ number, expires, ...card }) => (
          <CardStackItem
            {...card}
            key={card.value}
            title={card.value}
            facts={[
              { label: 'Number', value: '•••• ' + number },
              { label: 'Expires', value: expires },
            ]}
          />
        ))}
      </CardStack>
      <Text size="sm" role="status">
        Pay with: <span>{card ?? 'no card yet'}</span>
      </Text>
    </Stack>
  );
}
