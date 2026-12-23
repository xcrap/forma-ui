import { Slider } from '@forma-ui/react';

export default function Example() {
  return (
    <Slider
      label="Proof scale"
      name="scale"
      min={0}
      max={100}
      step={5}
      unit="%"
      defaultValue={30}
      disabled
    />
  );
}
