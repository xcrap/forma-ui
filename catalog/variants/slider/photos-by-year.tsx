import { Slider } from 'formafui/react';

/** How many photos there are from each year since 1970. */
const photos = [
  0, 1, 1, 0, 1, 0, 2, 4, 5, 8, 10, 9, 8, 6, 5, 5, 2, 0, 2, 0, 0, 0, 1, 1, 0, 1, 1, 1, 2, 5, 7, 11,
  9, 10, 15, 17, 15, 21, 25, 27, 26, 33, 33, 35, 32, 33, 30, 29, 24, 12, 4, 6, 9, 11, 14, 15, 13,
];

export default function Example() {
  return (
    <Slider
      label="Taken"
      size="sm"
      thumbLabels={['First year', 'Last year']}
      name="from"
      endName="to"
      min={1970}
      max={2026}
      defaultValue={[1999, 2016]}
      amounts={photos}
      amountsLabel="Most of your photos are from 2009 to 2018."
    />
  );
}
