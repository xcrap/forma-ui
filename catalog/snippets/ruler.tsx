import { Ruler } from 'formafui/react';

export default function Example() {
  return (
    <Ruler
      label="Weight this morning"
      name="weight"
      size="lg"
      unit=" kg"
      min={40}
      max={160}
      step={0.1}
      defaultValue={72.4}
    />
  );
}
