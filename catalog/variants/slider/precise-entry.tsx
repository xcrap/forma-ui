import { Slider, Input } from 'formafui/react';

export default function Example() {
  return (
    <div data-part="slider-fields">
      <Slider
        label="Proof scale"
        min={25}
        max={200}
        unit="%"
        defaultValue={100}
        inputTarget="exact-scale"
      />
      <label>
        Exact percentage
        <Input id="exact-scale" type="number" min={25} max={200} defaultValue={100} />
      </label>
    </div>
  );
}
