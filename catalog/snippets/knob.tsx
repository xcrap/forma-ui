import { Knob } from 'formafui/react';

export default function Example() {
  return (
    <Knob
      label="Room temperature"
      name="goal"
      size="lg"
      unit="°"
      min={15}
      max={27}
      step={0.5}
      defaultValue={22}
      now={20}
      line={{
        above: 'Heating to {value}',
        same: 'Holding {value}',
        below: 'Cooling to {value}',
      }}
    />
  );
}
