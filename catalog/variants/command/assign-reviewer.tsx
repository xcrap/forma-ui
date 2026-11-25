import { useState } from 'react';
import { Card, CardBody, Cluster, CommandPalette, Stack, Description } from '@forma-ui/react';
const people = [
  {
    value: 'Eva',
    label: 'Eva Marques',
    description: 'Culture desk',
    group: 'Available',
    keywords: 'essay culture',
  },
  {
    value: 'Rui',
    label: 'Rui Silva',
    description: 'Photo desk',
    group: 'Available',
    keywords: 'images photography',
  },
  {
    value: 'Ana',
    label: 'Ana Melo',
    description: 'On leave',
    group: 'Unavailable',
    disabled: true,
  },
];
export default function Example() {
  const [person, setPerson] = useState('Unassigned');
  return (
    <Card data-layout="panel">
      <CardBody>
        <Stack>
          <strong>Reviewer for issue 12</strong>
          <Description role="status">{person}</Description>
          <Cluster>
            <CommandPalette
              label="Assign reviewer"
              trigger="Choose reviewer"
              placeholder="Search by name or desk…"
              items={people}
              onSelect={(value) => setPerson(people.find((p) => p.value === value)!.label)}
            />
          </Cluster>
        </Stack>
      </CardBody>
    </Card>
  );
}
