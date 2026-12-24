import { Slider } from '@forma-ui/react';

export default function Example() {
  return (
    <Slider
      label="Paper weight"
      name="paper"
      min={80}
      max={300}
      step={10}
      defaultValue={170}
      marks={[
        { value: 80, label: 'Thin' },
        { value: 170, label: 'Regular' },
        { value: 300, label: 'Card' },
      ]}
    />
  );
}
