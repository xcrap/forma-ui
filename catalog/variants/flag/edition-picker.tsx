import { Flag, Radio, RadioGroup } from '@forma-ui/react';

export default function Example() {
  return (
    <RadioGroup legend="Default edition" data-variant="cards">
      <label>
        <Radio name="edition" value="PT" defaultChecked />
        <Flag country="PT" label="Portugal" size="sm" aria-hidden="true" />
        Portugal
      </label>
      <label>
        <Radio name="edition" value="CA" />
        <Flag country="CA" label="Canada" size="sm" aria-hidden="true" />
        Canada
      </label>
    </RadioGroup>
  );
}
