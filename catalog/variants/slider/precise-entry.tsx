import { useState } from 'react';
import { Slider, Input } from '@forma-ui/react';

export default function Example() {
  const [scale, setScale] = useState(100);
  const [typed, setTyped] = useState('100');
  return (
    <div data-part="slider-fields">
      <Slider
        label="Proof scale"
        min={25}
        max={200}
        unit="%"
        value={scale}
        onChange={(event) => {
          const next = event.currentTarget.valueAsNumber;
          setScale(next);
          setTyped(String(next));
        }}
      />
      <label>
        Exact percentage
        <Input
          type="number"
          min={25}
          max={200}
          value={typed}
          onChange={(event) => {
            const input = event.currentTarget;
            setTyped(input.value);
            if (input.value !== '' && input.validity.valid) setScale(input.valueAsNumber);
          }}
          onBlur={() => setTyped(String(scale))}
        />
      </label>
    </div>
  );
}
