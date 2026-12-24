import { useState } from 'react';
import { Cluster, CommandPalette, Description, Dropdown } from '@forma-ui/react';

const islands = [
  'Corvo',
  'Faial',
  'Flores',
  'Graciosa',
  'Pico',
  'Santa Maria',
  'São Jorge',
  'São Miguel',
  'Terceira',
];

export default function Example() {
  const [island, setIsland] = useState('Pico');
  return (
    <Cluster>
      <Dropdown label="Choose an island" triggerProps={{ variant: 'secondary' }}>
        <CommandPalette
          inline
          appearance="frameless"
          label="Find an island"
          placeholder="Find an island…"
          emptyText="No island with that name"
          items={islands.map((name) => ({ value: name, label: name }))}
          onSelect={setIsland}
        />
      </Dropdown>
      <Description role="status">{island}</Description>
    </Cluster>
  );
}
