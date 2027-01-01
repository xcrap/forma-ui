import { Slider } from 'formafui/react';

/** How many trains leave in each quarter of an hour, from 6:00 to 20:00. */
const trains = [
  0, 0, 1, 2, 3, 4, 6, 8, 8, 7, 6, 5, 2, 2, 1, 0, 1, 0, 2, 1, 2, 2, 2, 2, 3, 2, 2, 2, 3, 2, 3, 2, 1,
  1, 2, 1, 1, 1, 2, 1, 2, 3, 4, 5, 8, 8, 9, 8, 7, 6, 5, 4, 2, 1, 1, 1,
];
const clock = (time: number) => Math.floor(time / 60) + ':' + String(time % 60).padStart(2, '0');

export default function Example() {
  return (
    <Slider
      label="Departure"
      thumbLabels={['Earliest', 'Latest']}
      name="from"
      endName="to"
      min={360}
      max={1200}
      step={15}
      defaultValue={[420, 570]}
      format={clock}
      face="curve"
      amounts={trains}
      amountsLabel="Most trains leave around 8:00 and around 17:30."
    />
  );
}
