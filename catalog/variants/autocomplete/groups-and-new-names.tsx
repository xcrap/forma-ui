import { useState } from 'react';
import { Autocomplete } from '@forma-ui/react';

const harbors = [
  { name: 'Ponta Delgada', group: 'São Miguel', description: 'Ferries and freight' },
  { name: 'Vila Franca', group: 'São Miguel', description: 'Boats to the islet' },
  { name: 'Horta', group: 'Faial', description: 'Marina for visitors' },
  { name: 'Madalena', group: 'Pico', description: 'Ferries to Faial' },
];

export default function Example() {
  const [added, setAdded] = useState<string[]>([]);
  return (
    <Autocomplete
      label="Harbor"
      name="harbor"
      placeholder="Find or add a harbor"
      onCreate={(name) => setAdded([...added, name])}
      suggestions={[
        ...harbors.map(({ name, ...harbor }) => ({ value: name, label: name, ...harbor })),
        ...added.map((name) => ({ value: name, label: name, group: 'Added by you' })),
      ]}
    />
  );
}
