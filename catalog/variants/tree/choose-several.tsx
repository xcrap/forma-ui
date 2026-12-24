import { useState } from 'react';
import { Description, Stack, Tree } from '@forma-ui/react';

export default function Example() {
  const [chosen, setChosen] = useState(['cover', 'map']);
  return (
    <Stack>
      <Tree
        id="print-parts"
        label="Parts of the issue to print"
        selection="multiple"
        selected={chosen}
        onSelectedChange={setChosen}
        defaultExpanded={['front', 'stories']}
        items={[
          {
            value: 'front',
            label: 'Front pages',
            items: [
              { value: 'cover', label: 'Cover' },
              { value: 'contents', label: 'Contents' },
            ],
          },
          {
            value: 'stories',
            label: 'Stories',
            items: [
              { value: 'tides', label: 'Tide tables' },
              { value: 'vineyard', label: 'A vineyard on lava' },
              { value: 'draft', label: 'The long levada', meta: 'Draft', disabled: true },
            ],
          },
          { value: 'map', label: 'Walking map' },
        ]}
      />
      <Description>{chosen.length} chosen</Description>
    </Stack>
  );
}
