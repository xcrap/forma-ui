import { Slider } from '@forma-ui/react';

export default function Example() {
  return (
    <Slider
      label="Image quality"
      name="quality"
      min={10}
      max={100}
      step={5}
      defaultValue={80}
      unit="%"
    />
  );
}
