import { Slider } from '@forma-ui/react';

export default function Example() {
  return (
    <Slider
      label="Price of a print"
      name="from"
      endName="to"
      min={0}
      max={120}
      step={5}
      defaultValue={[20, 80]}
      format={(value) => '€' + value}
    />
  );
}
