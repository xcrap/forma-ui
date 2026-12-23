import { useId } from 'react';
import { Field, NumberInput, Stack } from '@forma-ui/react';

export default function Example() {
  const id = useId();
  return (
    <Stack>
      <Field>
        <label htmlFor={id + '-price'}>Cover price</label>
        <NumberInput
          id={id + '-price'}
          name="price"
          min={0}
          step={0.5}
          defaultValue={7.5}
          prefix="€"
          decrementLabel="Lower the price"
          incrementLabel="Raise the price"
        />
      </Field>
      <Field>
        <label htmlFor={id + '-column'}>Column width in millimeters</label>
        <NumberInput
          id={id + '-column'}
          name="column"
          min={30}
          max={120}
          defaultValue={62}
          suffix="mm"
          decrementLabel="Narrower"
          incrementLabel="Wider"
        />
      </Field>
    </Stack>
  );
}
