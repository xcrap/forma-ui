import { useState } from 'react';
import { Button, Cluster, FormField, NumberInput, RollingNumber, Stack } from 'formafui/react';

export default function Example() {
  const [copies, setCopies] = useState<number | null>(2);
  return (
    <Stack style={{ inlineSize: '15rem', maxInlineSize: '100%' }}>
      <FormField label="Signed prints" hint="€48.00 each, rolled in a tube.">
        <NumberInput
          name="copies"
          layout="split"
          min={1}
          max={24}
          value={copies}
          onValueChange={setCopies}
          decrementLabel="One print fewer"
          incrementLabel="One more print"
        />
      </FormField>
      <Cluster>
        <Button>
          Add to basket
          <RollingNumber
            value={(copies ?? 0) * 48}
            format={{ style: 'currency', currency: 'EUR' }}
          />
        </Button>
      </Cluster>
    </Stack>
  );
}
