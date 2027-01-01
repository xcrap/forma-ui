import { useState } from 'react';
import { Button, Cluster, Input, RollingNumber, Slider } from 'formafui/react';

/** How many places there are for each step of five euros, from twenty on. */
const places = [
  0, 0, 0, 0, 1, 1, 1, 2, 3, 3, 4, 6, 5, 6, 6, 8, 7, 6, 6, 8, 7, 7, 7, 6, 6, 6, 4, 5, 5, 5, 3, 4, 5,
  4, 2, 3, 4, 2, 4, 1, 4, 4, 5, 3, 2, 3, 3, 2, 2, 2, 1, 0, 1, 0, 2, 1,
];

export default function Example() {
  const [price, setPrice] = useState<[number, number]>([80, 195]);
  const [from, to] = price.map((euros) => (euros - 20) / 5);
  const count = places.slice(from, to).reduce((sum, one) => sum + one, 0);
  const field = { type: 'number', appearance: 'ghost', min: 20, max: 300, step: 5 } as const;
  return (
    <form data-part="stay-price" onSubmit={(event) => event.preventDefault()}>
      <h3 data-part="title">Price per night</h3>
      <div data-part="figures">
        <label>
          €
          <Input {...field} id="stays-from" defaultValue={80} aria-label="Lowest price in euros" />
        </label>
        <label>
          €
          <Input {...field} id="stays-to" defaultValue={195} aria-label="Highest price in euros" />
        </label>
      </div>
      <Slider
        label="Price per night"
        hideLabel
        showValue={false}
        thumbLabels={['Lowest price', 'Highest price']}
        name="from"
        endName="to"
        min={20}
        max={300}
        step={5}
        value={price}
        onValueChange={setPrice}
        inputTarget="stays-from stays-to"
        amounts={places}
        amountsLabel="Most places cost between €75 and €160."
      />
      <Cluster align="between">
        <Button appearance="ghost" onClick={() => setPrice([20, 300])}>
          Any price
        </Button>
        <Button type="submit">
          <span>
            Show <RollingNumber value={count} /> places
          </span>
        </Button>
      </Cluster>
    </form>
  );
}
